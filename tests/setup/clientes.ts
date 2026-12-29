import { createClient, type SupabaseClient } from '@supabase/supabase-js'

import type { PapelSistema } from '@/lib/auth/papeis'

import { CONTA_DO_PAPEL, SENHA_DEV } from './matriz-rbac'

const url = () => process.env.NEXT_PUBLIC_SUPABASE_URL!
const anon = () => process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

/**
 * Cliente ANÔNIMO: sem token. É o décimo caso da matriz, e o que mais escapa —
 * é fácil testar oito papéis e esquecer que existe quem não tem token nenhum.
 */
export function clienteAnonimo(): SupabaseClient {
  return createClient(url(), anon(), { auth: { persistSession: false } })
}

const cache = new Map<string, SupabaseClient>()

/**
 * Cliente AUTENTICADO de verdade: JWT emitido pelo GoTrue, RLS avaliada pelo
 * PostgREST.
 *
 * É por isso que a suíte é Vitest e não pgTAP. pgTAP roda dentro do banco como
 * `postgres` e testaria uma SIMULAÇÃO do caminho A — e é justamente na
 * divergência entre simulação e real que o furo mora.
 */
export async function clienteComPapel(email: string): Promise<SupabaseClient> {
  const existente = cache.get(email)
  if (existente) return existente

  const supabase = createClient(url(), anon(), { auth: { persistSession: false } })
  const { error } = await supabase.auth.signInWithPassword({ email, password: SENHA_DEV })
  if (error) {
    throw new Error(`Não foi possível autenticar ${email}: ${error.message}. Rodou o db reset?`)
  }

  cache.set(email, supabase)
  return supabase
}

export function clienteDoPapel(papel: PapelSistema): Promise<SupabaseClient> {
  return clienteComPapel(CONTA_DO_PAPEL[papel])
}
