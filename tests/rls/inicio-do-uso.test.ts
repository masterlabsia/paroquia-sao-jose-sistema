import type { SupabaseClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { PapelSistema } from '@/lib/auth/papeis'

import { clienteDoPapel } from '../setup/clientes'
import { TODOS_OS_PAPEIS } from '../setup/matriz-rbac'

const c = {} as Record<PapelSistema, SupabaseClient>
let antes: string | null

const mudar = (quem: SupabaseClient, mes: string | null) =>
  quem
    .from('paroquia')
    .update({ dizimo_inicio_do_uso: mes })
    .not('id', 'is', null)
    .select('id, dizimo_inicio_do_uso')
const ler = async () =>
  (await c.paroco.from('paroquia').select('dizimo_inicio_do_uso').single()).data!
    .dizimo_inicio_do_uso as string | null

beforeAll(async () => {
  for (const papel of TODOS_OS_PAPEIS) c[papel] = await clienteDoPapel(papel)
  antes = await ler()
})
// É o banco de quem desenvolve: devolve o que havia.
afterAll(async () => {
  expect((await mudar(c.paroco, antes)).error).toBeNull()
})

describe('DIZ-003-R01: o mês em que o sistema passou a valer', () => {
  it('só Pároco e Administração mudam', async () => {
    await mudar(c.paroco, '2001-01-01').then(({ error }) => expect(error?.code).toBe('23514'))
    for (const papel of TODOS_OS_PAPEIS) {
      await mudar(c.paroco, '2021-01-01')
      const pode = papel === 'paroco' || papel === 'admin'
      // Para quem não pode, a RLS não acha linha a mudar.
      const { data, error } = await mudar(c[papel], '2021-02-01')
      expect(error, papel).toBeNull()
      expect(data, papel).toHaveLength(pode ? 1 : 0)
      expect(await ler(), papel).toBe(pode ? '2021-02-01' : '2021-01-01')
    }
  })

  it('guarda sempre o dia 1', async () => {
    expect((await mudar(c.admin, '2021-02-10')).error?.code).toBe('23514')
  })

  it('a auditoria guarda quem definiu, quando, o antes e o depois', async () => {
    await mudar(c.paroco, '2021-03-01')
    const { data } = await mudar(c.admin, '2021-04-01')
    const { data: eu } = await c.admin.auth.getUser()
    const { data: registro } = await c.paroco
      .from('audit_log')
      .select('ator_id, acao, payload_diff, ocorrido_em')
      .eq('entidade', 'paroquia')
      .eq('entidade_id', data![0]!.id)
      .order('id', { ascending: false })
      .limit(1)
      .single()
    expect(registro).toMatchObject({
      ator_id: eu.user!.id,
      acao: 'update',
      payload_diff: { dizimo_inicio_do_uso: { antes: '2021-03-01', depois: '2021-04-01' } },
    })
    expect(Date.now() - Date.parse(registro!.ocorrido_em)).toBeLessThan(60_000)
  })
})
