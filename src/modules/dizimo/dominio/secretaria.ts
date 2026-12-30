import { somarDias, type DataIso } from './data'
import type { ResumoLote } from './mesa'

/**
 * Os dias em que a Secretaria recebe, de segunda a sábado, cada um com os lotes dele
 * (DIZ-002-R08). O domingo só entra se tiver lote: senão, o valor somaria sem se ver.
 */
export function diasDaSecretaria<L extends Pick<ResumoLote, 'origem' | 'data'>>(
  segunda: DataIso,
  lotes: readonly L[],
): { data: DataIso; lotes: L[] }[] {
  return Array.from({ length: 7 }, (_, dia) => {
    const data = somarDias(segunda, dia)
    return { data, lotes: lotes.filter((l) => l.origem === 'secretaria' && l.data === data) }
  }).filter((dia, i) => i < 6 || dia.lotes.length > 0)
}
