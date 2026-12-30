import 'server-only'

import { notFound } from 'next/navigation'

import type { PapelSistema } from '@/lib/auth/papeis'
import { criarClienteServidor } from '@/lib/supabase/server'

export interface AcessoAosLotes {
  /** Abre lote de qualquer origem e registra em todos. */
  pastoral: boolean
  /** Secretaria com a chave ligada: só origem "secretaria", só os próprios. */
  secretaria: boolean
  /** Os de todo mundo, e não só os próprios. */
  leTodos: boolean
}

/**
 * Vem logo depois de `exigirPapel`. O papel de Secretaria sozinho não basta: com
 * a chave desligada, a tela não existe para ela, como o banco também recusa.
 */
export async function acessoAosLotes(papeis: readonly PapelSistema[]): Promise<AcessoAosLotes> {
  const pastoral = papeis.includes('pastoral_dizimo')
  let secretaria = false
  if (papeis.includes('secretaria')) {
    const supabase = await criarClienteServidor()
    const { data, error } = await supabase.rpc('secretaria_registra')
    if (error) throw new Error(`Não foi possível conferir o acesso aos lotes: ${error.message}`)
    secretaria = data
  }
  const leTodos =
    pastoral || (['paroco', 'admin', 'tesouraria'] as const).some((papel) => papeis.includes(papel))
  return { pastoral, secretaria, leTodos }
}

export async function exigirLeituraDeLotes(papeis: readonly PapelSistema[]) {
  const acesso = await acessoAosLotes(papeis)
  if (!acesso.leTodos && !acesso.secretaria) notFound()
  return acesso
}

export async function exigirOperacaoDeLotes(papeis: readonly PapelSistema[]) {
  const acesso = await acessoAosLotes(papeis)
  if (!acesso.pastoral && !acesso.secretaria) notFound()
  return acesso
}
