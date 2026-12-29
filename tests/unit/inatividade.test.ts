import { describe, expect, it } from 'vitest'

import {
  AVISO_INATIVIDADE_MS,
  LIMITE_INATIVIDADE_MS,
  deveAvisarInatividade,
  expirouPorInatividade,
  lerCarimbo,
  msAteExpirar,
} from '@/lib/auth/inatividade'

const MIN = 60 * 1000
const AGORA = 1_700_000_000_000

describe('expiração por inatividade', () => {
  it('30 minutos de limite, aviso aos 27', () => {
    expect(LIMITE_INATIVIDADE_MS).toBe(30 * MIN)
    expect(AVISO_INATIVIDADE_MS).toBe(27 * MIN)
  })

  it.each([
    [0, false],
    [29, false],
    [30, true],
    [31, true],
  ])('%i minutos parados -> expirou=%s', (minutos, esperado) => {
    expect(expirouPorInatividade(AGORA - minutos * MIN, AGORA)).toBe(esperado)
  })

  it.each([
    [26, false],
    [27, true],
    [29, true],
    // Depois de expirar não avisa mais: quem expirou vai para o login, e a
    // faixa de aviso em cima do redirect seria ruído.
    [30, false],
  ])('%i minutos parados -> avisa=%s', (minutos, esperado) => {
    expect(deveAvisarInatividade(AGORA - minutos * MIN, AGORA)).toBe(esperado)
  })

  it('nunca devolve tempo negativo', () => {
    expect(msAteExpirar(AGORA - 90 * MIN, AGORA)).toBe(0)
  })
})

describe('lerCarimbo', () => {
  it.each([
    [undefined, null],
    [null, null],
    ['', null],
    ['abc', null],
    ['1700000000000', 1_700_000_000_000],
  ])('%s -> %s', (entrada, esperado) => {
    expect(lerCarimbo(entrada)).toBe(esperado)
  })
})
