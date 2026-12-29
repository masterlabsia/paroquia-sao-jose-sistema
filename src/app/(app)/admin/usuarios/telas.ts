import { modulosVisiveis } from '@/lib/auth/navegacao'
import { PAPEIS, type PapelSistema } from '@/lib/auth/papeis'
import { MODULOS } from '@/modules/registro'

/** Derivado dos manifestos: a tela nunca promete algo diferente do menu. */
export const TELAS_POR_PAPEL = Object.fromEntries(
  PAPEIS.map((papel) => [papel, modulosVisiveis(MODULOS, [papel]).map((m) => m.rotulo)]),
) as Record<PapelSistema, string[]>
