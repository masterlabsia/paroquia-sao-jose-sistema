import { describe, expect, it } from 'vitest'

import {
  PAPEIS,
  PAPEIS_COM_MFA,
  exigeMfa,
  papelPrincipal,
  temAlgumPapel,
  type PapelSistema,
} from '@/lib/auth/papeis'

// Teste de tabela puro. Sem banco, sem servidor — é o padrão que a Fase 1 vai
// usar para as sete regras de domínio da seção 3.3 do plano.

describe('papelPrincipal', () => {
  const casos: Array<[PapelSistema[], PapelSistema | null]> = [
    [[], null],
    [['cantina'], 'cantina'],
    [['secretaria', 'paroco'], 'paroco'],
    [['cantina', 'tesouraria'], 'tesouraria'],
    [['admin', 'paroco'], 'paroco'],
    [['conselho_economico', 'secretaria'], 'conselho_economico'],
    [['acao_social', 'pastoral_dizimo'], 'pastoral_dizimo'],
  ]

  it.each(casos)('%s -> %s', (papeis, esperado) => {
    expect(papelPrincipal(papeis)).toBe(esperado)
  })

  it('a ordem de precedência cobre os oito papéis, sem repetir', () => {
    expect(new Set(PAPEIS).size).toBe(8)
  })

  it('não depende da ordem em que os papéis chegam', () => {
    expect(papelPrincipal(['admin', 'paroco'])).toBe(papelPrincipal(['paroco', 'admin']))
  })
})

describe('temAlgumPapel', () => {
  it('é falso quando não há interseção', () => {
    expect(temAlgumPapel(['cantina'], ['paroco', 'admin'])).toBe(false)
  })

  it('é verdadeiro com um papel só em comum', () => {
    expect(temAlgumPapel(['cantina', 'tesouraria'], ['tesouraria'])).toBe(true)
  })

  it('é falso com lista de exigidos vazia — negar por padrão', () => {
    expect(temAlgumPapel(['paroco'], [])).toBe(false)
  })
})

describe('exigeMfa', () => {
  it.each(PAPEIS_COM_MFA)('%s exige MFA', (papel) => {
    expect(exigeMfa([papel])).toBe(true)
  })

  it.each(PAPEIS.filter((p) => !PAPEIS_COM_MFA.includes(p)))('%s não exige MFA', (papel) => {
    expect(exigeMfa([papel])).toBe(false)
  })

  it('basta um papel com MFA para exigir', () => {
    expect(exigeMfa(['cantina', 'tesouraria'])).toBe(true)
  })
})
