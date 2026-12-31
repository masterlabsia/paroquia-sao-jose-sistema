import { nomeDaCompetencia } from './competencia'
import type { DataIso } from './data'
import { diferencas, FORMAS, formaComQuantas, type Contado, type Forma } from './lote'
import type { OrigemLote, SituacaoLote } from './mesa'

// SDD 001, seção 6. O conteúdo é montado e guardado pelo banco: aqui só se lê.

/** A bobina de 80 mm ou a folha comum. Uma escolha por computador. */
export const PAPEIS = ['bobina', 'a4'] as const
export type PapelImpressao = (typeof PAPEIS)[number]
export const COOKIE_PAPEL = 'psj_papel'
export const lerPapel = (valor: unknown): PapelImpressao => (valor === 'a4' ? 'a4' : 'bobina')

/** M06: a escolha fica como na última vez, também por computador. */
export const ESCOLHAS_RECIBO = ['nao', 'sim', 'cupom'] as const
export type EscolhaRecibo = (typeof ESCOLHAS_RECIBO)[number]
export const COOKIE_RECIBO = 'psj_recibo'
export const lerEscolhaRecibo = (valor: unknown): EscolhaRecibo =>
  ESCOLHAS_RECIBO.find((escolha) => escolha === valor) ?? 'nao'

interface Totais extends Record<Forma, number> {
  total: number
  contribuicoes: number
  /** Falta nos extratos emitidos antes do 0023. */
  quantas?: Record<Forma, number>
}

export type ConteudoRecibo =
  | {
      modelo: 'devolucao'
      codigo: number
      nome: string
      forma: Forma
      data: DataIso
      total: number
      meses: { competencia: DataIso; valor: number }[]
      cupom: boolean
      registradoPor: string
    }
  | {
      modelo: 'entrega_especie'
      origem: OrigemLote
      data: DataIso
      horario: string | null
      dinheiro: number
    }
  | ({
      modelo: 'extrato_lote'
      origem: OrigemLote
      data: DataIso
      horario: string | null
      situacao: SituacaoLote
      contado: Contado
    } & Totais)
  | ({
      modelo: 'extrato_periodo'
      inicio: DataIso
      fim: DataIso
      lotes: number
      lotesAbertos: number
    } & Totais)

export type ModeloRecibo = ConteudoRecibo['modelo']

export const TITULO_RECIBO: Record<ModeloRecibo, string> = {
  devolucao: 'Devolução do dízimo',
  entrega_especie: 'Entrega de dinheiro à Sacristia',
  extrato_lote: 'Extrato do lote',
  extrato_periodo: 'Extrato do período',
}

export interface Recibo {
  id: string
  numero: number
  lote: string | null
  paroquia: string
  cabecalho: string | null
  mensagem: string | null
  /** Quem tirou o original. */
  emitidoPor: string
  emitidoEm: string
  /** Preenchido em 2ª via: o número do original e quem reimprimiu. */
  via: { original: number; por: string; em: string } | null
  /** Alguma contribuição dele foi estornada. */
  cancelado: boolean
  conteudo: ConteudoRecibo
}

export type PedidoRecibo =
  | { modelo: 'devolucao'; envio: string; cupom: boolean }
  | { modelo: 'entrega_especie' | 'extrato_lote'; lote: string }
  | { modelo: 'extrato_periodo'; inicio: DataIso; fim: DataIso }

/** Um extrato de período que já saiu (DIZ-002-R04). */
export interface ExtratoEmitido {
  id: string
  numero: number
  em: string
  por: string
}

export interface ResultadoRecibo {
  id?: string
  /** Já havia o original: nada foi emitido, e `id` é o dele. */
  existente?: boolean
  erro?: string
}

export interface LinhaExtrato {
  forma: Forma
  rotulo: string
  valor: number
  /** Só onde o contado não bate com o registrado. */
  diferenca: number | null
}

export function linhasDoExtrato(
  totais: Record<Forma, number> & Pick<Totais, 'quantas'>,
  contado: Contado,
): LinhaExtrato[] {
  const difere = new Map<Forma, number>(
    diferencas(totais, contado).map((d) => [d.forma, d.diferenca]),
  )
  return FORMAS.map((forma) => ({
    forma,
    rotulo: formaComQuantas(forma, totais.quantas?.[forma]),
    valor: totais[forma],
    diferenca: difere.get(forma) ?? null,
  }))
}

export interface ContribuicaoDaPessoa {
  envio: string
  competencia: DataIso
  valor: number
  forma: Forma
  data: DataIso
  estornada: boolean
}

export interface ContribuicaoAgrupada extends Omit<ContribuicaoDaPessoa, 'competencia' | 'valor'> {
  meses: DataIso[]
  total: number
}

/** Vários meses pagos de uma vez são uma linha e um recibo só. */
export function agruparPorEnvio(lista: readonly ContribuicaoDaPessoa[]): ContribuicaoAgrupada[] {
  const grupos = new Map<string, ContribuicaoAgrupada>()
  for (const { competencia, valor, ...resto } of lista) {
    const chave = `${resto.envio} ${resto.estornada}`
    const grupo = grupos.get(chave) ?? { ...resto, meses: [], total: 0 }
    grupo.meses.push(competencia)
    grupo.total = (Math.round(grupo.total * 100) + Math.round(valor * 100)) / 100
    grupos.set(chave, grupo)
  }
  return [...grupos.values()].map((g) => ({ ...g, meses: g.meses.sort() }))
}

/** "janeiro de 2027" ou "janeiro de 2027 a março de 2027". */
export function nomeDosMeses(meses: readonly DataIso[]): string {
  const primeiro = nomeDaCompetencia(meses[0]!)
  return meses.length === 1 ? primeiro : `${primeiro} a ${nomeDaCompetencia(meses.at(-1)!)}`
}
