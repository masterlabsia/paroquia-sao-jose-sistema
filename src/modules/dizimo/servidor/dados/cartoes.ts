import 'server-only'

import { criarClienteServidor } from '@/lib/supabase/server'

import { cartaoAEntregar, type CartaoAEntregar } from '../../dominio/cartao'

// Caminho A: a RLS decide o que cada papel recebe.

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

  const ano = cartaoAEntregar(
    data.cartao_aniversario.map((c) => ({
      ano: c.ano,
      assinado: c.assinado_em !== null,
      entregue: c.entregue_em !== null,
    })),
  )
  if (ano === null) return null
  const { nascimento_dia: dia, nascimento_mes: mes } = data.pessoa
  return { ano, aniversario: dia && mes ? { dia, mes } : null }
}
