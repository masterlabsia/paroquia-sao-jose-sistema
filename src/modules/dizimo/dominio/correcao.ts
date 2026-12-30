import type { DataIso } from './data'
import type { Forma } from './lote'
import type { Registro } from './mesa'

/** Pedido que espera outra pessoa, em lote fechado (DIZ-004-R10). */
export interface CorrecaoEmEspera {
  id: string
  contribuicao: string
  quem: string
  em: string
  /** Quem está vendo é quem pediu: não decide. */
  eu: boolean
  motivo: string
  /** O que entra no lugar. Nulo: é só o estorno. */
  novo: {
    dizimista: Registro['dizimista']
    competencia: DataIso
    valor: number
    forma: Forma
  } | null
}

export interface DecisaoCorrecao {
  id: string
  aprova: boolean
  motivo: string
}

export const correcoesEsperando = (quantas: number) =>
  quantas === 1 ? '1 correção esperando aprovação' : `${quantas} correções esperando aprovação`
