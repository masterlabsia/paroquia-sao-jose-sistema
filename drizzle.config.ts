import { config } from 'dotenv'
import { defineConfig } from 'drizzle-kit'

// `.env.local`, não `.env`: é o arquivo que o Next carrega e o único que existe
// na máquina de desenvolvimento. `dotenv/config` sozinho procuraria `.env`.
config({ path: '.env.local' })

// A introspecção é operação de DESENVOLVIMENTO, e precisa de mais alcance que o
// runtime. `usuario_papel` tem FK para `auth.users`, e o `app_admin` — que não
// tem BYPASSRLS nem acesso ao schema `auth`, de propósito — não consegue lê-la:
// o `pull` sai com referências penduradas e o `tsc` quebra em `relations.ts`.
//
// A saída NÃO é dar `auth` ao `app_admin`. É usar credencial de dono só para
// gerar tipos, e manter o runtime restrito. Se a variável não existir, cai no
// `DATABASE_URL_ADMIN` — que funciona enquanto não houver FK para `auth`.
const url = process.env.DATABASE_URL_INTROSPECCAO ?? process.env.DATABASE_URL_ADMIN
if (!url) {
  throw new Error(
    'DATABASE_URL_INTROSPECCAO (ou DATABASE_URL_ADMIN) ausente. Copie .env.example para .env.local.',
  )
}

// Introspecção usa prepared statements, então precisa da conexão de sessão
// (5432 em produção, 54322 local) — nunca do pooler transacional na 6543.
if (url.includes(':6543')) {
  throw new Error(
    'drizzle-kit pull não funciona no pooler transacional (6543). Use a porta de sessão.',
  )
}

export default defineConfig({
  dialect: 'postgresql',
  out: './src/lib/db',
  // Só `public`. Duas tentativas de trazer `auth` junto falharam, e vale
  // registrar as duas para ninguém repetir:
  //
  //   1. `tablesFilter: ['public.*', 'auth.users']` → pull VAZIO. Zero tabela,
  //      `relations.ts` importando `{}`, e o `tsc` passando justamente porque
  //      não sobrou nada para checar. Falso verde, o pior resultado possível.
  //
  //   2. `schemaFilter: ['public', 'auth']` → o drizzle-kit gera TypeScript
  //      SINTATICAMENTE INVÁLIDO para as tabelas novas do GoTrue: sai
  //      `.default(')` com aspa não fechada em `auth.webauthn_credentials`, e
  //      um `// TODO: failed to parse database type 'bytea'`.
  //
  // Sem `auth`, as FKs de `usuario_papel` ficam apontando para um `users` que
  // não existe. `scripts/corrige-schema-drizzle.mjs` injeta o stub mínimo —
  // roda dentro de `npm run tipos`, logo depois do pull.
  schemaFilter: ['public'],
  dbCredentials: { url },
  casing: 'snake_case',
})
