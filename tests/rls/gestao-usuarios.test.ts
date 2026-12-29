import type { SupabaseClient } from '@supabase/supabase-js'
import { beforeAll, describe, expect, it } from 'vitest'

import { clienteAnonimo, clienteComPapel, clienteDoPapel } from '../setup/clientes'
import { CONTA_ACESSO, CONTA_SEM_PAPEL, TODOS_OS_PAPEIS } from '../setup/matriz-rbac'

const idDe = async (cliente: SupabaseClient) => (await cliente.auth.getUser()).data.user!.id

describe('usuarios_do_sistema', () => {
  for (const papel of TODOS_OS_PAPEIS) {
    const permitido = papel === 'paroco' || papel === 'admin'
    it(`${papel} ${permitido ? 'lista' : 'NÃO lista'} as contas`, async () => {
      const { data } = await (await clienteDoPapel(papel)).rpc('usuarios_do_sistema')
      if (permitido) expect(data.length).toBeGreaterThanOrEqual(TODOS_OS_PAPEIS.length)
      else expect(data ?? []).toEqual([])
    })
  }

  it('conta sem papel e anônimo não listam', async () => {
    const semPapel = await clienteComPapel(CONTA_SEM_PAPEL)
    expect((await semPapel.rpc('usuarios_do_sistema')).data ?? []).toEqual([])
    const anonimo = await clienteAnonimo().rpc('usuarios_do_sistema')
    expect(anonimo.error).not.toBeNull()
    expect(anonimo.data ?? []).toEqual([])
  })
})

describe('transição de usuario_papel', () => {
  let admin: SupabaseClient
  let paroco: SupabaseClient
  let alvo: string

  beforeAll(async () => {
    admin = await clienteDoPapel('admin')
    paroco = await clienteDoPapel('paroco')
    alvo = await idDe(await clienteComPapel(CONTA_ACESSO))
    // Sobra de execução interrompida.
    const mudar = (de: string, para: string) =>
      paroco
        .from('usuario_papel')
        .update({ status: para })
        .eq('auth_user_id', alvo)
        .eq('status', de)
    await mudar('solicitado', 'rejeitado')
    await mudar('aprovado', 'revogado')
  })

  it('o banco carimba a autoria, o pedido é imutável e o revogado não volta', async () => {
    const idAdmin = await idDe(admin)
    const idParoco = await idDe(paroco)
    const pedido = await admin
      .from('usuario_papel')
      .insert({ auth_user_id: alvo, papel: 'cantina', solicitado_por: idAdmin })
      .select()
      .single()
    expect(pedido.error).toBeNull()

    const atualizar = (valores: Record<string, unknown>) =>
      paroco.from('usuario_papel').update(valores).eq('id', pedido.data.id).select().single()

    expect((await atualizar({ papel: 'tesouraria' })).error?.code).toBe('42501')
    expect((await atualizar({ solicitado_por: alvo })).error?.code).toBe('42501')

    // Tenta atribuir a aprovação a outra pessoa.
    const aprovado = await atualizar({ status: 'aprovado', aprovado_por: alvo })
    expect(aprovado.error).toBeNull()
    expect(aprovado.data.aprovado_por).toBe(idParoco)

    const revogado = await atualizar({ status: 'revogado', aprovado_por: alvo })
    expect(revogado.error).toBeNull()
    expect(revogado.data.revogado_por).toBe(idParoco)
    expect(revogado.data.aprovado_por).toBe(idParoco)

    expect((await atualizar({ status: 'aprovado' })).error?.code).toBe('42501')
  })

  it('não retira o último pároco nem o último admin', async () => {
    for (const papel of ['paroco', 'admin']) {
      const { error } = await paroco
        .from('usuario_papel')
        .update({ status: 'revogado' })
        .eq('papel', papel)
        .eq('status', 'aprovado')
      expect(error?.code, papel).toBe('PS001')
    }
  })
})
