import { describe, expect, it } from 'vitest'

import { cn } from '@/lib/utils'

describe('cn com os tokens do projeto', () => {
  it('não confunde tamanho de texto com cor', () => {
    expect(cn('text-rotulo', 'text-azul-sobre')).toBe('text-rotulo text-azul-sobre')
  })

  it.each([
    ['text-rotulo', 'text-corpo'],
    ['text-tinta', 'text-azul'],
    ['rounded-cartao', 'rounded-campo'],
    ['shadow-cartao', 'shadow-painel'],
  ])('%s perde para %s', (antes, depois) => {
    expect(cn(antes, depois)).toBe(depois)
  })
})
