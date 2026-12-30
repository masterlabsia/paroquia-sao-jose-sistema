import 'server-only'

import type { PapelSistema } from '@/lib/auth/papeis'

// SDD 001, seção 7. A Tesouraria não entra: vê só código e nome.
export const LEEM_CADASTRO = ['paroco', 'admin', 'secretaria', 'pastoral_dizimo'] as const
// A Administração entrou no 0010; o SDD só a deixava ler.
export const ESCREVEM_CADASTRO = ['secretaria', 'pastoral_dizimo', 'admin'] as const
// A Secretaria não vê se alguém contribuiu, nem com a chave ligada (SDD, seção 7).
const VEEM_CONTRIBUICAO = ['pastoral_dizimo', 'paroco', 'admin'] as const
// DIZ-001-R03: a Administração vê os aniversários só dentro do módulo.
const VEEM_ALERTA = ['pastoral_dizimo', 'secretaria', 'paroco'] as const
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

export const veContribuicao = (papeis: readonly PapelSistema[]) =>
  VEEM_CONTRIBUICAO.some((papel) => papeis.includes(papel))

export const veAlertaDeAniversarios = (papeis: readonly PapelSistema[]) =>
  VEEM_ALERTA.some((papel) => papeis.includes(papel))
