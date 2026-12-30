import { anoDoCartao, type Aniversario } from './aniversario'
import { anoDe, mesDe, type DataIso } from './data'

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

/** Do mês anterior ao do aniversário até o fim do mês seguinte (DIZ-001-R07). */
export const podeAssinar = (inicio: DataIso, hoje: DataIso): boolean =>
  anoDoCartao({ dia: 1, mes: mesDe(inicio) }, hoje) === anoDe(inicio)

/** O passo que se desfaz. "Não retirado" é um assinado cujo dia passou. */
export type PassoDoCartao = 'assinado' | 'entregue'

export const passoADesfazer = (situacao: SituacaoCartao): PassoDoCartao | null =>
  situacao === 'a_preparar' ? null : situacao === 'entregue' ? 'entregue' : 'assinado'

/** Para onde o cartão volta quando se desfaz o passo. */
export const VOLTA_PARA: Record<PassoDoCartao, string> = {
  assinado: SITUACOES_CARTAO.a_preparar,
  entregue: SITUACOES_CARTAO.assinado,
}

export const PRAZO_DE_ASSINAR = 'do mês anterior ao do aniversário até o fim do mês seguinte'

export interface ResultadoCartao {
  erro?: string
  /** O que dizer quando deu certo. */
  feito?: string
}
