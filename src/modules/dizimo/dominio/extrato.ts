import { formatarData } from './data'
import { FORMAS, ROTULO_FORMA, totaisPorForma } from './lote'
import { nomeDoLote, type LoteComRegistros } from './mesa'
import { fraseDeAbertos, nomeDoPeriodo, type Periodo, type TotaisDoPeriodo } from './periodo'

type EmReais = (valor: number) => string

/**
 * O que se cola no grupo (DIZ-002-R05). Só recebe totais: sem nome na entrada, não
 * há como um dizimista ou alguém da equipe sair no texto.
 */
export function textoDoExtrato(
  oQue: readonly string[],
  { total, formas, contribuicoes, abertos }: TotaisDoPeriodo,
  emReais: EmReais,
): string {
  return (
    [
      ['Dízimo', ...oQue],
      FORMAS.map((forma) => `${ROTULO_FORMA[forma]}: ${emReais(formas[forma])}`),
      [
        contribuicoes === 1 ? '1 contribuição' : `${contribuicoes} contribuições`,
        `Total: ${emReais(total)}`,
      ],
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
    contribuicoes: registros.filter((r) => r.estornadoEm === null).length,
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
