import 'server-only'

import { criarClienteServidor } from '@/lib/supabase/server'

import { cartaoAEntregar, type CartaoAEntregar, type CartaoDoAno } from '../../dominio/cartao'

// Caminho A: a RLS decide o que cada papel recebe.

export interface LinhaCartao {
  ano: number
  assinado_em: string | null
  entregue_em: string | null
}

export const lerCartao = (linha: LinhaCartao): CartaoDoAno => ({
  ano: linha.ano,
  assinado: linha.assinado_em !== null,
  entregue: linha.entregue_em !== null,
})

export async function buscarCartaoAEntregar(dizimista: string): Promise<CartaoAEntregar | null> {
  const supabase = await criarClienteServidor()
  const { data, error } = await supabase
    .from('dizimista')
    .select(
      'pessoa(nascimento_dia, nascimento_mes), cartao_aniversario(ano, assinado_em, entregue_em)',
    )
    .eq('id', dizimista)
    .maybeSingle()
  if (error) throw new Error(`Não foi possível conferir o cartão: ${error.message}`)
  if (!data) return null

  const ano = cartaoAEntregar(data.cartao_aniversario.map(lerCartao))
  if (ano === null) return null
  const { nascimento_dia: dia, nascimento_mes: mes } = data.pessoa
  return { ano, aniversario: dia && mes ? { dia, mes } : null }
}
