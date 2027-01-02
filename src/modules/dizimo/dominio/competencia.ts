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

/** `mes` vem do endereço, `aaaa-mm`. O que não for mês vira o atual. */
export const lerMes = (mes: unknown, hoje: DataIso): DataIso =>
  typeof mes === 'string' && /^20\d{2}-(0[1-9]|1[0-2])$/.test(mes)
    ? `${mes}-01`
    : competenciaDe(hoje)

export function somarMeses(competencia: DataIso, meses: number): DataIso {
  const total = anoDe(competencia) * 12 + (mesDe(competencia) - 1) + meses
  return montar(Math.floor(total / 12), (total % 12) + 1, 1)
}

/** "janeiro", sem ano. */
export const nomeDoMes = (data: DataIso) => MESES[mesDe(data) - 1]!

export const nomeDaCompetencia = (competencia: DataIso) =>
  `${MESES[mesDe(competencia) - 1]} de ${anoDe(competencia)}`

/**
 * Os meses que uma lista oferece: de um ano antes de `base` a um ano depois. O já
 * gravado entra, mesmo fora da faixa: senão, abrir a tela o trocaria.
 */
export function mesesAoRedor(base: DataIso, gravado: DataIso | null = null): DataIso[] {
  const meses = Array.from({ length: 25 }, (_, i) => somarMeses(competenciaDe(base), i - 12))
  return !gravado || meses.includes(gravado) ? meses : [gravado, ...meses].sort()
}
