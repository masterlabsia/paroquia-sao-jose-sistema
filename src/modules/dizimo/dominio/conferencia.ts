import type { EstadoDoLote, Lote } from './mesa'

/** Uma linha por pessoa que precisa aprovar o lote. */
export interface Aprovacao {
  id: string
  quem: string
  /** Quem esta pessoa substitui (DIZ-004-R05). */
  noLugarDe: readonly string[]
  em: string | null
  /** É de quem está vendo a tela. */
  eu: boolean
}

export interface PedidoAprovacao {
  lote: string
  /** A que a tela mostrava. Se o lote mudou depois, o banco recusa. */
  versao: number
}

/** Quem conta, pede a conferência e fecha. */
export interface QuemFecha {
  id: string
  nome: string
  /** Quem passou o fechamento. Nulo: quem fecha é quem abriu. */
  indicadoPor: string | null
}

export interface Indicavel {
  id: string
  nome: string
  /** Pode receber também o fechamento. */
  fecha: boolean
}

export interface PedidoPassagem {
  lote: string
  indicado: string
  motivo: string
}

export interface PedidoIndicacao extends PedidoPassagem {
  noLugarDe: string
}

/** DIZ-004-R05: quem fecha nunca confere. */
export const paraConferir = (pessoas: readonly Indicavel[], quemFecha: string, sai: string) =>
  pessoas.filter((p) => p.id !== quemFecha && p.id !== sai)

/** DIZ-004-R06: só alguém da Pastoral. */
export const paraFechar = (pessoas: readonly Indicavel[], quemFecha: string) =>
  pessoas.filter((p) => p.fecha && p.id !== quemFecha)

export const fraseDeQuemFecha = (abertoPor: string, { nome, indicadoPor }: QuemFecha) =>
  indicadoPor === null
    ? `Aberto por ${abertoPor}. Só quem abriu fecha este lote.`
    : `Aberto por ${abertoPor}. Quem fecha é ${nome}, por indicação de ${indicadoPor}.`

const lista = new Intl.ListFormat('pt-BR')
/** "João, Ana e Pedro". */
export const juntar = (nomes: readonly string[]) => lista.format(nomes)

export function faltaAprovar(aprovacoes: readonly Aprovacao[]): string | null {
  const nomes = aprovacoes.filter((a) => a.em === null).map((a) => a.quem)
  return nomes.length > 0 ? `Falta a aprovação de ${juntar(nomes)}.` : null
}

export type FaseDoFechamento = 'pedir' | 'esperar' | 'fechar'

/** O que cabe a quem fecha o lote agora. O banco confere de novo. */
export function faseDoFechamento({
  lote,
  aprovacoes,
}: Pick<EstadoDoLote, 'aprovacoes'> & { lote: Pick<Lote, 'emConferencia'> }): FaseDoFechamento {
  if (aprovacoes.length === 0) return 'fechar'
  if (!lote.emConferencia) return 'pedir'
  return aprovacoes.every((a) => a.em !== null) ? 'fechar' : 'esperar'
}
