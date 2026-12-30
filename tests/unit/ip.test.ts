import { describe, expect, it } from 'vitest'

import { ipDoCliente } from '@/lib/auth/ip'

const ler = (cabecalhos: Record<string, string>) => ipDoCliente(new Headers(cabecalhos))

describe('IP que vai para a auditoria', () => {
  it('na Netlify vale o cabeçalho dela, mesmo com um x-forwarded-for forjado', () => {
    expect(
      ler({ 'x-nf-client-connection-ip': '203.0.113.7', 'x-forwarded-for': '198.51.100.9' }),
    ).toBe('203.0.113.7')
    expect(ler({ 'x-nf-client-connection-ip': '2001:db8::1' })).toBe('2001:db8::1')
  })

  it('fora dela, o primeiro da lista do x-forwarded-for', () => {
    expect(ler({ 'x-forwarded-for': ' 203.0.113.7 , 100.64.0.2' })).toBe('203.0.113.7')
  })

  it('sem cabeçalho, ou vazio, não inventa', () => {
    expect(ler({})).toBeNull()
    expect(ler({ 'x-nf-client-connection-ip': ' ', 'x-forwarded-for': '' })).toBeNull()
  })
})
