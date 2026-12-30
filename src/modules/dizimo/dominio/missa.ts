import { dataExiste, diaDaSemana, somarDias, type DataIso } from './data'
import { DIAS, horaCurta, type ResumoLote } from './mesa'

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

export interface Missa {
  data: DataIso
  /** `hh:mm`. */
  horario: string
}

const HORA = 60
const DIA = 24 * HORA

/**
 * As da grade, dos últimos 7 dias, que não têm lote (DIZ-001-R12). Entra 1 hora
 * depois do horário. Sai no mesmo horário da semana seguinte, antes de a próxima
 * entrar: nunca há duas "Domingo, 9h".
 */
export function missasSemLote(
  hoje: DataIso,
  hora: string,
  lotes: readonly Pick<ResumoLote, 'origem' | 'data' | 'horario'>[],
): Missa[] {
  const semLote: Missa[] = []
  for (let dias = 0; dias <= 7; dias++) {
    const data = somarDias(hoje, -dias)
    for (const horario of missasDoDia(data).toReversed()) {
      const passou = dias * DIA + minutos(hora) - minutos(horario)
      if (passou < HORA || passou >= 7 * DIA) continue
      const tem = lotes.some(
        (l) => l.origem === 'missa' && l.data === data && l.horario === horario,
      )
      if (!tem) semLote.push({ data, horario })
    }
  }
  return semLote
}

/** Informa, e não cobra: pode ser que ninguém tenha contribuído. */
export function fraseSemLote({ data, horario }: Missa): string {
  const dia = DIAS[diaDaSemana(data)]!
  return `${dia[0]!.toUpperCase()}${dia.slice(1)}, ${horaCurta(horario)}: nenhum lote`
}

/**
 * A missa que veio no endereço. Data inválida ou futura: `null`, como se não
 * viesse nada. Horário fora da grade: o primeiro do dia, se houver.
 */
export function lerMissa(
  endereco: { data?: unknown; horario?: unknown },
  hoje: DataIso,
): { data: DataIso; horario: string | null } | null {
  const { data, horario } = endereco
  if (typeof data !== 'string' || !/^20\d{2}-\d{2}-\d{2}$/.test(data) || data > hoje) return null
  const [ano, mes, dia] = data.split('-').map(Number) as [number, number, number]
  if (!dataExiste(ano, mes, dia)) return null
  const missas = missasDoDia(data)
  return { data, horario: missas.find((m) => m === horario) ?? missas[0] ?? null }
}
