import { competenciaDe, MESES } from './competencia'
import { anoDe, montar, type DataIso } from './data'

/** Um mês com lote, para o Conselho Econômico (DIZ-002-R06). */
export interface SomaDoMes {
  mes: DataIso
  total: number
  /** `null`: menos de 5. O limite é o de `adminQuery_resumoDizimo`. */
  contribuintes: number | null
}

export interface MesDoAno {
  mes: DataIso
  nome: string
  emAndamento: boolean
  /** `null`: mês sem lote, que é diferente de zero. */
  soma: SomaDoMes | null
}

/** O menor que o endereço aceita, como em `lerMes`. */
export const PRIMEIRO_ANO = 2000

/** `ano` vem do endereço. O que não for ano, ou ainda não chegou, vira o atual. */
export function lerAno(ano: unknown, hoje: DataIso): number {
  const atual = anoDe(hoje)
  return typeof ano === 'string' && /^20\d{2}$/.test(ano) ? Math.min(Number(ano), atual) : atual
}

/** Os meses do ano até o de hoje, com ou sem lote. */
export function mesesDoAno(ano: number, somas: readonly SomaDoMes[], hoje: DataIso): MesDoAno[] {
  const atual = competenciaDe(hoje)
  return MESES.map((nome, i) => ({ nome, mes: montar(ano, i + 1, 1) }))
    .filter(({ mes }) => mes <= atual)
    .map(({ nome, mes }) => ({
      mes,
      nome,
      emAndamento: mes === atual,
      soma: somas.find((s) => s.mes === mes) ?? null,
    }))
}
