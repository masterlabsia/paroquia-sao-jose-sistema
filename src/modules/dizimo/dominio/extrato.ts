import { formatarData } from './data'
import {
  FORMAS,
  formaComQuantas,
  fraseDeContribuicoes,
  quantasPorForma,
  totaisPorForma,
} from './lote'
import { nomeDoLote, quantasValem, type LoteComRegistros } from './mesa'
import { fraseDeAbertos, nomeDoPeriodo, type Periodo, type TotaisDoPeriodo } from './periodo'

type EmReais = (valor: number) => string

/**
 * O que se cola no grupo (DIZ-002-R05). Só recebe totais, e em `oQue` a missa ou o
 * período: nunca nome de dizimista, de quem recebeu ou da equipe.
 */
export function textoDoExtrato(
  oQue: readonly string[],
  { total, formas, quantas, contribuicoes, abertos }: TotaisDoPeriodo,
  emReais: EmReais,
): string {
  return (
    [
      ['Dízimo', ...oQue],
      FORMAS.map((forma) => `${formaComQuantas(forma, quantas[forma])}: ${emReais(formas[forma])}`),
      [fraseDeContribuicoes(contribuicoes), `Total: ${emReais(total)}`],
      ...(abertos > 0 ? [[`${fraseDeAbertos(abertos)}.`]] : []),
    ]
      .map((linhas) => linhas.join('\n'))
      .join('\n\n')
      // O espaço que não quebra é para a tela; colado, atrapalha a busca.
      .replaceAll('\u00a0', ' ')
  )
}

export function extratoDoLote({ lote, registros }: LoteComRegistros, emReais: EmReais): string {
  const { total, ...formas } = totaisPorForma(registros)
  const totais = {
    total,
    formas,
    quantas: quantasPorForma(registros),
    contribuicoes: quantasValem(registros),
    abertos: lote.situacao === 'aberto' ? 1 : 0,
  }
  return textoDoExtrato([nomeDoLote(lote), formatarData(lote.data)], totais, emReais)
}

export const extratoDoPeriodo = (periodo: Periodo, totais: TotaisDoPeriodo, emReais: EmReais) =>
  textoDoExtrato(
    [`${periodo.tipo === 'mes' ? '' : 'Fim de semana, '}${nomeDoPeriodo(periodo)}`],
    totais,
    emReais,
  )
