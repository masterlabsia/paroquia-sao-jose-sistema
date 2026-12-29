import 'client-only'

import { createBrowserClient } from '@supabase/ssr'

import type { Database } from '@/lib/db/tipos-supabase'

/**
 * Caminho A no navegador. Só a anon key — o PostgREST troca o role para
 * `authenticated` a partir do JWT da sessão, e a RLS é aplicada de verdade.
 *
 * Nunca a service key aqui. É o anti-requisito nº 1 do PRD, e o
 * `no-restricted-syntax` do ESLint recusa a sintaxe antes do code review.
 */
export function criarClienteNavegador() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  )
}
