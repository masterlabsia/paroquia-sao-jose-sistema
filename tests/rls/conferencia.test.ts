import { randomUUID } from 'node:crypto'

import type { SupabaseClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { PapelSistema } from '@/lib/auth/papeis'

import { clienteComPapel, clienteDoPapel } from '../setup/clientes'
import { limparDizimo } from '../setup/limpeza-dizimo'
import { CONTA_PASTORAL_2, CONTA_PASTORAL_3, TODOS_OS_PAPEIS } from '../setup/matriz-rbac'

// DIZ-004. Os lotes ficam em 2000, longe dos de `dizimo.test.ts`.

const PREFIXO = 'Teste Conferência'
const lotes: string[] = []
const c = {} as Record<PapelSistema, SupabaseClient>
let rosa: SupabaseClient
let joao: SupabaseClient
let ana: SupabaseClient
let dizimista: string
let sequencia = 0

const idDe = async (quem: SupabaseClient) => (await quem.auth.getUser()).data.user!.id

async function abrir(quem = rosa, origem = 'missa') {
  const { data, error } = await quem
    .from('lote_lancamento')
    .insert({
      origem,
      data: new Date(Date.UTC(2000, 0, ++sequencia)).toISOString().slice(0, 10),
      horario: origem === 'missa' ? '09:00' : null,
    })
    .select('id')
    .single()
  if (error) throw error
  lotes.push(data.id)
  return data.id as string
}

async function registrar(lote: string, quem: SupabaseClient, valor = 100) {
  const { data, error } = await quem
    .from('contribuicao')
    .insert({
      lote_id: lote,
      dizimista_id: dizimista,
      competencia: '2000-01-01',
      valor,
      forma: 'dinheiro',
      data_pagamento: '2000-01-02',
      envio_id: randomUUID(),
    })
    .select('id')
    .single()
  if (error) throw error
  return data.id as string
}

const estornar = (id: string, quem: SupabaseClient) =>
  quem.from('contribuicao').update({ motivo_estorno: 'valor digitado errado' }).eq('id', id)

const fechar = (lote: string, quem: SupabaseClient, p_dinheiro = 100) =>
  quem.rpc('fechar_lote', { p_lote: lote, p_dinheiro })

const pedir = (lote: string, quem = rosa, dados: Record<string, unknown> = {}) =>
  quem.rpc('pedir_conferencia', { p_lote: lote, p_dinheiro: 100, ...dados })

const aprovar = async (lote: string, quem: SupabaseClient, p_versao?: number) =>
  quem.rpc('aprovar_lote', { p_lote: lote, p_versao: p_versao ?? (await ler(lote)).versao })

/** Quem precisa aprovar, e se já aprovou. */
const situacao = async (lote: string) => {
  const { data, error } = await rosa.rpc('quem_aprova_o_lote', { p_lote: lote })
  if (error) throw error
  return Object.fromEntries(
    (data as { pessoa: string; aprovado_em: string | null }[]).map((l) => [
      l.pessoa,
      l.aprovado_em !== null,
    ]),
  )
}

const ler = async (lote: string) =>
  (await rosa.from('lote_lancamento').select().eq('id', lote).single()).data

const chave = (ligada: boolean) =>
  c.paroco
    .from('paroquia')
    .update({ secretaria_registra_dizimo: ligada })
    .not('id', 'is', null)
    .select('id')

beforeAll(async () => {
  for (const papel of TODOS_OS_PAPEIS) c[papel] = await clienteDoPapel(papel)
  rosa = c.pastoral_dizimo
  joao = await clienteComPapel(CONTA_PASTORAL_2)
  ana = await clienteComPapel(CONTA_PASTORAL_3)
  await limparDizimo([], PREFIXO)
  const { data, error } = await rosa.rpc('inscrever_dizimista', {
    p_dados: { nome: `${PREFIXO} José`, telefone: '21988880000' },
  })
  if (error) throw error
  dizimista = data[0].id
})
afterAll(() => limparDizimo(lotes, PREFIXO))

describe('DIZ-004-R01: só quem abriu fecha', () => {
  it('outra pessoa da Pastoral não fecha, nem por fora da função', async () => {
    const lote = await abrir()
    await registrar(lote, rosa)
    expect((await fechar(lote, joao)).error?.code).toBe('PS009')
    const direto = await joao
      .from('lote_lancamento')
      .update({ status: 'fechado', contado_dinheiro: 100 })
      .eq('id', lote)
    expect(direto.error?.code).toBe('PS009')
    for (const papel of TODOS_OS_PAPEIS.filter((p) => p !== 'pastoral_dizimo')) {
      expect((await fechar(lote, c[papel])).error, papel).not.toBeNull()
    }
    expect((await ler(lote)).status).toBe('aberto')

    expect((await fechar(lote, rosa)).data).toBe('fechado')
    expect((await ler(lote)).fechado_por).toBe(await idDe(rosa))
  })

  it('a mesa toda continua mudando o horário', async () => {
    const lote = await abrir()
    const { error } = await joao.from('lote_lancamento').update({ horario: '10:00' }).eq('id', lote)
    expect(error).toBeNull()
  })

  it('a Secretaria fecha o próprio lote, e a Pastoral não fecha por ela', async () => {
    await chave(true)
    try {
      const lote = await abrir(c.secretaria, 'secretaria')
      await registrar(lote, c.secretaria)
      expect((await fechar(lote, rosa)).error?.code).toBe('PS009')
      expect((await fechar(lote, c.secretaria)).data).toBe('fechado')
      expect((await ler(lote)).sem_conferencia).toBe(true)
    } finally {
      await chave(false)
    }
  })
})

describe('DIZ-004-R08: lote de uma pessoa só', () => {
  it('fecha com a marca, com ou sem contribuição, e a lista de lotes a traz', async () => {
    const sozinha = await abrir()
    await registrar(sozinha, rosa)
    const vazio = await abrir()
    await fechar(sozinha, rosa)
    await fechar(vazio, rosa, 0)
    const { data } = await c.tesouraria.rpc('resumo_dos_lotes', {
      p_inicio: '2000-01-01',
      p_fim: '2000-12-31',
    })
    const marcas = (data as { id: string; sem_conferencia: boolean }[])
      .filter((l) => [sozinha, vazio].includes(l.id))
      .map((l) => l.sem_conferencia)
    expect(marcas).toEqual([true, true])
  })

  it('ninguém põe nem tira a marca', async () => {
    const lote = await abrir()
    const forcar = rosa.from('lote_lancamento').update({ sem_conferencia: true }).eq('id', lote)
    expect((await forcar).error?.code).toBe('42501')
  })

  it('quem registrou e estornou, ou só estornou, trabalhou no lote', async () => {
    const trabalharam = async (lote: string) =>
      ((await rosa.rpc('quem_trabalhou_no_lote', { p_lote: lote })).data as { pessoa: string }[])
        .map((l) => l.pessoa)
        .sort()
    const estornado = await abrir()
    await estornar(await registrar(estornado, joao), joao)
    expect(await trabalharam(estornado)).toEqual([await idDe(joao)])

    const outro = await abrir()
    await estornar(await registrar(outro, rosa), ana)
    expect(await trabalharam(outro)).toEqual([await idDe(rosa), await idDe(ana)].sort())
  })
})

describe('DIZ-004-R02 a R04: pedir, aprovar e fechar', () => {
  /** Rosa abre; João e Ana registram 50 cada um. */
  async function comTodos() {
    const lote = await abrir()
    const deJoao = await registrar(lote, joao, 50)
    const deAna = await registrar(lote, ana, 50)
    return { lote, deJoao, deAna }
  }

  it('o caminho inteiro: pedir, aprovar todos, fechar', async () => {
    const { lote } = await comTodos()
    expect((await fechar(lote, rosa)).error?.code).toBe('PS010')
    expect((await pedir(lote, joao)).error?.code).toBe('PS009')
    expect((await pedir(lote)).error).toBeNull()
    expect(await situacao(lote)).toEqual({ [await idDe(joao)]: false, [await idDe(ana)]: false })
    expect((await ler(lote)).status).toBe('aberto')

    expect((await aprovar(lote, joao)).error).toBeNull()
    expect((await fechar(lote, rosa)).error?.code).toBe('PS010')
    expect((await aprovar(lote, ana)).error).toBeNull()
    expect((await fechar(lote, joao)).error?.code).toBe('PS009')
    // O contado aprovado é o que vale: fechar não o informa de novo.
    expect((await rosa.rpc('fechar_lote', { p_lote: lote })).data).toBe('fechado')
    expect(await ler(lote)).toMatchObject({
      contado_dinheiro: 100,
      sem_conferencia: false,
      fechado_por: await idDe(rosa),
    })
  })

  it('com diferença, o pedido exige a justificativa', async () => {
    const { lote } = await comTodos()
    expect((await pedir(lote, rosa, { p_dinheiro: 90 })).error?.code).toBe('PS002')
    expect((await pedir(lote, rosa, { p_dinheiro: null })).error?.code).toBe('23514')
    expect((await ler(lote)).conferencia_pedida_em).toBeNull()
    const justificado = { p_dinheiro: 90, p_justificativa: 'faltou uma nota de dez' }
    expect((await pedir(lote, rosa, justificado)).error).toBeNull()
    await aprovar(lote, joao)
    await aprovar(lote, ana)
    expect((await rosa.rpc('fechar_lote', { p_lote: lote })).data).toBe('divergente')
  })

  it('quem estornou tudo o que fez também aprova, e a marca não vem', async () => {
    const lote = await abrir()
    await estornar(await registrar(lote, joao), joao)
    expect((await fechar(lote, rosa, 0)).error?.code).toBe('PS010')
    await pedir(lote, rosa, { p_dinheiro: 0 })
    await aprovar(lote, joao)
    expect((await fechar(lote, rosa, 0)).data).toBe('fechado')
    expect((await ler(lote)).sem_conferencia).toBe(false)
  })

  it('sem outra pessoa, não há conferência a pedir', async () => {
    const lote = await abrir()
    await registrar(lote, rosa)
    expect((await pedir(lote)).error?.code).toBe('PS011')
  })

  it('aprovar duas vezes ao mesmo tempo grava uma', async () => {
    const { lote } = await comTodos()
    await pedir(lote)
    const { versao } = await ler(lote)
    const feitas = await Promise.all([1, 2, 3].map(() => aprovar(lote, joao, versao)))
    expect(feitas.map((f) => f.error)).toEqual([null, null, null])
    const { data } = await rosa.from('lote_aprovacao').select('pessoa').eq('lote_id', lote)
    expect(data).toEqual([{ pessoa: await idDe(joao) }])
  })

  it('só aprova quem trabalhou, por si, e com a conferência pedida', async () => {
    const lote = await abrir()
    await registrar(lote, joao)
    expect((await aprovar(lote, joao)).error?.code).toBe('PS011')
    await pedir(lote)
    expect((await aprovar(lote, rosa)).error?.code).toBe('PS012')
    expect((await aprovar(lote, ana)).error?.code).toBe('42501')
    for (const papel of TODOS_OS_PAPEIS.filter((p) => p !== 'pastoral_dizimo')) {
      expect((await aprovar(lote, c[papel], 1)).error?.code, papel).toBe('42501')
    }
    expect(await situacao(lote)).toEqual({ [await idDe(joao)]: false })
  })

  it('ninguém grava, muda nem apaga aprovação por fora', async () => {
    const lote = await abrir()
    await registrar(lote, joao)
    await pedir(lote)
    await aprovar(lote, joao)
    for (const quem of [rosa, joao, c.admin, c.paroco]) {
      const alvo = () => quem.from('lote_aprovacao')
      const tentativas = [
        await alvo().insert({ lote_id: lote, pessoa: await idDe(ana) }),
        await alvo().update({ caiu_em: null }).eq('lote_id', lote),
        await alvo().delete().eq('lote_id', lote),
        await quem.from('lote_lancamento').update({ versao: 1 }).eq('id', lote),
      ]
      expect(tentativas.map((t) => t.error?.code)).toEqual(Array(4).fill('42501'))
    }
    expect((await c.secretaria.from('lote_aprovacao').select()).data).toEqual([])
    expect((await c.conselho_economico.from('lote_aprovacao').select()).data).toEqual([])
  })

  it('R07: registrar, corrigir, estornar ou mudar o contado derruba as aprovações', async () => {
    const { lote, deJoao, deAna } = await comTodos()
    await pedir(lote)
    const recontar = (p_dinheiro: number) =>
      pedir(lote, rosa, { p_dinheiro, p_justificativa: 'troco que veio da gaveta' })
    const corrigir = () =>
      joao.rpc('corrigir_contribuicao', {
        p_contribuicao: deJoao,
        p_motivo: 'valor digitado errado',
        p_envio: randomUUID(),
        p_dizimista: dizimista,
        p_competencia: '2000-01-01',
        p_valor: 60,
        p_forma: 'dinheiro',
      })
    const mudancas: [string, () => PromiseLike<unknown>][] = [
      ['registrar', () => registrar(lote, ana, 10)],
      ['corrigir', corrigir],
      ['estornar', () => estornar(deAna, joao)],
      ['recontar', () => recontar(75)],
    ]
    for (const [mudanca, mudar] of mudancas) {
      await recontar(200)
      await aprovar(lote, joao)
      await aprovar(lote, ana)
      expect(Object.values(await situacao(lote)), mudanca).toEqual([true, true])
      await mudar()
      expect(Object.values(await situacao(lote)), mudanca).toEqual([false, false])
      expect((await rosa.rpc('fechar_lote', { p_lote: lote })).error?.code, mudanca).toBe('PS010')
    }
    const { data } = await rosa
      .from('lote_aprovacao')
      .select('id')
      .eq('lote_id', lote)
      .not('caiu_em', 'is', null)
    expect(data).toHaveLength(8)
  })

  it('R07: horário e pedido repetido não derrubam nada', async () => {
    const { lote } = await comTodos()
    await pedir(lote)
    await aprovar(lote, joao)
    await joao.from('lote_lancamento').update({ horario: '11:00' }).eq('id', lote)
    await pedir(lote)
    expect((await situacao(lote))[await idDe(joao)]).toBe(true)
  })

  it('R07: não se aprova o que a tela não mostrou, nem diferença sem justificativa', async () => {
    const lote = await abrir()
    await registrar(lote, joao)
    await pedir(lote)
    const { versao } = await ler(lote)
    await registrar(lote, ana, 10)
    expect((await aprovar(lote, joao, versao)).error?.code).toBe('PS013')
    // Quem entrou no meio também precisa aprovar; e agora faltam 10 sem explicação.
    expect(await situacao(lote)).toHaveProperty(await idDe(ana), false)
    expect((await aprovar(lote, joao)).error?.code).toBe('PS002')
  })

  it('registro no mesmo instante do fechamento nunca fecha o que ninguém aprovou', async () => {
    for (let i = 0; i < 5; i++) {
      const lote = await abrir()
      await registrar(lote, joao)
      await pedir(lote)
      await aprovar(lote, joao)
      const tentar = () =>
        registrar(lote, joao, 5).then(
          () => true,
          () => false,
        )
      const fecha = () => rosa.rpc('fechar_lote', { p_lote: lote })
      const [a, b] = i % 2 ? [tentar(), fecha()] : [fecha(), tentar()]
      const [entrou, fechou] = i % 2 ? [await a, await b] : [await b, await a]
      expect((fechou as { error: unknown }).error === null).toBe(!entrou)
    }
  })
})

describe('DIZ-004-R05: indicar outra pessoa para conferir', () => {
  const MOTIVO = 'passou mal e foi embora'
  const indicar = async (
    lote: string,
    de: SupabaseClient,
    para: SupabaseClient,
    quem = rosa,
    p_motivo = MOTIVO,
  ) =>
    quem.rpc('indicar_conferente', {
      p_lote: lote,
      p_no_lugar_de: await idDe(de),
      p_indicado: await idDe(para),
      p_motivo,
    })

  async function emConferencia(...quem: SupabaseClient[]) {
    const lote = await abrir()
    for (const pessoa of quem) await registrar(lote, pessoa, 100 / quem.length)
    await pedir(lote)
    return lote
  }

  it('passa a faltar a pessoa indicada, e não mais a outra', async () => {
    const lote = await emConferencia(ana)
    expect((await indicar(lote, ana, joao)).error).toBeNull()
    expect(await situacao(lote)).toEqual({ [await idDe(joao)]: false })
    expect((await aprovar(lote, ana)).error?.code).toBe('42501')
    expect((await aprovar(lote, joao)).error).toBeNull()
    expect((await rosa.rpc('fechar_lote', { p_lote: lote })).data).toBe('fechado')
    expect((await ler(lote)).sem_conferencia).toBe(false)
  })

  it('pode ser quem já trabalhou, o Pároco ou a Administração', async () => {
    const lote = await emConferencia(joao, ana)
    await aprovar(lote, joao)
    // João já conferiu o mesmo lote: vale pelos dois.
    await indicar(lote, ana, joao)
    expect(await situacao(lote)).toEqual({ [await idDe(joao)]: true })

    for (const quem of [c.paroco, c.admin]) {
      const outro = await emConferencia(ana)
      expect((await indicar(outro, ana, quem, quem)).error).toBeNull()
      expect((await aprovar(outro, quem)).error).toBeNull()
      expect((await rosa.rpc('fechar_lote', { p_lote: outro })).data).toBe('fechado')
    }
  })

  it('troca de novo se a pessoa indicada também faltar, e pode voltar à primeira', async () => {
    const lote = await emConferencia(ana)
    await indicar(lote, ana, joao)
    await indicar(lote, joao, c.paroco)
    expect(await situacao(lote)).toEqual({ [await idDe(c.paroco)]: false })
    await indicar(lote, c.paroco, ana)
    expect(await situacao(lote)).toEqual({ [await idDe(ana)]: false })
  })

  it('recusa quem fecha, quem não pode conferir, motivo vazio e quem já aprovou', async () => {
    const lote = await emConferencia(joao, ana)
    expect((await indicar(lote, ana, rosa)).error?.code).toBe('PS012')
    for (const papel of ['secretaria', 'tesouraria', 'conselho_economico'] as const) {
      expect((await indicar(lote, ana, c[papel])).error?.code, papel).toBe('PS014')
    }
    expect((await indicar(lote, ana, joao, rosa, '   ')).error?.code).toBe('23514')
    await aprovar(lote, joao)
    expect((await indicar(lote, joao, ana)).error?.code).toBe('PS015')
    expect((await indicar(lote, c.admin, ana)).error?.code).toBe('PS015')
  })

  it('só quem fecha, o Pároco e a Administração indicam', async () => {
    const lote = await emConferencia(joao, ana)
    for (const quem of [joao, c.secretaria, c.tesouraria, c.conselho_economico]) {
      expect((await indicar(lote, ana, joao, quem)).error?.code).toBe('42501')
    }
    const direto = await rosa.from('lote_indicacao').insert({ lote_id: lote, motivo: MOTIVO })
    expect(direto.error?.code).toBe('42501')
  })
})

describe('DIZ-004-R06: passar o fechamento', () => {
  const passar = async (
    lote: string,
    para: SupabaseClient,
    quem = c.paroco,
    p_motivo = 'perdeu o acesso ao sistema',
  ) => quem.rpc('passar_fechamento', { p_lote: lote, p_indicado: await idDe(para), p_motivo })

  it('quem recebe pede e fecha; quem abriu passa a precisar aprovar', async () => {
    const lote = await abrir()
    await registrar(lote, rosa, 60)
    await registrar(lote, joao, 40)
    expect((await passar(lote, joao)).error).toBeNull()
    expect(await situacao(lote)).toEqual({ [await idDe(rosa)]: false })
    expect((await pedir(lote, rosa)).error?.code).toBe('PS009')
    expect((await pedir(lote, joao)).error).toBeNull()
    expect((await aprovar(lote, joao)).error?.code).toBe('PS012')
    expect((await joao.rpc('fechar_lote', { p_lote: lote })).error?.code).toBe('PS010')

    // João, que agora fecha, também pode indicar alguém no lugar de Rosa.
    const { error } = await joao.rpc('indicar_conferente', {
      p_lote: lote,
      p_no_lugar_de: await idDe(rosa),
      p_indicado: await idDe(ana),
      p_motivo: 'perdeu o acesso ao sistema',
    })
    expect(error).toBeNull()
    expect((await aprovar(lote, ana)).error).toBeNull()
    expect((await joao.rpc('fechar_lote', { p_lote: lote })).data).toBe('fechado')
    expect(await ler(lote)).toMatchObject({
      aberto_por: await idDe(rosa),
      fechado_por: await idDe(joao),
      sem_conferencia: false,
    })
  })

  it('passado à única pessoa que registrou, ela conta de novo e fecha, com a marca', async () => {
    const lote = await abrir()
    await registrar(lote, joao)
    await pedir(lote)
    await registrar(lote, joao, 10)
    await passar(lote, joao)
    expect(await situacao(lote)).toEqual({})
    expect((await fechar(lote, joao, 110)).data).toBe('fechado')
    expect((await ler(lote)).sem_conferencia).toBe(true)
  })

  it('quem ia conferir no lugar de outro e recebe o fechamento deixa de conferir', async () => {
    const lote = await abrir()
    await registrar(lote, ana)
    await pedir(lote)
    await rosa.rpc('indicar_conferente', {
      p_lote: lote,
      p_no_lugar_de: await idDe(ana),
      p_indicado: await idDe(joao),
      p_motivo: 'passou mal e foi embora',
    })
    await aprovar(lote, joao)
    await passar(lote, joao)
    expect(await situacao(lote)).toEqual({ [await idDe(ana)]: false })
    expect((await joao.rpc('fechar_lote', { p_lote: lote })).error?.code).toBe('PS010')
  })

  it('só o Pároco e a Administração passam, só para a Pastoral e com motivo', async () => {
    const lote = await abrir()
    for (const quem of [rosa, joao, c.secretaria, c.tesouraria, c.conselho_economico]) {
      expect((await passar(lote, joao, quem)).error?.code).toBe('42501')
    }
    for (const papel of ['secretaria', 'tesouraria', 'admin'] as const) {
      expect((await passar(lote, c[papel])).error?.code, papel).toBe('PS014')
    }
    expect((await passar(lote, joao, c.admin, ' ')).error?.code).toBe('23514')
    expect((await passar(lote, joao, c.admin)).error).toBeNull()
    expect((await passar(lote, joao, c.admin)).error?.code).toBe('PS014')
    await fechar(lote, joao, 0)
    expect((await passar(lote, ana)).error?.code).toBe('PS003')
  })

  it('o lote da Secretaria com a chave desligada tem saída', async () => {
    await chave(true)
    let lote: string
    try {
      lote = await abrir(c.secretaria, 'secretaria')
      await registrar(lote, c.secretaria)
      await passar(lote, joao)
      await pedir(lote, joao)
      expect((await aprovar(lote, c.secretaria)).error).toBeNull()
      await registrar(lote, joao, 10)
    } finally {
      await chave(false)
    }
    await pedir(lote, joao, { p_dinheiro: 110 })
    expect((await aprovar(lote, c.secretaria)).error?.code).toBe('42501')
    await c.paroco.rpc('indicar_conferente', {
      p_lote: lote,
      p_no_lugar_de: await idDe(c.secretaria),
      p_indicado: await idDe(rosa),
      p_motivo: 'a Secretaria deixou de registrar',
    })
    expect((await aprovar(lote, rosa)).error).toBeNull()
    expect((await joao.rpc('fechar_lote', { p_lote: lote })).data).toBe('fechado')
  })

  it('R09: a Tesouraria lê no histórico quem indicou, quem foi indicado e o motivo', async () => {
    const lote = await abrir()
    await passar(lote, joao)
    const { data } = await c.tesouraria.rpc('historico_do_registro', {
      p_entidade: 'lote_lancamento',
      p_id: lote,
    })
    expect(data).toContainEqual(
      expect.objectContaining({
        quem: 'Padre Antônio Ribeiro',
        entidade: 'lote_indicacao',
        detalhe: 'João Siqueira para fechar: perdeu o acesso ao sistema',
      }),
    )
  })
})
