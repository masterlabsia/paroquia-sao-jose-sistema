import type { Aniversario } from './aniversario'

export const SITUACOES_CARTAO = {
  a_preparar: 'A preparar',
  assinado: 'Assinado',
  entregue: 'Entregue',
  nao_retirado: 'Não retirado',
} as const

export type SituacaoCartao = keyof typeof SITUACOES_CARTAO

/** O que não for situação, no endereço, vira `null`: sem filtro. */
export const lerSituacao = (texto: unknown): SituacaoCartao | null =>
  typeof texto === 'string' && Object.hasOwn(SITUACOES_CARTAO, texto)
    ? (texto as SituacaoCartao)
    : null

export interface CartaoDoMes {
  id: string
  codigo: number
  nome: string
  aniversario: Aniversario
  situacao: SituacaoCartao
  /** `null`: quem está vendo não pode saber se a pessoa contribuiu. */
  contribuiu: boolean | null
}

export interface FiltrosDoMes {
  situacao: SituacaoCartao | null
  contribuiu: boolean
}
