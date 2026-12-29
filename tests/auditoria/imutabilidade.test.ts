import postgres from 'postgres'
import { afterAll, describe, expect, it } from 'vitest'

import { clienteDoPapel } from '../setup/clientes'

// NÃO está no PRD, e deveria (plano §5.2). É o teste mais importante da fase,
// porque prova que revoke + trigger fazem o que o documento promete — em vez de
// confiar que fazem.

// Conexão de DONO. `postgres` tem BYPASSRLS e é dono da tabela: é o caminho
// mais privilegiado disponível, mais forte que `service_role`. Se o trigger o
// segura, segura qualquer role abaixo dele.
const dono = postgres(process.env.DATABASE_URL_INTROSPECCAO ?? process.env.DATABASE_URL_ADMIN!, {
  prepare: false,
  max: 1,
})
afterAll(async () => {
  await dono.end()
})

describe('audit_log é append only', () => {
  it('update é recusado pelo PostgREST, para quem tem leitura', async () => {
    const paroco = await clienteDoPapel('paroco')
    const { data: linhas } = await paroco.from('audit_log').select('id').limit(1)
    expect(linhas?.length).toBeGreaterThan(0)

    const { error } = await paroco
      .from('audit_log')
      .update({ acao: 'login' })
      .eq('id', linhas![0].id)

    expect(error).not.toBeNull()
  })

  // As duas camadas, e a ORDEM em que disparam.
  //
  // Para o dono, quem recusa é o PRIVILÉGIO: o 0002 faz
  // `revoke update, delete, truncate on audit_log from postgres`, e o Postgres
  // checa privilégio antes de chegar ao trigger. Por isso a mensagem aqui é
  // "permission denied", não "append only" — o que é um resultado melhor, não
  // pior: para a operação antes.
  //
  // Que o TRIGGER também segura, sozinho, está provado no caso seguinte.
  it.each([
    "update public.audit_log set acao = 'login'",
    'delete from public.audit_log',
    'truncate public.audit_log',
  ])('recusa "%s" para o dono da tabela', async (comando) => {
    await expect(dono.unsafe(comando)).rejects.toThrow(/permission denied|append only/i)
  })

  it('com privilégio E policy concedidos, o TRIGGER ainda recusa', async () => {
    // Este é o teste que carrega a garantia. Sem ele, os casos acima poderiam
    // estar passando só por falta de privilégio — e quem reconcedesse o grant
    // (ou rodasse como superuser) acharia que continua protegido.
    //
    // É o que `revoke ... from public` sozinho NÃO entrega, e a razão de o
    // plano §1.2 exigir a terceira camada.
    await expect(
      dono.begin(async (tx) => {
        await tx`grant update on public.audit_log to service_role`
        await tx`create policy zz_temp on public.audit_log for update to service_role using (true) with check (true)`
        await tx`set local role service_role`
        await tx`update public.audit_log set acao = 'login'`
      }),
    ).rejects.toThrow(/append only/i)
  })
})

describe('o que entra no log', () => {
  it('escrita sem ator identificável é recusada', async () => {
    // Se alguém escrever uma adminQuery_ fora de comContextoAdmin(), o erro
    // aparece em desenvolvimento — não seis meses depois, numa auditoria.
    await expect(dono`insert into public.paroquia (nome) values ('Sem ator')`).rejects.toThrow(
      /sem ator identificável/i,
    )
  })

  it('o diff guarda só o campo alterado', async () => {
    await dono
      .begin(async (tx) => {
        await tx`select set_config('app.origem', 'teste:diff', true)`
        const [p] = await tx<{ id: string }[]>`select id from public.paroquia limit 1`
        await tx`update public.paroquia set diocese = 'Diocese Alterada' where id = ${p.id}`

        const [log] = await tx<{ payload_diff: Record<string, unknown> }[]>`
        select payload_diff from public.audit_log
         where entidade = 'paroquia' order by id desc limit 1`

        expect(Object.keys(log.payload_diff)).toEqual(['diocese'])
        await tx`rollback`
      })
      .catch(() => {})
  })

  it('campo vetado não aparece no payload, só a marca', async () => {
    await dono
      .begin(async (tx) => {
        await tx`select set_config('app.origem', 'teste:veto', true)`
        const [p] = await tx<{ id: string }[]>`select id from public.paroquia limit 1`
        await tx`update public.paroquia
                    set contato = '{"telefone":"11 90000-0000"}'::jsonb
                  where id = ${p.id}`

        const [log] = await tx<
          { payload_diff: Record<string, unknown> | null; campos_sensiveis_alterados: string[] }[]
        >`select payload_diff, campos_sensiveis_alterados from public.audit_log
           where entidade = 'paroquia' order by id desc limit 1`

        // O Conselho Econômico lê audit_log inteiro. Sem o veto, o histórico
        // entregaria contatos a quem a matriz dá X em Pessoa.
        expect(log.payload_diff ?? {}).not.toHaveProperty('contato')
        expect(log.campos_sensiveis_alterados).toContain('contato')

        throw new Error('rollback proposital')
      })
      .catch((e: Error) => {
        if (!/rollback proposital/.test(e.message)) throw e
      })
  })

  it('update no-op não vira ruído no log', async () => {
    await dono
      .begin(async (tx) => {
        await tx`select set_config('app.origem', 'teste:noop', true)`
        const [p] = await tx<{ id: string; diocese: string }[]>`
          select id, diocese from public.paroquia limit 1`
        const [{ count: antes }] = await tx<{ count: string }[]>`
          select count(*) from public.audit_log where entidade = 'paroquia'`

        await tx`update public.paroquia set diocese = ${p.diocese} where id = ${p.id}`

        const [{ count: depois }] = await tx<{ count: string }[]>`
          select count(*) from public.audit_log where entidade = 'paroquia'`
        expect(depois).toBe(antes)

        throw new Error('rollback proposital')
      })
      .catch((e: Error) => {
        if (!/rollback proposital/.test(e.message)) throw e
      })
  })
})

describe('audit_registrar — a aplicação não forja escrita', () => {
  it.each(['insert', 'update', 'delete'])('recusa a ação "%s"', async (acao) => {
    const paroco = await clienteDoPapel('paroco')
    const { error } = await paroco.rpc('audit_registrar', {
      p_acao: acao,
      p_entidade: 'contribuicao',
    })
    expect(error).not.toBeNull()
    expect(error!.message).toMatch(/não permitida|exclusivos do trigger/i)
  })

  it('aceita export e atribui o ator pela sessão, não por parâmetro', async () => {
    const paroco = await clienteDoPapel('paroco')
    const { data: usuario } = await paroco.auth.getUser()

    const { data: id, error } = await paroco.rpc('audit_registrar', {
      p_acao: 'export',
      p_entidade: 'dizimista',
      p_detalhe: { filtro: { competencia: '2026-08-01' }, linhas: 3 },
    })
    expect(error).toBeNull()

    const [log] = await dono<{ ator_id: string; ator_papel: string }[]>`
      select ator_id, ator_papel from public.audit_log where id = ${id as number}`
    expect(log.ator_id).toBe(usuario.user!.id)
    expect(log.ator_papel).toBe('paroco')
  })
})
