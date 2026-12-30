import { describe, expect, it } from 'vitest'

import { problemaDaSenha } from '@/lib/auth/senha'

describe('problemaDaSenha', () => {
  const nova = 'girassol-azul'

  it('aceita uma senha boa, repetida igual e diferente da atual', () => {
    expect(problemaDaSenha('antiga', nova, nova)).toBeNull()
  })

  it('recusa curta, só com espaços, longa, repetida errado e igual à atual', () => {
    expect(problemaDaSenha('antiga', 'curta', 'curta')).toMatch(/pelo menos 10/)
    expect(problemaDaSenha('antiga', ' '.repeat(12), ' '.repeat(12))).toMatch(/pelo menos 10/)
    // 40 letras, 80 bytes.
    expect(problemaDaSenha('antiga', 'ã'.repeat(40), 'ã'.repeat(40))).toMatch(/longa demais/)
    expect(problemaDaSenha('antiga', nova, 'girassol-verde')).toMatch(/não são iguais/)
    expect(problemaDaSenha(nova, nova, nova)).toMatch(/diferente da atual/)
  })
})
