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

export const DIAS_DA_SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

/** No começo da frase: "Terça". */
export function nomeDoDia(data: DataIso): string {
  const dia = DIAS_DA_SEMANA[diaDaSemana(data)]!
  return `${dia[0]!.toUpperCase()}${dia.slice(1)}`
}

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

export function dataExiste(ano: number, mes: number, dia: number): boolean {
  const data = new Date(Date.UTC(ano, mes - 1, dia))
  return data.getUTCMonth() === mes - 1 && data.getUTCDate() === dia
}

/** Uma data que existe, de 2000 em diante. Para o que vem do navegador. */
export const ehDataIso = (valor: unknown): valor is DataIso =>
  typeof valor === 'string' && /^20\d{2}-\d{2}-\d{2}$/.test(valor) && dataExiste(...partes(valor))

/** "12/05/1990" ou "12051990" → `1990-05-12`. Data impossível → `null`. */
export function lerDataBr(texto: string): DataIso | null {
  const achado = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$|^(\d{2})(\d{2})(\d{4})$/.exec(texto.trim())
  if (!achado) return null
  const [dia, mes, ano] = achado.slice(1).filter(Boolean).map(Number) as [number, number, number]
  return ano >= 1900 && dataExiste(ano, mes, dia) ? montar(ano, mes, dia) : null
}

/** "dom": cabe no bloco do dia. */
export const diaCurto = (data: DataIso) => DIAS_DA_SEMANA[diaDaSemana(data)]!.slice(0, 3)

/** "05/01", sem ano. */
export const diaEMes = (dia: number, mes: number) => `${dois(dia)}/${dois(mes)}`

export const formatarData = (data: DataIso) =>
  `${dois(diaDe(data))}/${dois(mesDe(data))}/${anoDe(data)}`
