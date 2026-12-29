// Datas do domínio são texto ISO (`2026-12-01`), como o banco devolve. `Date`
// carrega fuso, e fuso transforma dia 1 em dia 30 do mês anterior.

export type DataIso = string

const partes = (data: DataIso) => data.split('-').map(Number) as [number, number, number]
const dois = (n: number) => String(n).padStart(2, '0')

export const montar = (ano: number, mes: number, dia: number): DataIso =>
  `${String(ano).padStart(4, '0')}-${dois(mes)}-${dois(dia)}`

export const anoDe = (data: DataIso) => partes(data)[0]
export const mesDe = (data: DataIso) => partes(data)[1]
export const diaDe = (data: DataIso) => partes(data)[2]

/** 0 = domingo. */
export function diaDaSemana(data: DataIso): number {
  const [ano, mes, dia] = partes(data)
  return new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay()
}

export function somarDias(data: DataIso, dias: number): DataIso {
  const [ano, mes, dia] = partes(data)
  return new Date(Date.UTC(ano, mes - 1, dia + dias)).toISOString().slice(0, 10)
}

export const ehBissexto = (ano: number) => (ano % 4 === 0 && ano % 100 !== 0) || ano % 400 === 0
