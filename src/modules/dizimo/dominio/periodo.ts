import { competenciaDe, lerMes, MESES, nomeDaCompetencia, somarMeses } from './competencia'
import { diaDaSemana, ehDataIso, formatarData, mesDe, somarDias, type DataIso } from './data'
import { emCentavos, FORMAS, type Forma } from './lote'
import type { ResumoLote } from './mesa'

/** O fim de semana vai de segunda a domingo (DIZ-002-R02). */
export interface Periodo {
  tipo: 'mes' | 'fim-de-semana'
  inicio: DataIso
  fim: DataIso
}

export const mesInteiro = (inicio: DataIso): Periodo => ({
  tipo: 'mes',
  inicio,
  fim: somarDias(somarMeses(inicio, 1), -1),
})

/** A semana, de segunda a domingo, em que o dia cai. */
const semanaDe = (dia: DataIso): Periodo => {
  const fim = somarDias(dia, (7 - diaDaSemana(dia)) % 7)
  return { tipo: 'fim-de-semana', inicio: somarDias(fim, -6), fim }
}

/** De segunda a sexta, o último que terminou. De sábado em diante, o atual. */
const fimDeSemanaAtual = (hoje: DataIso) =>
  semanaDe([0, 6].includes(diaDaSemana(hoje)) ? hoje : somarDias(hoje, -7))

/** `mes=aaaa-mm` ou `domingo=aaaa-mm-dd`, do endereço. O inválido vira o atual. */
export function lerPeriodo(
  { mes, domingo }: { mes?: unknown; domingo?: unknown },
  hoje: DataIso,
): Periodo {
  if (domingo === undefined) return mesInteiro(lerMes(mes, hoje))
  return ehDataIso(domingo) ? semanaDe(domingo) : fimDeSemanaAtual(hoje)
}

/** De um extrato, que só tem as datas. Nem semana nem mês inteiros: `null`. */
export const periodoDasDatas = (inicio: DataIso, fim: DataIso): Periodo | null =>
  [semanaDe(inicio), mesInteiro(competenciaDe(inicio))].find(
    (p) => p.inicio === inicio && p.fim === fim,
  ) ?? null

export const vizinho = ({ tipo, inicio }: Periodo, passo: 1 | -1): Periodo =>
  tipo === 'mes' ? mesInteiro(somarMeses(inicio, passo)) : semanaDe(somarDias(inicio, 7 * passo))

/**
 * Do mês, o último domingo dele, ou o atual se for o mês de hoje. Do fim de semana,
 * o mês do domingo, ou o de hoje: a semana de hoje pode acabar no mês que vem.
 */
export function trocarTipo({ tipo, inicio, fim }: Periodo, hoje: DataIso): Periodo {
  if (tipo === 'fim-de-semana') {
    const atual = inicio <= hoje && hoje <= fim
    return mesInteiro(competenciaDe(atual ? hoje : fim))
  }
  if (inicio === competenciaDe(hoje)) return fimDeSemanaAtual(hoje)
  return semanaDe(somarDias(fim, -diaDaSemana(fim)))
}

export const nomeDoPeriodo = ({ tipo, inicio, fim }: Periodo) =>
  tipo === 'mes' ? nomeDaCompetencia(inicio) : `${formatarData(inicio)} a ${formatarData(fim)}`

export const enderecoDoPeriodo = ({ tipo, inicio, fim }: Periodo) =>
  `/dizimo/prestacao-de-contas?${tipo === 'mes' ? `mes=${inicio.slice(0, 7)}` : `domingo=${fim}`}`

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
