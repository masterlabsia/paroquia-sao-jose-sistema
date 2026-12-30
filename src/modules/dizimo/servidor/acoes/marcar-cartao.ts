'use server'

import { revalidatePath } from 'next/cache'

import { exigirPapel } from '@/lib/auth/guards'
import { criarClienteServidor } from '@/lib/supabase/server'
import { ehUuid } from '@/lib/uuid'

import type { PassoDoCartao, ResultadoCartao } from '../../dominio/cartao'
import { PREPARAM_CARTAO } from '../papeis'

const INVALIDO: ResultadoCartao = {
  erro: 'Pedido inválido. Recarregue a página e tente de novo.',
}

const ehAno = (ano: unknown): ano is number =>
  Number.isInteger(ano) && (ano as number) >= 2020 && (ano as number) <= 2100

function traduzir(erro: { code?: string }): ResultadoCartao {
  switch (erro.code) {
    case 'PS005':
      return {
        erro: 'Fora do prazo. Marque do mês anterior ao do aniversário até o fim do mês seguinte.',
      }
    case 'PS007':
      return { erro: 'Este cartão já mudou de situação. A lista foi atualizada.' }
    case '42501':
      return { erro: 'Só a Pastoral do Dízimo marca e desfaz cartões.' }
    default:
      console.error('marcar-cartao:', erro.code)
      return { erro: 'Não foi possível salvar. Tente de novo.' }
  }
}

/** Só os que a tela mostrava: quem entrou na lista depois não vai junto. */
export async function assinarCartoes(ano: number, dizimistas: string[]): Promise<ResultadoCartao> {
  await exigirPapel(...PREPARAM_CARTAO)
  if (!ehAno(ano) || !Array.isArray(dizimistas) || dizimistas.length === 0) return INVALIDO
  if (dizimistas.length > 5000 || !dizimistas.every(ehUuid)) return INVALIDO

  const supabase = await criarClienteServidor()
  const { data, error } = await supabase.rpc('assinar_cartoes', {
    p_dizimistas: dizimistas,
    p_ano: ano,
  })
  if (error) return traduzir(error)

  revalidatePath('/dizimo', 'layout')
  if (data === 0) return { feito: 'Nada mudou: estes cartões já estavam marcados.' }
  return {
    feito:
      data === 1 ? '1 cartão marcado como assinado.' : `${data} cartões marcados como assinados.`,
  }
}

export async function desfazerCartao(
  ano: number,
  dizimista: string,
  passo: PassoDoCartao,
): Promise<ResultadoCartao> {
  await exigirPapel(...PREPARAM_CARTAO)
  if (!ehAno(ano) || !ehUuid(dizimista) || !['assinado', 'entregue'].includes(passo)) {
    return INVALIDO
  }
  const supabase = await criarClienteServidor()
  const { error } = await supabase.rpc('desfazer_cartao', {
    p_dizimista: dizimista,
    p_ano: ano,
    p_situacao: passo,
  })
  // Também no erro: se outra pessoa já mudou, a lista precisa mostrar.
  revalidatePath('/dizimo', 'layout')
  if (error) return traduzir(error)
  return {
    feito:
      passo === 'entregue'
        ? 'Entrega desfeita. O cartão voltou para "Assinado".'
        : 'Assinatura desfeita. O cartão voltou para "A preparar".',
  }
}
