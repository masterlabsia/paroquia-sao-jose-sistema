import { describe, expect, it } from 'vitest'

import { GRUPOS_MENU } from '@/lib/auth/navegacao'
import { MODULOS } from '@/modules/registro'

import { MODULOS_POR_PAPEL, TODOS_OS_PAPEIS } from '../setup/matriz-rbac'

// Camada 1 (o que o menu oferece) conferida contra a matriz RBAC do PRD.
// A camada 2 (o que a RLS permite) é conferida em tests/rls/negativo.test.ts
// contra a MESMA matriz. É o modelo de defesa em profundidade verificado
// consigo mesmo.

describe('manifestos de módulo', () => {
  it('todo módulo declarado no registro tem entrada na matriz', () => {
    const semMatriz = MODULOS.filter((m) => !MODULOS_POR_PAPEL[m.id]).map((m) => m.id)
    expect(semMatriz).toEqual([])
  })

  it('toda entrada da matriz tem módulo registrado', () => {
    const registrados = new Set(MODULOS.map((m) => m.id))
    const semModulo = Object.keys(MODULOS_POR_PAPEL).filter((id) => !registrados.has(id))
    expect(semModulo).toEqual([])
  })

  it.each(MODULOS.map((m) => [m.id, m] as const))(
    '%s declara exatamente os papéis da matriz RBAC',
    (id, modulo) => {
      expect([...modulo.papeis].sort()).toEqual([...MODULOS_POR_PAPEL[id]].sort())
    },
  )

  it('nenhum módulo declara papel inexistente', () => {
    for (const modulo of MODULOS) {
      for (const papel of modulo.papeis) {
        expect(TODOS_OS_PAPEIS).toContain(papel)
      }
    }
  })

  it('rota é única e começa com barra', () => {
    const rotas = MODULOS.map((m) => m.rota)
    expect(new Set(rotas).size).toBe(rotas.length)
    for (const rota of rotas) expect(rota.startsWith('/')).toBe(true)
  })

  it('id é único', () => {
    const ids = MODULOS.map((m) => m.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('grupo do menu é um dos grupos do design system', () => {
    for (const modulo of MODULOS) {
      expect(GRUPOS_MENU).toContain(modulo.grupo)
    }
  })

  it('os módulos sensíveis são financeiro, admin e dízimo (plano §3.5, SDD 001 §12)', () => {
    const sensiveis = MODULOS.filter((m) => m.sensivel)
      .map((m) => m.id)
      .sort()
    expect(sensiveis).toEqual(['admin', 'dizimo', 'financeiro'])
  })
})
