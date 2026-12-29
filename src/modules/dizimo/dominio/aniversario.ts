import { anoDe, diaDaSemana, ehBissexto, mesDe, montar, somarDias, type DataIso } from './data'

export interface Aniversario {
  dia: number
  mes: number
}

/** Quem nasceu em 29/02 comemora em 28/02 nos anos comuns. */
export function dataNoAno({ dia, mes }: Aniversario, ano: number): DataIso {
  return montar(ano, mes, dia === 29 && mes === 2 && !ehBissexto(ano) ? 28 : dia)
}

/** Semana de domingo a sábado (M33). */
export function semanaDe(hoje: DataIso): { inicio: DataIso; fim: DataIso } {
  const inicio = somarDias(hoje, -diaDaSemana(hoje))
  return { inicio, fim: somarDias(inicio, 6) }
}

export function naSemana(aniversario: Aniversario, hoje: DataIso): boolean {
  const { inicio, fim } = semanaDe(hoje)
  // Na virada do ano a semana pertence a dois anos.
  return [anoDe(inicio), anoDe(fim)].some((ano) => {
    const data = dataNoAno(aniversario, ano)
    return inicio <= data && data <= fim
  })
}

export type GrupoAniversario = 'hoje' | 'semana' | 'mes'

/** Os três grupos do painel (M19). `null`: não é deste mês nem desta semana. */
export function grupoDoAniversario(
  aniversario: Aniversario,
  hoje: DataIso,
): GrupoAniversario | null {
  if (dataNoAno(aniversario, anoDe(hoje)) === hoje) return 'hoje'
  if (naSemana(aniversario, hoje)) return 'semana'
  return aniversario.mes === mesDe(hoje) ? 'mes' : null
}

/**
 * O ano do cartão a entregar agora, ou `null` se nenhum está no prazo: da
 * véspera do mês (o mês anterior inteiro) até o fim do mês seguinte.
 */
export function anoDoCartao({ mes }: Aniversario, hoje: DataIso): number | null {
  const atual = anoDe(hoje) * 12 + mesDe(hoje)
  for (const ano of [anoDe(hoje) - 1, anoDe(hoje), anoDe(hoje) + 1]) {
    if (Math.abs(ano * 12 + mes - atual) <= 1) return ano
  }
  return null
}
