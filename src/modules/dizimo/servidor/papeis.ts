import 'server-only'

import type { PapelSistema } from '@/lib/auth/papeis'

// SDD 001, seção 7. A Tesouraria não entra: vê só código e nome.
export const LEEM_CADASTRO = ['paroco', 'admin', 'secretaria', 'pastoral_dizimo'] as const
export const ESCREVEM_CADASTRO = ['secretaria', 'pastoral_dizimo'] as const

export const escreveCadastro = (papeis: readonly PapelSistema[]) =>
  ESCREVEM_CADASTRO.some((papel) => papeis.includes(papel))
