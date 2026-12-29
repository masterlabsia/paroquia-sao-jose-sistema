import 'server-only'

import type { PapelSistema } from '@/lib/auth/papeis'

// SDD 001, seção 7. A Tesouraria não entra: vê só código e nome.
export const LEEM_CADASTRO = ['paroco', 'admin', 'secretaria', 'pastoral_dizimo'] as const
export const ESCREVEM_CADASTRO = ['secretaria', 'pastoral_dizimo'] as const
// A Secretaria só com a chave ligada, e só nos próprios lotes: `acesso-lotes.ts`.
export const LEEM_LOTES = [
  'paroco',
  'admin',
  'tesouraria',
  'pastoral_dizimo',
  'secretaria',
] as const
export const OPERAM_LOTES = ['pastoral_dizimo', 'secretaria'] as const

export const escreveCadastro = (papeis: readonly PapelSistema[]) =>
  ESCREVEM_CADASTRO.some((papel) => papeis.includes(papel))
