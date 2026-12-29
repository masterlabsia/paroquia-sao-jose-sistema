import 'server-only'

import { cache } from 'react'

import type { PapelSistema } from '@/lib/auth/papeis'
import { criarClienteServidor } from '@/lib/supabase/server'

/**
 * `cache()` do React deduplica por requisição. Sem ele, uma página que chama
 * `exigirPapel()` no layout, na página e em três server actions faz cinco
 * viagens ao banco para responder a mesma pergunta.
 */
export const obterUsuario = cache(async () => {
  const supabase = await criarClienteServidor()
  // Sempre `getUser()`, nunca `getSession()`: o segundo lê o cookie sem
  // validar a assinatura.
  const {
    data: { user },
  } = await supabase.auth.getUser()
  return user
})

export const obterPapeis = cache(async (): Promise<PapelSistema[]> => {
  const supabase = await criarClienteServidor()
  const { data, error } = await supabase.rpc('papeis_do_usuario', {})
  if (error) {
    // Falha ao resolver papel é falha de autorização. Devolver [] em silêncio
    // faria o menu sumir e as telas retornarem vazio, o que parece "sem dados"
    // em vez de "quebrado" — e alguém depuraria a policy errada por um dia.
    throw new Error(`Não foi possível resolver os papéis do usuário: ${error.message}`)
  }
  return (data ?? []) as PapelSistema[]
})

/** Nível de garantia do MFA. `aal2` = segundo fator verificado nesta sessão. */
export const obterNivelMfa = cache(async () => {
  const supabase = await criarClienteServidor()
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  return { atual: data?.currentLevel ?? null, proximo: data?.nextLevel ?? null }
})

/** Nome para exibição: o do cadastro, ou o e-mail. */
export async function obterNome(): Promise<string> {
  const usuario = await obterUsuario()
  return (
    (usuario?.user_metadata?.nome as string | undefined) ?? usuario?.email ?? 'Sem identificação'
  )
}
