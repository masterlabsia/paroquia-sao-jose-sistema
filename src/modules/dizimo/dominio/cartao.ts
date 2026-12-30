import { anoDoCartao, type Aniversario } from './aniversario'
import { anoDe, diaEMes, mesDe, type DataIso } from './data'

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

export interface ResultadoEntrega extends ResultadoCartao {
  /** A assinatura foi desfeita: não há mais o que entregar. */
  cancelado?: boolean
}

/** O que a mesa avisa quando a pessoa é escolhida (DIZ-001-R08). */
export interface CartaoAEntregar {
  ano: number
  /** `null`: a data saiu do cadastro depois da assinatura. */
  aniversario: Aniversario | null
}

/**
 * O ano do cartão que espera na mesa. Não tem prazo: vale até a entrega, ou até
 * o do ano seguinte ser assinado.
 */
export function cartaoAEntregar(
  cartoes: readonly { ano: number; assinado: boolean; entregue: boolean }[],
): number | null {
  const [ultimo] = cartoes.filter((c) => c.assinado).sort((a, b) => b.ano - a.ano)
  return ultimo && !ultimo.entregue ? ultimo.ano : null
}

export const fraseDaEntrega = (aniversario: Aniversario | null, ano: number): string =>
  aniversario
    ? `Aniversário em ${diaEMes(aniversario.dia, aniversario.mes)}: entregar cartão`
    : `Cartão de aniversário de ${ano}: entregar`
