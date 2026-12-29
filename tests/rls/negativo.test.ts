import { describe, expect, it } from 'vitest'

import { clienteAnonimo, clienteComPapel, clienteDoPapel } from '../setup/clientes'
import {
  ALLOWLIST_ANONIMA,
  CONTA_SEM_PAPEL,
  LEITURA_POR_TABELA,
  SEM_PAPEL_POR_TABELA,
  TABELAS,
  TODOS_OS_PAPEIS,
} from '../setup/matriz-rbac'

// (a) do plano §5.2. A matriz é DADO: uma linha nova gera dez testes — oito
// papéis, mais a conta sem papel, mais o anônimo.
//
// O ASSERT DE "SEM ACESSO" É SOBRE O DADO (conjunto vazio), NÃO SOBRE O STATUS
// HTTP. O PostgREST devolve `200 []` quando a RLS filtra e `401/403` quando
// falta grant, e as duas coisas são aceitáveis pelo PRD. Testar o status
// prenderia o teste a um detalhe de implementação da camada de privilégio.

describe('matriz RBAC pelo PostgREST', () => {
  for (const tabela of TABELAS) {
    const permitidos = LEITURA_POR_TABELA[tabela]

    describe(tabela, () => {
      for (const papel of TODOS_OS_PAPEIS) {
        const deveLer = permitidos.includes(papel)

        it(`${papel} ${deveLer ? 'lê' : 'NÃO lê'}`, async () => {
          const supabase = await clienteDoPapel(papel)
          const { data, error } = await supabase.from(tabela).select('*')

          if (deveLer) {
            expect(error, `${papel} deveria ler ${tabela}`).toBeNull()
            expect(Array.isArray(data)).toBe(true)
          } else {
            // Vazio OU erro de privilégio. Nunca uma linha sequer.
            expect(data ?? []).toEqual([])
          }
        })
      }

      it(`conta sem papel: escopo "${SEM_PAPEL_POR_TABELA[tabela]}"`, async () => {
        const supabase = await clienteComPapel(CONTA_SEM_PAPEL)
        const { data: usuario } = await supabase.auth.getUser()
        const { data } = await supabase.from(tabela).select('*')
        const linhas = data ?? []

        switch (SEM_PAPEL_POR_TABELA[tabela]) {
          case 'nada':
            expect(linhas).toEqual([])
            break
          case 'tudo':
            expect(Array.isArray(linhas)).toBe(true)
            break
          case 'proprias':
            // Não basta "veio alguma coisa": TODA linha tem de ser dela. Uma
            // policy que vazasse a fila inteira passaria num assert de contagem.
            expect(linhas.length).toBeGreaterThan(0)
            for (const linha of linhas) {
              expect((linha as { auth_user_id: string }).auth_user_id).toBe(usuario.user!.id)
            }
            break
        }
      })

      it('anônimo não lê', async () => {
        const supabase = clienteAnonimo()
        const { data } = await supabase.from(tabela).select('*')
        expect(data ?? []).toEqual([])
        expect(ALLOWLIST_ANONIMA).not.toContain(tabela)
      })
    })
  }

  it('meta-cobertura: nenhuma tabela de public fica fora da matriz', async () => {
    // Sem isto, uma tabela nova sobe sem nenhum caso na matriz e o teste passa
    // por omissão — que é o pior jeito de passar.
    const supabase = await clienteDoPapel('admin')
    const { data } = await supabase.rpc('papeis_do_usuario', {})
    expect(data).toBeTruthy()

    const { default: postgres } = await import('postgres')
    const sql = postgres(process.env.DATABASE_URL_ADMIN!, { prepare: false, max: 1 })
    try {
      const linhas = await sql<{ relname: string }[]>`
        select c.relname from pg_class c
         where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
         order by c.relname`
      const noBanco = linhas.map((l) => l.relname)
      expect([...noBanco].sort()).toEqual([...TABELAS].sort())
    } finally {
      await sql.end()
    }
  })
})

describe('segregação de função — a única que a Fase 0 entrega', () => {
  it('admin cria pedido, mas não consegue aprová-lo', async () => {
    const admin = await clienteDoPapel('admin')
    const { data: usuario } = await admin.auth.getUser()
    const idAdmin = usuario.user!.id

    const { data: criado, error: erroCriacao } = await admin
      .from('usuario_papel')
      .insert({ auth_user_id: idAdmin, papel: 'cantina', solicitado_por: idAdmin })
      .select()
      .single()

    expect(erroCriacao).toBeNull()
    expect(criado?.status).toBe('solicitado')
    expect(criado?.ativo).toBe(false)

    // O admin tenta aprovar o próprio pedido. A RLS não deixa: só o pároco
    // atualiza. Se deixasse, a constraint de segregação ainda pegaria.
    const { data: aprovado } = await admin
      .from('usuario_papel')
      .update({ status: 'aprovado', aprovado_por: idAdmin, aprovado_em: new Date().toISOString() })
      .eq('id', criado!.id)
      .select()

    expect(aprovado ?? []).toEqual([])

    // Limpeza: o pároco rejeita, para o próximo `db reset` não ser necessário.
    const paroco = await clienteDoPapel('paroco')
    const { data: pUser } = await paroco.auth.getUser()
    await paroco
      .from('usuario_papel')
      .update({
        status: 'rejeitado',
        rejeitado_por: pUser.user!.id,
        rejeitado_em: new Date().toISOString(),
      })
      .eq('id', criado!.id)
  })

  it('quem não é admin não consegue nem criar pedido', async () => {
    const tesouraria = await clienteDoPapel('tesouraria')
    const { data: usuario } = await tesouraria.auth.getUser()
    const { error } = await tesouraria.from('usuario_papel').insert({
      auth_user_id: usuario.user!.id,
      papel: 'paroco',
      solicitado_por: usuario.user!.id,
    })

    expect(error).not.toBeNull()
  })
})
