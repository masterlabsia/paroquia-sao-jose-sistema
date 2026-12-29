// Isomórfico de propósito: o menu precisa destes tipos no cliente e os guards
// no servidor. Sem 'server-only' e sem import de Next ou Supabase.

import type { Database } from '@/lib/db/tipos-supabase'

export type PapelSistema = Database['public']['Enums']['papel_sistema']
export type StatusPapel = Database['public']['Enums']['status_papel']

export const PAPEIS: readonly PapelSistema[] = [
  'paroco',
  'admin',
  'tesouraria',
  'conselho_economico',
  'secretaria',
  'pastoral_dizimo',
  'acao_social',
  'cantina',
] as const

/**
 * Precedência para EXIBIÇÃO e atribuição em log. Espelha `papel_principal()` no
 * banco (0002) — se uma mudar, a outra tem de mudar junto, e o teste de unidade
 * existe para isso.
 *
 * Nunca use para decidir acesso: um usuário acumula papéis, e reduzir isso a um
 * só perde exatamente a informação que a matriz RBAC precisa.
 */
export function papelPrincipal(papeis: readonly PapelSistema[]): PapelSistema | null {
  for (const papel of PAPEIS) {
    if (papeis.includes(papel)) return papel
  }
  return null
}

export function temAlgumPapel(
  papeis: readonly PapelSistema[],
  exigidos: readonly PapelSistema[],
): boolean {
  return exigidos.some((papel) => papeis.includes(papel))
}

/**
 * MFA obrigatório (plano §3.6). São os papéis que movem dinheiro ou concedem
 * acesso — a conta de quem assina é a que vale a pena roubar.
 */
export const PAPEIS_COM_MFA: readonly PapelSistema[] = ['paroco', 'tesouraria', 'admin'] as const

export function exigeMfa(papeis: readonly PapelSistema[]): boolean {
  return temAlgumPapel(papeis, PAPEIS_COM_MFA)
}

/** Rótulos do design system. Uma palavra por conceito, e é esta. */
export const ROTULO_PAPEL: Record<PapelSistema, string> = {
  paroco: 'Pároco',
  admin: 'Administração',
  tesouraria: 'Tesouraria',
  conselho_economico: 'Conselho Econômico',
  secretaria: 'Secretaria',
  pastoral_dizimo: 'Pastoral do Dízimo',
  acao_social: 'Ação Social',
  cantina: 'Cantina',
}
