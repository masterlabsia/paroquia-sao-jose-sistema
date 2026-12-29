import { describe, expect, it } from 'vitest'

import {
  justificativaValida,
  papeisDepois,
  podeAlterar,
  podeDecidir,
  situacaoDoPapel,
  type VinculoPapel,
} from './acesso'

const vinculo = (papel: string, status: VinculoPapel['status']): VinculoPapel => ({
  id: papel,
  papel,
  status,
  solicitadoPor: 'admin',
  solicitadoEm: '2026-12-01T12:00:00Z',
  motivo: null,
})

const VINCULOS = [vinculo('cantina', 'aprovado'), vinculo('secretaria', 'solicitado')]
const admin = { id: 'admin', pede: true, aprova: false }
const paroco = { id: 'paroco', pede: false, aprova: true }

describe('gestão de acesso', () => {
  it('lê a situação de cada papel', () => {
    expect(situacaoDoPapel(VINCULOS, 'cantina')).toBe('aprovado')
    expect(situacaoDoPapel(VINCULOS, 'secretaria')).toBe('aguardando')
    expect(situacaoDoPapel(VINCULOS, 'tesouraria')).toBe('sem')
  })

  it('administração marca, pároco desmarca, ninguém mexe no que aguarda', () => {
    expect(podeAlterar('sem', admin)).toBe(true)
    expect(podeAlterar('sem', paroco)).toBe(false)
    expect(podeAlterar('aprovado', admin)).toBe(false)
    expect(podeAlterar('aprovado', paroco)).toBe(true)
    expect(podeAlterar('aguardando', { id: 'x', pede: true, aprova: true })).toBe(false)
  })

  it('quem pediu não decide, mesmo acumulando os dois papéis', () => {
    const pedido = VINCULOS[1]!
    expect(podeDecidir(pedido, paroco)).toBe(true)
    expect(podeDecidir(pedido, admin)).toBe(false)
    expect(podeDecidir(pedido, { id: 'admin', pede: true, aprova: true })).toBe(false)
  })

  it('pedido que aguarda não conta como acesso', () => {
    expect(papeisDepois(VINCULOS, new Set())).toEqual(['cantina'])
    expect(papeisDepois(VINCULOS, new Set(['cantina', 'tesouraria']))).toEqual(['tesouraria'])
  })

  it('espaço não vale como justificativa', () => {
    expect(justificativaValida('          ')).toBe(false)
    expect(justificativaValida('saiu da equipe')).toBe(true)
  })
})
