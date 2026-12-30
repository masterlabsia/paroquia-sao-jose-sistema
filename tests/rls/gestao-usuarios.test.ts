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

  it('administração só aprova documentando a autorização do pároco', async () => {
    const idAdmin = await idDe(admin)
    const aprovar = (
      cliente: SupabaseClient,
      extra: { usuario?: string; papeis?: string[]; em?: string; como?: string } = {},
    ) =>
      cliente.rpc('aprovar_com_autorizacao', {
        p_usuario: extra.usuario ?? alvo,
        p_papeis: extra.papeis ?? ['cantina', 'secretaria'],
        p_autorizado_em: extra.em ?? '2026-01-05',
        p_autorizacao: extra.como ?? 'por telefone, no teste',
      })

    // Um dos dois já tem pedido; o outro nasce na aprovação.
    const pedido = await admin
      .from('usuario_papel')
      .insert({ auth_user_id: alvo, papel: 'cantina', solicitado_por: idAdmin })
      .select('id')
      .single()
    expect(pedido.error).toBeNull()

    // Pela tabela, a administração continua sem aprovar.
    const direto = await admin
      .from('usuario_papel')
      .update({ status: 'aprovado' })
      .eq('id', pedido.data!.id)
      .select('id')
    expect(direto.data ?? []).toEqual([])

    expect((await aprovar(admin, { como: 'sim       ' })).error?.code).toBe('22023')
    expect((await aprovar(admin, { em: '2999-01-01' })).error?.code).toBe('22023')
    expect((await aprovar(admin, { papeis: [] })).error?.code).toBe('22023')
    expect((await aprovar(admin, { papeis: ['paroco'] })).error?.code).toBe('PS008')
    expect((await aprovar(admin, { usuario: idAdmin, papeis: ['tesouraria'] })).error?.code).toBe(
      'PS008',
    )
    for (const papel of TODOS_OS_PAPEIS.filter((p) => p !== 'admin')) {
      expect((await aprovar(await clienteDoPapel(papel))).error?.code, papel).toBe('42501')
    }
    expect((await aprovar(clienteAnonimo())).error).not.toBeNull()

    const feito = await aprovar(admin)
    expect(feito.error).toBeNull()
    expect(feito.data).toBe(2)
    expect((await aprovar(admin)).data, 'repetir não faz nada').toBe(0)

    const { data: linhas } = await paroco
      .from('usuario_papel')
      .select('id, aprovado_por, autorizado_em, autorizacao')
      .eq('auth_user_id', alvo)
      .eq('status', 'aprovado')
    expect(linhas).toHaveLength(2)
    for (const linha of linhas!) {
      // Quem aprovou foi a administração, e o registro diz isso.
      expect(linha.aprovado_por).toBe(idAdmin)
      expect(linha.autorizado_em).toBe('2026-01-05')
      expect(linha.autorizacao).toBe('por telefone, no teste')
    }

    const { data: auditado } = await paroco
      .from('audit_log')
      .select('payload_diff')
      .eq('entidade', 'usuario_papel')
      .eq('entidade_id', pedido.data!.id)
      .eq('acao', 'update')
      .single()
    expect(auditado?.payload_diff.autorizacao.depois).toBe('por telefone, no teste')

    // Nem o pároco reescreve a autorização; retirar o acesso a preserva.
    const daConta = () => paroco.from('usuario_papel')
    const mexer = await daConta()
      .update({ autorizacao: 'outra história qualquer' })
      .eq('id', pedido.data!.id)
    expect(mexer.error?.code).toBe('42501')
    const retirado = await daConta()
      .update({ status: 'revogado' })
      .eq('auth_user_id', alvo)
      .eq('status', 'aprovado')
      .select('autorizacao')
    expect(retirado.error).toBeNull()
    expect(retirado.data!.map((l) => l.autorizacao)).toEqual([
      'por telefone, no teste',
      'por telefone, no teste',
    ])
  })

  it('a autorização não entra pela tabela, nem por quem aprova', async () => {
    const pedido = await admin
      .from('usuario_papel')
      .insert({ auth_user_id: alvo, papel: 'cantina', solicitado_por: await idDe(admin) })
      .select('id')
      .single()
    const { error } = await paroco
      .from('usuario_papel')
      .update({
        status: 'aprovado',
        autorizado_em: '2026-01-05',
        autorizacao: 'escrita direto na tabela',
      })
      .eq('id', pedido.data!.id)
    expect(error?.code).toBe('42501')
    await paroco.from('usuario_papel').update({ status: 'rejeitado' }).eq('id', pedido.data!.id)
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
