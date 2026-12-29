import { describe, expect, it } from 'vitest'

import { destinoInterno } from '@/lib/auth/destino'

describe('destinoInterno', () => {
  it.each(['/', '/financeiro', '/financeiro?competencia=2026-12', '/membros#fim'])(
    'aceita %s',
    (caminho) => expect(destinoInterno(caminho)).toBe(caminho),
  )

  it.each([
    '//example.com',
    '/\\example.com',
    '/\t/example.com',
    '/\n/example.com',
    '/.//example.com',
    '/a/..//example.com',
    'https://example.com',
    'javascript:alert(1)',
    'financeiro',
    '',
    null,
    undefined,
  ])('recusa %j', (valor) => expect(destinoInterno(valor)).toBe('/'))
})
