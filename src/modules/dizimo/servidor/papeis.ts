import 'server-only'

import { temAlgumPapel, type PapelSistema } from '@/lib/auth/papeis'

// SDD 001, seção 7. A Tesouraria não entra: vê só código e nome.
export const LEEM_CADASTRO = ['paroco', 'admin', 'secretaria', 'pastoral_dizimo'] as const
// A Administração entrou no 0010.
export const ESCREVEM_CADASTRO = ['secretaria', 'pastoral_dizimo', 'admin'] as const
// A Secretaria não vê se alguém contribuiu, nem com a chave ligada (SDD, seção 7).
// DIZ-003-R02: são também os que acompanham quem parou de contribuir.
export const VEEM_CONTRIBUICAO = ['pastoral_dizimo', 'paroco', 'admin'] as const
// DIZ-003-R01: o mês de início, em /admin/paroquia.
export const DEFINEM_INICIO = ['paroco', 'admin'] as const
// DIZ-001-R07 e R11: assinar e desfazer. Entregar é na mesa.
export const PREPARAM_CARTAO = ['pastoral_dizimo'] as const
// DIZ-001-R03: a Administração vê os aniversários só dentro do módulo.
const VEEM_ALERTA = ['pastoral_dizimo', 'secretaria', 'paroco'] as const
// DIZ-002-R01. A Secretaria não: somaria só os próprios lotes, um total errado.
export const LEEM_TODOS_OS_LOTES = ['paroco', 'admin', 'tesouraria', 'pastoral_dizimo'] as const
// A Secretaria só com a chave ligada, e só nos próprios lotes: `acesso-lotes.ts`.
export const LEEM_LOTES = [...LEEM_TODOS_OS_LOTES, 'secretaria'] as const
export const OPERAM_LOTES = ['pastoral_dizimo', 'secretaria'] as const
// DIZ-004-R05 e R06: o Pároco e a Administração indicam e podem ser indicados.
export const CONFEREM_LOTES = ['paroco', 'admin', ...OPERAM_LOTES] as const
// DIZ-004-R10. A Secretaria pede, mas não decide.
export const DECIDEM_CORRECAO = ['pastoral_dizimo', 'paroco', 'admin'] as const
export const PASSAM_FECHAMENTO = ['paroco', 'admin'] as const

export const escreveCadastro = (papeis: readonly PapelSistema[]) =>
  temAlgumPapel(papeis, ESCREVEM_CADASTRO)

export const veContribuicao = (papeis: readonly PapelSistema[]) =>
  temAlgumPapel(papeis, VEEM_CONTRIBUICAO)

export const veAlertaDeAniversarios = (papeis: readonly PapelSistema[]) =>
  temAlgumPapel(papeis, VEEM_ALERTA)
