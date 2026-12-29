import { competenciaDe, somarMeses } from './competencia'
import type { DataIso } from './data'

const MESES_SEM_CONTRIBUIR = 3

/**
 * Três meses COMPLETOS seguidos sem contribuir. Sinal pastoral, não cobrança.
 *
 * O mês atual não conta, porque ainda não acabou. E só conta mês em que o
 * sistema já valia e a pessoa já estava inscrita: sem isso, a base importada
 * inteira apareceria no primeiro dia.
 */
export function precisaDeAcompanhamento(entrada: {
  competencias: readonly DataIso[]
  inscritoEm: DataIso
  inicioDoUso: DataIso
  hoje: DataIso
}): boolean {
  const { competencias, inscritoEm, inicioDoUso, hoje } = entrada
  const primeira = somarMeses(competenciaDe(hoje), -MESES_SEM_CONTRIBUIR)
  // Inscrição no meio do mês: o primeiro mês completo é o seguinte.
  const contaDesde = [inscritoEm, inicioDoUso]
    .map((d) => (d === competenciaDe(d) ? d : somarMeses(competenciaDe(d), 1)))
    .reduce((a, b) => (a > b ? a : b))
  if (contaDesde > primeira) return false
  return !competencias.some((c) => c >= primeira)
}
