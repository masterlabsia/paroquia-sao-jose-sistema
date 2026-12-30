import type { EstadoDoLote, Lote } from './mesa'

/** Uma linha por pessoa que precisa aprovar o lote. */
export interface Aprovacao {
  quem: string
  em: string | null
  /** É de quem está vendo a tela. */
  eu: boolean
}

export interface PedidoAprovacao {
  lote: string
  /** A que a tela mostrava. Se o lote mudou depois, o banco recusa. */
  versao: number
}

const lista = new Intl.ListFormat('pt-BR')

export function faltaAprovar(aprovacoes: readonly Aprovacao[]): string | null {
  const nomes = aprovacoes.filter((a) => a.em === null).map((a) => a.quem)
  return nomes.length > 0 ? `Falta a aprovação de ${lista.format(nomes)}.` : null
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
