import { anoDoCartao, dataNoAno, type Aniversario } from './aniversario'
import { competenciaDe, MESES, somarMeses } from './competencia'
import { anoDe, diaDe, diaEMes, mesDe, type DataIso } from './data'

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

const DIA_DE_PREPARAR = 20

/** O mês seguinte, a partir do dia 20 (DIZ-001-R06). Antes, `null`: é cedo. */
export const mesAPreparar = (hoje: DataIso): DataIso | null =>
  diaDe(hoje) >= DIA_DE_PREPARAR ? somarMeses(competenciaDe(hoje), 1) : null

/** `null`: todos assinados, não há o que preparar. */
export const fraseDePreparar = (inicio: DataIso, faltam: number): string | null =>
  faltam === 0 ? null : `Preparar cartões de ${MESES[mesDe(inicio) - 1]} (${faltam})`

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

export interface CartaoDoAno {
  ano: number
  assinado: boolean
  entregue: boolean
}

/**
 * O ano do cartão que espera na mesa. Não tem prazo: vale até a entrega, ou até
 * o do ano seguinte ser assinado.
 */
export function cartaoAEntregar(cartoes: readonly CartaoDoAno[]): number | null {
  const [ultimo] = cartoes.filter((c) => c.assinado).sort((a, b) => b.ano - a.ano)
  return ultimo && !ultimo.entregue ? ultimo.ano : null
}

export const fraseDaEntrega = (aniversario: Aniversario | null, ano: number): string =>
  aniversario
    ? `Aniversário em ${diaEMes(aniversario.dia, aniversario.mes)}: entregar cartão`
    : `Cartão de aniversário de ${ano}: entregar`

/** Os meses a buscar: o prazo vai até o fim do mês seguinte ao do aniversário. */
export const mesesDosNaoRetirados = (hoje: DataIso): number[] =>
  [somarMeses(competenciaDe(hoje), -1), hoje].map(mesDe)

/**
 * Assinados, com o dia já passado e ainda no prazo do painel (DIZ-001-R10). A
 * lista do mês decide "não retirado" no banco, sem prazo: `aniversariantes_do_mes`.
 */
export function naoRetirados<
  T extends { aniversario: Aniversario; cartoes: readonly CartaoDoAno[] },
>(pessoas: readonly T[], hoje: DataIso): T[] {
  return pessoas
    .flatMap((pessoa) => {
      const ano = anoDoCartao(pessoa.aniversario, hoje)
      const cartao = pessoa.cartoes.find((c) => c.ano === ano)
      if (!cartao?.assinado || cartao.entregue) return []
      const data = dataNoAno(pessoa.aniversario, cartao.ano)
      return data < hoje ? [{ pessoa, data }] : []
    })
    .sort((a, b) => a.data.localeCompare(b.data))
    .map(({ pessoa }) => pessoa)
}
