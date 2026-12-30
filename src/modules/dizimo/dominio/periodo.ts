import { MESES } from './competencia'
import { mesDe, type DataIso } from './data'
import { emCentavos, FORMAS, type Forma } from './lote'
import type { ResumoLote } from './mesa'

export interface TotaisDoPeriodo {
  total: number
  formas: Record<Forma, number>
  contribuicoes: number
  abertos: number
}

/** Cada lote já vem somado do banco, sem as estornadas (DIZ-002-R01). */
export function somarLotes(
  lotes: readonly Pick<ResumoLote, 'situacao' | 'contribuicoes' | 'total' | 'formas'>[],
): TotaisDoPeriodo {
  const somar = (valorDe: (lote: (typeof lotes)[number]) => number) =>
    lotes.reduce((soma, lote) => soma + emCentavos(valorDe(lote)), 0) / 100
  return {
    total: somar((l) => l.total),
    formas: Object.fromEntries(
      FORMAS.map((forma) => [forma, somar((l) => l.formas[forma])]),
    ) as Record<Forma, number>,
    contribuicoes: lotes.reduce((soma, l) => soma + l.contribuicoes, 0),
    abertos: lotes.filter((l) => l.situacao === 'aberto').length,
  }
}

export const fraseDeAbertos = (quantos: number) =>
  `${quantos === 1 ? '1 lote ainda aberto' : `${quantos} lotes ainda abertos`}: os valores podem mudar`

/** Na entrada do Dízimo (DIZ-002-R07). `total` já escrito em reais; nulo: nenhum lote. */
export function fraseDoMes(inicio: DataIso, total: string | null): string {
  const mes = MESES[mesDe(inicio) - 1]
  return total === null ? `Sem lotes em ${mes}` : `Total de ${mes}: ${total}`
}
