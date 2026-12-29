import { anoDe, mesDe, montar, type DataIso } from './data'

export const MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
]

/** Competência é sempre o dia 1 do mês. */
export const competenciaDe = (data: DataIso): DataIso => montar(anoDe(data), mesDe(data), 1)

export function somarMeses(competencia: DataIso, meses: number): DataIso {
  const total = anoDe(competencia) * 12 + (mesDe(competencia) - 1) + meses
  return montar(Math.floor(total / 12), (total % 12) + 1, 1)
}

export const nomeDaCompetencia = (competencia: DataIso) =>
  `${MESES[mesDe(competencia) - 1]} de ${anoDe(competencia)}`
