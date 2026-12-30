'use server'

import { revalidatePath } from 'next/cache'

import { exigirPapel } from '@/lib/auth/guards'
import { dataHora } from '@/lib/hoje'
import { criarClienteServidor } from '@/lib/supabase/server'
import { ehUuid } from '@/lib/uuid'

import type { ResultadoEntrega } from '../../dominio/cartao'
import { exigirOperacaoDeLotes } from '../acesso-lotes'
import { OPERAM_LOTES } from '../papeis'

// A entrega acontece só na mesa (DIZ-001-R09): quem pode é quem opera lotes.

export async function entregarCartao(dizimista: string, ano: number): Promise<ResultadoEntrega> {
  const papeis = await exigirPapel(...OPERAM_LOTES)
  await exigirOperacaoDeLotes(papeis)
  if (!ehUuid(dizimista) || !Number.isInteger(ano)) {
    return { erro: 'Pedido inválido. Recarregue a página e tente de novo.' }
  }

  const supabase = await criarClienteServidor()
  const { data, error } = await supabase
    .rpc('entregar_cartao', { p_dizimista: dizimista, p_ano: ano })
    .single()
  if (error) {
    switch (error.code) {
      case 'PS006':
        return { cancelado: true, erro: 'A assinatura deste cartão foi desfeita. Não entregue.' }
      case '42501':
        return { erro: 'Seu acesso não permite entregar cartões.' }
      default:
        console.error('entregar-cartao:', error.code)
        return { erro: 'Não foi possível salvar a entrega. Tente de novo.' }
    }
  }
  revalidatePath('/dizimo', 'layout')
  return {
    feito: data.agora
      ? 'Cartão marcado como entregue.'
      : `Este cartão já foi entregue por ${data.quem} em ${dataHora(data.em)}.`,
  }
}
