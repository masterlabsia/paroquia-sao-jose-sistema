import { diaDaSemana, type DataIso } from './data'

/** Grade do manual, p. 2. Outro horário continua possível na tela. */
const GRADE: Record<number, readonly string[]> = {
  6: ['16:00', '18:00'],
  0: ['07:00', '09:00', '18:00'],
}

const minutos = (hora: string) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5))

export const missasDoDia = (data: DataIso): readonly string[] => GRADE[diaDaSemana(data)] ?? []

/**
 * A missa do momento (M04): a última cuja mesa já abriu, 1 hora antes. Antes da
 * primeira mesa, a primeira do dia. Dia sem missa na grade: nenhuma.
 */
export function missaSugerida(data: DataIso, hora: string): string | null {
  const missas = missasDoDia(data)
  const abertas = missas.filter((missa) => minutos(missa) - 60 <= minutos(hora))
  return abertas.at(-1) ?? missas[0] ?? null
}
