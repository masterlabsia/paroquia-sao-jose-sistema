// Pós-processa a saída de `drizzle-kit pull`. Roda dentro de `npm run tipos`.
//
// Por que existe: `usuario_papel` e `audit_log` têm FK para `auth.users`, mas o
// pull é limitado ao schema `public` (ver o comentário em drizzle.config.ts —
// incluir `auth` faz o drizzle-kit emitir TypeScript inválido). O resultado é
// um `schema.ts` que referencia um `users` inexistente e não compila.
//
// A correção é um stub de uma coluna: só o alvo da FK, nada mais. Caminho B não
// lê `auth.users` — não tem privilégio no schema `auth`, de propósito.

import { readFileSync, writeFileSync, rmSync, existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const DIR = 'src/lib/db'
const ARQUIVO = join(DIR, 'schema.ts')

const STUB = `
// ---------------------------------------------------------------------------
// GERADO por scripts/corrige-schema-drizzle.mjs — não editar à mão.
// Stub do alvo das foreign keys. O pull não traz o schema \`auth\`, e o caminho B
// não o lê: \`app_admin\` não tem privilégio ali. Só a PK, que é o que a FK usa.
// ---------------------------------------------------------------------------
const authSchema = pgSchema('auth')
const users = authSchema.table('users', { id: uuid().primaryKey() })
`

let fonte = readFileSync(ARQUIVO, 'utf8')

if (!fonte.includes('foreignColumns: [users.')) {
  console.log('corrige-schema-drizzle: nenhuma FK para auth.users; nada a fazer.')
} else if (fonte.includes('const authSchema')) {
  console.log('corrige-schema-drizzle: stub já presente.')
} else {
  // `pgSchema` precisa estar no import do drizzle-orm/pg-core.
  fonte = fonte.replace(
    /^(import \{)([^}]*)(\} from "drizzle-orm\/pg-core")/m,
    (_todo, abre, itens, fecha) =>
      itens.includes('pgSchema') ? `${abre}${itens}${fecha}` : `${abre}${itens}, pgSchema${fecha}`,
  )

  // Injeta o stub logo depois do último import, antes de qualquer declaração.
  const linhas = fonte.split('\n')
  const ultimoImport = linhas.reduce((i, l, n) => (l.startsWith('import ') ? n : i), -1)
  linhas.splice(ultimoImport + 1, 0, STUB)
  fonte = linhas.join('\n')

  writeFileSync(ARQUIVO, fonte)
  console.log('corrige-schema-drizzle: stub de auth.users injetado.')
}

// `relations.ts` só serve às consultas relacionais do Drizzle, que o caminho B
// não usa (ele faz agregação). E ele importa `usersInAuth`, que o stub não
// exporta. Fora.
const relations = join(DIR, 'relations.ts')
if (existsSync(relations)) rmSync(relations)

// Bookkeeping do pull: um `.sql` aqui dentro se parece demais com uma migration.
rmSync(join(DIR, 'meta'), { recursive: true, force: true })
for (const nome of readdirSync(DIR)) {
  if (nome.endsWith('.sql')) rmSync(join(DIR, nome))
}
