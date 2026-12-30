'use server'

import { exigirPapel } from '@/lib/auth/guards'
import { criarClienteServidor } from '@/lib/supabase/server'
import { ehUuid } from '@/lib/uuid'

import { ehDataIso } from '../../dominio/data'
import { periodoDasDatas } from '../../dominio/periodo'
import type { PedidoRecibo, ResultadoRecibo } from '../../dominio/recibo'
import { exigirLeituraDeLotes } from '../acesso-lotes'
import { buscarOriginal, buscarRecibo } from '../dados/recibos'
import { LEEM_LOTES, LEEM_TODOS_OS_LOTES } from '../papeis'

// A tela diz só DE QUE quer o recibo. Nome e valor são lidos pelo banco, que
// também decide, por modelo, qual papel pode emitir (`pode_recibo`, no 0008).
const INVALIDO: ResultadoRecibo = { erro: 'Pedido inválido. Recarregue a página e tente de novo.' }

function traduzir(erro: { code?: string }): ResultadoRecibo {
  switch (erro.code) {
    case 'PS004':
      return { erro: 'Esta contribuição foi estornada e não tem recibo.' }
    case '23514':
      return { erro: 'O recibo de entrega só sai com o lote fechado e com dinheiro contado.' }
    case '42501':
      return { erro: 'Seu acesso não permite emitir este recibo.' }
    default:
      console.error('emitir-recibo:', erro.code)
      return { erro: 'O recibo não saiu. Tente de novo em alguns instantes.' }
  }
}

export async function emitirRecibo(pedido: PedidoRecibo): Promise<ResultadoRecibo> {
  const papeis = await exigirPapel(...LEEM_LOTES)
  await exigirLeituraDeLotes(papeis)
  if (typeof pedido !== 'object' || pedido === null) return INVALIDO

  const { modelo } = pedido
  let argumentos:
    { p_envio: string; p_cupom: boolean } | { p_lote: string } | { p_inicio: string; p_fim: string }
  if (modelo === 'devolucao') {
    if (!ehUuid(pedido.envio)) return INVALIDO
    argumentos = { p_envio: pedido.envio, p_cupom: pedido.cupom === true }
  } else if (modelo === 'entrega_especie' || modelo === 'extrato_lote') {
    if (!ehUuid(pedido.lote)) return INVALIDO
    argumentos = { p_lote: pedido.lote }
  } else if (modelo === 'extrato_periodo') {
    // DIZ-002-R04: a Secretaria não entra, nem com a chave ligada.
    await exigirPapel(...LEEM_TODOS_OS_LOTES)
    const { inicio, fim } = pedido
    if (!ehDataIso(inicio) || !ehDataIso(fim) || !periodoDasDatas(inicio, fim)) return INVALIDO
    argumentos = { p_inicio: inicio, p_fim: fim }
  } else return INVALIDO

  const supabase = await criarClienteServidor()
  const { data, error } = await supabase.rpc('emitir_recibo', { p_modelo: modelo, ...argumentos })
  if (error?.code === '23505' && (modelo === 'devolucao' || modelo === 'entrega_especie')) {
    const original = await buscarOriginal(pedido as Parameters<typeof buscarOriginal>[0])
    return original ? { id: original.id, existente: true } : INVALIDO
  }
  return error ? traduzir(error) : { id: data }
}

export async function emitirSegundaVia(id: string): Promise<ResultadoRecibo> {
  const papeis = await exigirPapel(...LEEM_LOTES)
  await exigirLeituraDeLotes(papeis)
  const recibo = ehUuid(id) ? await buscarRecibo(id) : null
  if (!recibo) return INVALIDO
  if (recibo.cancelado) return { erro: 'Este recibo foi cancelado e não tem 2ª via.' }

  const supabase = await criarClienteServidor()
  const { data, error } = await supabase.rpc('reimprimir_recibo', { p_recibo: id })
  return error ? traduzir(error) : { id: data }
}
