import 'server-only'

import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'

import * as schema from '@/lib/db/schema'

// ÚNICO lugar do projeto que lê DATABASE_URL_ADMIN. O `no-restricted-syntax` do
// ESLint recusa a leitura dessa variável em qualquer outro arquivo.
const url = process.env.DATABASE_URL_ADMIN

if (!url) {
  throw new Error('DATABASE_URL_ADMIN ausente. O caminho B não pode subir sem ela.')
}

// Em produção a conexão TEM de ser o pooler transacional (6543). A 5432 é o
// pooler de sessão: em serverless, cada invocação segura uma conexão de sessão
// e o projeto esgota o limite sob carga modesta.
//
// Local é o oposto e por isso a checagem é escopada: o `supabase start` não
// sobe o pooler, só a conexão direta na 54322.
if (process.env.NODE_ENV === 'production' && url.includes(':5432')) {
  throw new Error(
    'DATABASE_URL_ADMIN aponta para a porta 5432 (sessão) em produção. ' +
      'O caminho B usa o pooler transacional na 6543. A 5432 fica para o drizzle-kit pull.',
  )
}

const conexao = postgres(url, {
  // OBRIGATÓRIO contra o Supavisor transacional. Sem isto aparece
  // `prepared statement "s1" already exists` de forma intermitente sob
  // concorrência — erro que some quando você tenta reproduzir sozinho.
  prepare: false,
  // Uma conexão por instância: o pooler já é o pool. Um pool sobre outro pool
  // multiplica conexões sem ganho.
  max: 1,
  idle_timeout: 20,
  connect_timeout: 10,
})

export const db = drizzle(conexao, { schema })
