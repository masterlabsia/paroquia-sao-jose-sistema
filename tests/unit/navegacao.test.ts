import { describe, expect, it } from 'vitest'

import { filtrarMenu, menuPorGrupo } from '@/lib/auth/navegacao'
import { MODULOS } from '@/modules/registro'

const rotulos = (busca: string, papel: 'paroco' | 'secretaria' = 'paroco') =>
  filtrarMenu(menuPorGrupo(MODULOS, [papel]), busca).flatMap(({ itens }) =>
    itens.map((modulo) => modulo.rotulo),
  )

describe('busca do menu', () => {
  it('acha sem acento e sem maiúscula', () => {
    expect(rotulos('  CALENDARIO ')).toEqual(['Calendário'])
    expect(rotulos('acao soc')).toEqual(['Ação social'])
  })

  it('vazia devolve tudo o que o papel vê', () => {
    expect(rotulos('')).toHaveLength(8)
  })

  it('não revela tela que o papel não vê', () => {
    expect(rotulos('tesouraria', 'secretaria')).toEqual([])
  })
})
