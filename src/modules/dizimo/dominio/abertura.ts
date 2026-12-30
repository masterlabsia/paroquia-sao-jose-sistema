import { ehDataIso, type DataIso } from './data'
import type { OrigemLote } from './mesa'
import { lerMissa, missasDoDia, missaSugerida } from './missa'

export interface Abertura {
  origem: OrigemLote
  data: DataIso
  horario: string | null
}

/**
 * Do endereço vem uma missa sem lote (DIZ-001-R12) ou um dia da Secretaria
 * (DIZ-002-R08). O que for inválido é ignorado: vale a missa do momento, ou hoje.
 */
export function lerAbertura(
  endereco: { origem?: unknown; data?: unknown; horario?: unknown },
  hoje: DataIso,
  hora: string,
): Abertura {
  if (endereco.origem === 'secretaria') {
    const data = ehDataIso(endereco.data) && endereco.data <= hoje ? endereco.data : hoje
    return { origem: 'secretaria', data, horario: missasDoDia(data)[0] ?? null }
  }
  return {
    origem: 'missa',
    ...(lerMissa(endereco, hoje) ?? { data: hoje, horario: missaSugerida(hoje, hora) }),
  }
}
