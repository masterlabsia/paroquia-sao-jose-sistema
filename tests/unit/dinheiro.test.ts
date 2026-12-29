import { describe, expect, it } from 'vitest'

import { lerValor, reais } from '@/lib/dinheiro'

describe('lerValor', () => {
  it.each([
    ['50', 50],
    ['50,5', 50.5],
    ['50.50', 50.5],
    ['1.234', 1234],
    ['1.234,56', 1234.56],
    ['R$ 1.234,56', 1234.56],
    ['0', 0],
  ])('%s', (texto, valor) => expect(lerValor(texto)).toBe(valor))

  it.each(['', 'abc', '-5', '1,234', '1.23.4', '12.34,5', '5,', '1000001', '1e3'])(
    'recusa "%s" em vez de adivinhar',
    (texto) => expect(lerValor(texto)).toBeNull(),
  )

  it('escreve em reais', () => {
    expect(reais(1234.5)).toBe('R$\u00a01.234,50')
    expect(reais(-10)).toBe('-R$\u00a010,00')
  })
})
