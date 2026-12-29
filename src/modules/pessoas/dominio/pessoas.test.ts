import { describe, expect, it } from 'vitest'

import { normalizarNome, palavrasDeBusca } from './nome'
import { formatarTelefone, lerTelefone } from './telefone'

describe('normalizarNome', () => {
  it.each([
    ['MARIA DA SILVA', 'Maria da Silva'],
    ['  JOSÉ   DOS SANTOS E SOUZA ', 'José dos Santos e Souza'],
    ["ANA D'ÁVILA SÁ-PEREIRA", "Ana D'Ávila Sá-Pereira"],
    ['E. DE LIMA', 'E. de Lima'],
    ['Maria di Paula', 'Maria di Paula'],
  ])('%s → %s', (entrada, saida) => expect(normalizarNome(entrada)).toBe(saida))
})

describe('lerTelefone', () => {
  it.each([
    ['98888-1234', 'ddd_presumido', '21988881234'],
    ['2446-1234', 'ddd_presumido', '2124461234'],
    ['(24) 98888-1234', 'ok', '24988881234'],
    ['21 988881234', 'ok', '21988881234'],
    ['21 2446-1234', 'ok', '2124461234'],
    ['21 90000000', 'telefone_invalido', null],
    ['21 900000-0000', 'telefone_invalido', null],
    ['', 'sem_telefone', null],
    [null, 'sem_telefone', null],
  ])('%s → %s', (entrada, situacao, telefone) =>
    expect(lerTelefone(entrada)).toEqual({ situacao, telefone }),
  )

  it('formata celular e fixo', () => {
    expect(formatarTelefone('21988881234')).toBe('(21) 98888-1234')
    expect(formatarTelefone('2124461234')).toBe('(21) 2446-1234')
  })
})

describe('M09: palavras da busca', () => {
  it('sem acento, e sem curinga digitado', () => {
    expect(palavrasDeBusca("  José D'Ávila ")).toEqual(['jose', 'd_avila'])
    expect(palavrasDeBusca('% _')).toEqual([])
  })
})
