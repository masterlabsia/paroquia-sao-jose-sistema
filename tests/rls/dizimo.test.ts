import { randomUUID } from 'node:crypto'

import type { SupabaseClient } from '@supabase/supabase-js'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { PapelSistema } from '@/lib/auth/papeis'
import { adminQuery_resumoDizimo } from '@/lib/db/admin/consultas'
import { hojeNaParoquia } from '@/lib/hoje'
import { competenciaDe, somarMeses } from '@/modules/dizimo/dominio/competencia'
import { somarDias } from '@/modules/dizimo/dominio/data'

import { clienteDoPapel } from '../setup/clientes'
import {
  desligarChaveDaSecretaria,
  limparDizimo,
  prepararCartao,
  PREFIXO_TESTE,
} from '../setup/limpeza-dizimo'
import { TODOS_OS_PAPEIS } from '../setup/matriz-rbac'

// SDD 001. Os lotes ficam em 2001, longe de qualquer dado de quem desenvolve, e
// são apagados no fim.

const lotes: string[] = []
const c = {} as Record<PapelSistema, SupabaseClient>
let sequencia = 0

const nome = (sufixo: string) => `${PREFIXO_TESTE} ${sufixo}`

async function inscrever(dados: Record<string, unknown> = {}, quem = c.pastoral_dizimo) {
  const { data, error } = await quem.rpc('inscrever_dizimista', {
    p_dados: { nome: nome('José'), telefone: '21988880000', ...dados },
  })
  if (error) throw error
  return data[0] as { id: string; codigo: number }
}

async function abrirLote(origem = 'missa', quem = c.pastoral_dizimo) {
  const dia = ++sequencia
  const { data, error } = await quem
    .from('lote_lancamento')
    .insert({
      origem,
      data: new Date(Date.UTC(2001, 0, dia)).toISOString().slice(0, 10),
      horario: origem === 'missa' ? '09:00' : null,
    })
    .select()
    .single()
  if (error) throw error
  lotes.push(data.id)
  return data as { id: string; data: string; aberto_por: string }
}

const registrar = (
  lote: string,
  dizimista: string,
  dados: Record<string, unknown> = {},
  quem = c.pastoral_dizimo,
) =>
  quem
    .from('contribuicao')
    .insert({
      lote_id: lote,
      dizimista_id: dizimista,
      competencia: '2001-01-01',
      valor: 100,
      forma: 'dinheiro',
      data_pagamento: '2001-01-07',
      envio_id: randomUUID(),
      ...dados,
    })
    .select()
    .single()

const fechar = (lote: string, dados: Record<string, unknown> = {}, quem = c.pastoral_dizimo) =>
  quem.rpc('fechar_lote', { p_lote: lote, ...dados })

const chave = (quem: SupabaseClient, ligada: boolean) =>
  quem
    .from('paroquia')
    .update({ secretaria_registra_dizimo: ligada })
    .not('id', 'is', null)
    .select('secretaria_registra_dizimo')

beforeAll(async () => {
  for (const papel of TODOS_OS_PAPEIS) c[papel] = await clienteDoPapel(papel)
  await desligarChaveDaSecretaria()
  await limparDizimo([])
})
afterAll(async () => {
  await desligarChaveDaSecretaria()
  await limparDizimo(lotes)
})

describe('M13 a M17: inscrição', () => {
  it('salva só com nome e telefone, e recusa sem um dos dois', async () => {
    const { codigo } = await inscrever()
    expect(codigo).toBeGreaterThan(0)
    await expect(inscrever({ telefone: ' ' })).rejects.toMatchObject({ code: '23502' })
    await expect(inscrever({ nome: '' })).rejects.toBeTruthy()
  })

  it('duas mesas ao mesmo tempo nunca geram o mesmo código', async () => {
    const feitos = await Promise.all(
      Array.from({ length: 12 }, (_, i) => inscrever({}, i % 2 ? c.pastoral_dizimo : c.secretaria)),
    )
    expect(new Set(feitos.map((d) => d.codigo)).size).toBe(12)
  })

  it('só Pastoral, Secretaria e Administração inscrevem, editam e mudam a situação', async () => {
    const escrevem = ['pastoral_dizimo', 'secretaria', 'admin']
    const { id } = await inscrever()
    for (const papel of TODOS_OS_PAPEIS) {
      const esperado = escrevem.includes(papel) ? undefined : '42501'
      const feitos = [
        await c[papel].rpc('inscrever_dizimista', {
          p_dados: { nome: nome('José'), telefone: '21988880000' },
        }),
        await c[papel].rpc('atualizar_dizimista', { p_id: id, p_dados: { pastorais: papel } }),
        await c[papel].rpc('mudar_situacao_dizimista', { p_id: id, p_ativo: true }),
      ]
      for (const { error } of feitos) expect(error?.code, papel).toBe(esperado)
    }
  })

  it('ninguém escreve direto nas tabelas nem escolhe o código', async () => {
    const { id } = await inscrever()
    const direto = (dados: object) => c.pastoral_dizimo.from('dizimista').update(dados).eq('id', id)
    expect((await direto({ mirim: true })).error?.code).toBe('42501')
    // Coluna `generated always`: recusada antes mesmo do privilégio.
    expect((await direto({ codigo: 1 })).error?.code).toBe('428C9')
    const interna = await c.pastoral_dizimo.rpc('gravar_dizimista', { p_id: id, p_dados: {} })
    expect(interna.error).not.toBeNull()
  })

  it('grava só o que veio, limpa vazio e recusa campo desconhecido', async () => {
    const { id } = await inscrever({ email: 'a@b.co', endereco: { bairro: 'Taquara', cep: '' } })
    const gravar = (p_dados: object) =>
      c.pastoral_dizimo.rpc('atualizar_dizimista', { p_id: id, p_dados })
    const ler = async () =>
      (await c.pastoral_dizimo.from('dizimista').select('*, pessoa(*)').eq('id', id).single()).data

    expect((await gravar({ nascimento_dia: 29, nascimento_mes: 2 })).error).toBeNull()
    let atual = await ler()
    expect(atual.pessoa).toMatchObject({
      email: 'a@b.co',
      endereco: { bairro: 'Taquara' },
      nascimento_dia: 29,
      nascimento_ano: null,
    })

    expect((await gravar({ email: '' })).error).toBeNull()
    atual = await ler()
    expect(atual.pessoa.email).toBeNull()

    expect((await gravar({ cpf: '1' })).error?.code).toBe('22023')
    expect((await gravar({ endereco: { cpf: '1' } })).error?.code).toBe('23514')
    expect((await gravar({ telefone: null })).error?.code).toBe('23502')
    expect((await gravar({ nascimento_dia: 31, nascimento_mes: 2 })).error).not.toBeNull()
    expect((await gravar({ nascimento_mes: null })).error).not.toBeNull()
  })

  it('mirim guarda o responsável, e deixar de ser mirim apaga', async () => {
    const { id } = await inscrever({ mirim: true, responsavel_nome: 'Ana' })
    const ler = async () =>
      (await c.secretaria.from('dizimista').select().eq('id', id).single()).data
    expect(await ler()).toMatchObject({ mirim: true, responsavel_nome: 'Ana' })
    await c.secretaria.rpc('atualizar_dizimista', { p_id: id, p_dados: { mirim: false } })
    expect(await ler()).toMatchObject({ mirim: false, responsavel_nome: null })
  })

  it('M16: o aviso de privacidade é carimbado pelo banco', async () => {
    const { id } = await inscrever({ aviso_versao: '1' })
    const { data } = await c.pastoral_dizimo
      .from('dizimista')
      .select('pessoa(aviso_em, aviso_por)')
      .eq('id', id)
      .single()
    const { data: eu } = await c.pastoral_dizimo.auth.getUser()
    expect(data!.pessoa).toMatchObject({ aviso_por: eu.user!.id })
  })

  it('M09: busca sem acento', async () => {
    await inscrever({ nome: nome('Conceição') })
    const { data } = await c.pastoral_dizimo
      .from('pessoa')
      .select('nome')
      .like('nome_busca', '%automatizado conceicao%')
    expect(data).toHaveLength(1)
  })
})

describe('quem vê o quê, com dado na tabela', () => {
  let lote: string
  let dizimista: string

  beforeAll(async () => {
    dizimista = (await inscrever({ nome: nome('Visível') })).id
    lote = (await abrirLote()).id
    expect((await registrar(lote, dizimista)).error).toBeNull()
  })

  const contar = async (papel: PapelSistema, tabela: string, coluna: string, valor: string) =>
    ((await c[papel].from(tabela).select('id').eq(coluna, valor)).data ?? []).length

  for (const papel of TODOS_OS_PAPEIS) {
    const veCadastro = ['paroco', 'admin', 'secretaria', 'pastoral_dizimo'].includes(papel)
    const veValores = ['paroco', 'admin', 'tesouraria', 'pastoral_dizimo'].includes(papel)

    it(`${papel}: cadastro ${veCadastro ? 'sim' : 'não'}, valores ${veValores ? 'sim' : 'não'}`, async () => {
      expect(await contar(papel, 'dizimista', 'id', dizimista)).toBe(veCadastro ? 1 : 0)
      const { data } = await c[papel].from('pessoa').select('id').eq('nome', nome('Visível'))
      expect(data ?? []).toHaveLength(veCadastro ? 1 : 0)
      expect(await contar(papel, 'lote_lancamento', 'id', lote)).toBe(veValores ? 1 : 0)
      expect(await contar(papel, 'contribuicao', 'lote_id', lote)).toBe(veValores ? 1 : 0)
    })
  }

  it('Tesouraria lê só código e nome', async () => {
    const { data } = await c.tesouraria.rpc('dizimistas_basico')
    const linha = data.find((d: { id: string }) => d.id === dizimista)
    expect(Object.keys(linha).sort()).toEqual(['codigo', 'id', 'nome'])
    expect((await c.secretaria.rpc('dizimistas_basico')).data).toEqual([])
    expect((await c.conselho_economico.rpc('dizimistas_basico')).data).toEqual([])
  })

  it('só a Pastoral abre lote e registra', async () => {
    for (const papel of TODOS_OS_PAPEIS.filter((p) => p !== 'pastoral_dizimo')) {
      await expect(abrirLote('missa', c[papel]), papel).rejects.toMatchObject({ code: '42501' })
      expect((await registrar(lote, dizimista, {}, c[papel])).error, papel).not.toBeNull()
    }
  })

  describe('#51: a auditoria do Conselho', () => {
    type Linha = { id: number; entidade: string; entidade_id: string; acao: string } & {
      ator_id: string
      campos: string[]
      payload_diff: Record<string, unknown> | null
    }
    const FECHADAS = [
      ...['pessoa', 'dizimista', 'contribuicao', 'lote_lancamento', 'recibo', 'correcao_pedida'],
      ...['lote_aprovacao', 'lote_indicacao', 'cartao_aniversario'],
    ]
    const ultimas = async (quem = c.conselho_economico, dados = {}) => {
      const { data, error } = await quem.rpc('auditoria_do_conselho', { p_limite: 1000, ...dados })
      expect(error).toBeNull()
      return data as Linha[]
    }

    it('direto na tabela, nada do Dízimo, nem o antigo; o resto continua', async () => {
      const ler = (quem: SupabaseClient, entidades: string[]) =>
        quem.from('audit_log').select('id').in('entidade', entidades).limit(1)
      expect((await ler(c.conselho_economico, FECHADAS)).data).toEqual([])
      expect((await ler(c.conselho_economico, ['usuario_papel'])).data).toHaveLength(1)
      expect((await ler(c.paroco, FECHADAS)).data).toHaveLength(1)
      expect((await ler(c.admin, FECHADAS)).data).toHaveLength(1)
    })

    it('pela função: ação, autor e campos, sem valor nenhum', async () => {
      const { data: feita } = await registrar(lote, dizimista, { valor: 73.19 })
      await c.pastoral_dizimo
        .from('contribuicao')
        .update({ motivo_estorno: 'valor digitado errado' })
        .eq('id', feita.id)
      const linhas = await ultimas()
      const dela = linhas.filter((l) => l.entidade_id === feita.id)
      expect(dela.map((l) => [l.acao, l.ator_id])).toEqual([
        ['update', feita.lancado_por],
        ['insert', feita.lancado_por],
      ])
      expect(dela[0]!.campos).toContain('estornado_em')
      expect(dela[1]!.campos).toContain('valor')

      const fechadas = linhas.filter((l) => FECHADAS.includes(l.entidade))
      expect(fechadas.length).toBeGreaterThan(0)
      for (const linha of fechadas) expect(linha.payload_diff).toBeNull()
      expect(JSON.stringify(dela)).not.toContain('73.19')
      expect(JSON.stringify(dela)).not.toContain(lote)
      expect(JSON.stringify(dela)).not.toContain(dizimista)

      // O registro continua inteiro para quem apura.
      const { data: doParoco } = await c.paroco
        .from('audit_log')
        .select('payload_diff')
        .eq('entidade_id', feita.id)
        .eq('acao', 'insert')
        .single()
      expect(doParoco!.payload_diff).toMatchObject({
        valor: { depois: 73.19 },
        lote_id: { depois: lote },
      })
    })

    it('anda por página, e só o Conselho usa', async () => {
      const [primeira, segunda] = await ultimas(c.conselho_economico, { p_limite: 2 })
      const depois = await ultimas(c.conselho_economico, { p_antes: primeira!.id, p_limite: 1 })
      expect(depois[0]!.id).toBe(segunda!.id)
      for (const papel of TODOS_OS_PAPEIS.filter((p) => p !== 'conselho_economico')) {
        expect(await ultimas(c[papel], { p_limite: 1 }), papel).toEqual([])
      }
    })
  })

  it('DIZ-002-R06: o Conselho soma pela data do lote, como o Pároco', async () => {
    // 2003: só este teste usa, então o mês inteiro é dele.
    const loteEm = async (data: string) => {
      const { data: criado, error } = await c.pastoral_dizimo
        .from('lote_lancamento')
        .insert({ origem: 'missa', data, horario: '09:00' })
        .select('id')
        .single()
      if (error) throw error
      lotes.push(criado.id)
      return criado.id as string
    }
    const pessoas: string[] = []
    for (let i = 0; i < 5; i++) pessoas.push((await inscrever()).id)
    const contribuir = async (doLote: string, quem: number, valor: number) => {
      const { data, error } = await registrar(doLote, pessoas[quem]!, {
        valor,
        competencia: '2002-12-01',
        data_pagamento: '2003-01-05',
      })
      if (error) throw error
      return data.id as string
    }

    const janeiro = await loteEm('2003-01-05')
    await contribuir(janeiro, 0, 10)
    await contribuir(janeiro, 1, 20)
    await contribuir(janeiro, 2, 30.5)
    const { error } = await c.pastoral_dizimo
      .from('contribuicao')
      .update({ motivo_estorno: 'registrada por engano' })
      .eq('id', await contribuir(janeiro, 3, 400))
    expect(error).toBeNull()
    const fevereiro = await loteEm('2003-02-28')
    for (const quem of [0, 1, 2, 3, 4, 4]) await contribuir(fevereiro, quem, 10)
    await loteEm('2003-03-01')

    const { data: eu } = await c.conselho_economico.auth.getUser()
    const linhas = await adminQuery_resumoDizimo(eu.user!.id, 2003)
    // Abaixo de 5, o número não sai do banco. Abril, sem lote, nem aparece.
    expect(linhas).toEqual([
      { mes: '2003-01-01', total: '60.50', contribuintes: null },
      { mes: '2003-02-01', total: '60.00', contribuintes: 5 },
      { mes: '2003-03-01', total: '0', contribuintes: null },
    ])
    // A competência é dezembro de 2002, e lá não conta.
    const anterior = await adminQuery_resumoDizimo(eu.user!.id, 2002)
    expect(anterior.map((l) => l.mes)).not.toContain('2002-12-01')

    const { data: doParoco } = await c.paroco.rpc('resumo_dos_lotes', {
      p_inicio: '2003-01-01',
      p_fim: '2003-01-31',
    })
    expect(doParoco.map((l: { total: number }) => l.total)).toEqual([60.5])

    const { data: registro } = await c.paroco
      .from('audit_log')
      .select('ator_id, acao, payload_diff')
      .eq('ator_origem', 'app:resumo-dizimo')
      .order('id', { ascending: false })
      .limit(1)
    expect(registro).toEqual([
      { ator_id: eu.user!.id, acao: 'select_sensivel', payload_diff: { ano: 2002 } },
    ])
  })
})

describe('o lote e as contribuições', () => {
  let dizimista: string
  beforeAll(async () => {
    dizimista = (await inscrever()).id
  })

  it('M11: a autoria vem da sessão, e não se escolhe', async () => {
    const lote = await abrirLote()
    const { data: eu } = await c.pastoral_dizimo.auth.getUser()
    const feito = await registrar(lote.id, dizimista)
    expect(feito.data.lancado_por).toBe(eu.user!.id)
    const { data: outro } = await c.admin.auth.getUser()
    const forjado = await registrar(lote.id, dizimista, { lancado_por: outro.user!.id })
    expect(forjado.error?.code).toBe('42501')
  })

  it('uma missa, um lote', async () => {
    const lote = await abrirLote()
    const repetido = await c.pastoral_dizimo
      .from('lote_lancamento')
      .insert({ origem: 'missa', data: lote.data, horario: '09:00' })
    expect(repetido.error?.code).toBe('23505')
  })

  it('N04: o mesmo envio não grava duas vezes, mas aceita vários meses', async () => {
    const lote = await abrirLote()
    const envio_id = randomUUID()
    const [a, b] = await Promise.all([
      registrar(lote.id, dizimista, { envio_id }),
      registrar(lote.id, dizimista, { envio_id }),
    ])
    expect([a.error?.code, b.error?.code].filter(Boolean)).toEqual(['23505'])
    const outroMes = await registrar(lote.id, dizimista, { envio_id, competencia: '2001-02-01' })
    expect(outroMes.error).toBeNull()
  })

  it('recusa valor zero, competência fora do dia 1 e data futura', async () => {
    const lote = await abrirLote()
    for (const errado of [
      { valor: 0 },
      { competencia: '2001-01-02' },
      { data_pagamento: '2099-01-01' },
    ]) {
      expect((await registrar(lote.id, dizimista, errado)).error?.code).toBe('23514')
    }
  })

  it('contribuição não se altera nem se apaga; estorna uma vez', async () => {
    const lote = await abrirLote()
    const { data: feita } = await registrar(lote.id, dizimista)
    const alvo = () => c.pastoral_dizimo.from('contribuicao')
    expect((await alvo().update({ valor: 1 }).eq('id', feita.id)).error?.code).toBe('42501')
    expect((await alvo().delete().eq('id', feita.id)).error?.code).toBe('42501')
    expect((await alvo().update({ motivo_estorno: 'curto' }).eq('id', feita.id)).error?.code).toBe(
      '23514',
    )
    const estornar = () =>
      alvo().update({ motivo_estorno: 'valor digitado errado' }).eq('id', feita.id)
    expect((await estornar()).error).toBeNull()
    expect((await estornar()).error?.code).toBe('PS004')
  })

  it('M24: bateu fecha; não bateu pede justificativa; fechado não muda', async () => {
    const certo = await abrirLote()
    await registrar(certo.id, dizimista)
    await registrar(certo.id, dizimista, { forma: 'debito', valor: 50 })
    expect((await fechar(certo.id)).error?.code).toBe('23514')
    expect((await fechar(certo.id, { p_dinheiro: 100 })).data).toBe('fechado')
    expect((await registrar(certo.id, dizimista)).error?.code).toBe('PS003')
    expect((await fechar(certo.id, { p_dinheiro: 1 })).error?.code).toBe('PS003')

    const errado = await abrirLote()
    await registrar(errado.id, dizimista)
    expect((await fechar(errado.id, { p_dinheiro: 90 })).error?.code).toBe('PS002')
    const justificado = { p_dinheiro: 90, p_justificativa: 'faltou uma nota de dez' }
    expect((await fechar(errado.id, justificado)).data).toBe('divergente')
  })

  it('quem chama não decide que um lote com diferença está "fechado"', async () => {
    const lote = await abrirLote()
    await registrar(lote.id, dizimista)
    const forcado = await c.pastoral_dizimo
      .from('lote_lancamento')
      .update({ status: 'fechado', contado_dinheiro: 5 })
      .eq('id', lote.id)
    expect(forcado.error?.code).toBe('PS002')
  })

  it('N01: ninguém registra no meio do fechamento', async () => {
    const lote = await abrirLote()
    const resultados = await Promise.all([
      ...Array.from({ length: 10 }, () => registrar(lote.id, dizimista, { valor: 10 })),
      fechar(lote.id, { p_dinheiro: 0, p_justificativa: 'fechamento concorrente' }),
      ...Array.from({ length: 10 }, () => registrar(lote.id, dizimista, { valor: 10 })),
    ])
    const { data: final } = await c.pastoral_dizimo
      .from('lote_lancamento')
      .select('fechado_em, status')
      .eq('id', lote.id)
      .single()
    const { data: linhas } = await c.pastoral_dizimo
      .from('contribuicao')
      .select('id')
      .eq('lote_id', lote.id)
    // O que foi aceito está lá; o recusado foi por lote fechado; e a situação
    // corresponde às linhas, não a um retrato velho delas.
    const recusas = resultados.filter((r) => r.error).map((r) => r.error!.code)
    expect(new Set(recusas).size === 0 || recusas.every((x) => x === 'PS003')).toBe(true)
    expect(linhas).toHaveLength(20 - recusas.length)
    expect(final!.status).toBe(linhas!.length === 0 ? 'fechado' : 'divergente')
  })

  it('N01: o fechamento espera o registro em andamento e o inclui na soma', async () => {
    const lote = await abrirLote()
    const { data: eu } = await c.pastoral_dizimo.auth.getUser()
    const claims = JSON.stringify({ sub: eu.user!.id, role: 'authenticated' })
    const conexao = () => postgres(process.env.DATABASE_URL_INTROSPECCAO!, { max: 1 })
    const [mesa1, mesa2] = [conexao(), conexao()]
    const entrar = async (tx: postgres.TransactionSql) => {
      await tx`select set_config('request.jwt.claims', ${claims}, true)`
      await tx`set local role authenticated`
    }
    try {
      let fechamento: Promise<string> | undefined
      let terminou = false
      await mesa1.begin(async (tx) => {
        await entrar(tx)
        await tx`insert into public.contribuicao
          (lote_id, dizimista_id, competencia, valor, forma, data_pagamento, envio_id)
          values (${lote.id}, ${dizimista}, '2001-01-01', 10, 'dinheiro', '2001-01-07', gen_random_uuid())`

        // A mesa 2 fecha antes de a mesa 1 confirmar. Se não esperasse, somaria
        // zero contra 10 contados e recusaria com PS002.
        fechamento = mesa2.begin(async (tx2) => {
          await entrar(tx2)
          const [linha] = await tx2`select public.fechar_lote(${lote.id}, 10) as situacao`
          terminou = true
          return linha!.situacao as string
        })
        await new Promise((r) => setTimeout(r, 400))
        expect(terminou).toBe(false)
      })
      expect(await fechamento).toBe('fechado')
    } finally {
      await Promise.all([mesa1.end(), mesa2.end()])
    }
  })

  it('correção estorna e registra junto', async () => {
    const lote = await abrirLote()
    const { data: feita } = await registrar(lote.id, dizimista)
    const corrigir = (p_valor: number) =>
      c.pastoral_dizimo.rpc('corrigir_contribuicao', {
        p_contribuicao: feita.id,
        p_motivo: 'era para outra pessoa',
        p_envio: randomUUID(),
        p_dizimista: dizimista,
        p_competencia: '2001-01-01',
        p_valor,
        p_forma: 'dinheiro',
      })
    // O novo registro falha: o estorno não pode ficar sozinho.
    expect((await corrigir(0)).error?.code).toBe('23514')
    const antes = await c.pastoral_dizimo
      .from('contribuicao')
      .select('estornado_em')
      .eq('id', feita.id)
      .single()
    expect(antes.data!.estornado_em).toBeNull()

    const { data: nova, error } = await corrigir(100)
    expect(error).toBeNull()
    const { data } = await c.pastoral_dizimo.from('contribuicao').select().eq('id', nova).single()
    expect(data.substitui_id).toBe(feita.id)
  })

  it('M32: lote de PIX direto só recebe PIX e fecha sem contar dinheiro', async () => {
    const lote = await abrirLote('pix_direto')
    expect((await registrar(lote.id, dizimista)).error?.code).toBe('23514')
    expect((await registrar(lote.id, dizimista, { forma: 'pix' })).error).toBeNull()
    expect((await fechar(lote.id)).data).toBe('fechado')
  })
})

describe('0009: resumo dos lotes', () => {
  it('soma sem os estornados, e só para quem lê contribuição', async () => {
    const { id } = await inscrever()
    const lote = await abrirLote()
    await registrar(lote.id, id, { valor: 0.1 })
    await registrar(lote.id, id, { valor: 0.2 })
    const { data: errada } = await registrar(lote.id, id, { valor: 999 })
    await c.pastoral_dizimo
      .from('contribuicao')
      .update({ motivo_estorno: 'valor digitado errado' })
      .eq('id', errada.id)

    const pedir = async (papel: PapelSistema, periodo = {}) => {
      const { data, error } = await c[papel].rpc('resumo_dos_lotes', periodo)
      expect(error, papel).toBeNull()
      return (data as { id: string }[]).filter((l) => l.id === lote.id)
    }
    const mes = { p_inicio: '2001-01-01', p_fim: '2001-12-31' }
    const leem = ['paroco', 'admin', 'tesouraria', 'pastoral_dizimo']
    for (const papel of TODOS_OS_PAPEIS) {
      const esperado = leem.includes(papel) ? [{ contribuicoes: 2, total: 0.3 }] : []
      expect(await pedir(papel, mes), papel).toMatchObject(esperado)
      expect(await pedir(papel), papel).toHaveLength(esperado.length)
    }

    await fechar(lote.id, { p_dinheiro: 0.3 })
    expect(await pedir('pastoral_dizimo')).toEqual([])
    expect(await pedir('pastoral_dizimo', mes)).toHaveLength(1)
  })

  it('DIZ-002-R01: soma por forma, pela data do lote e não pela competência', async () => {
    const { id } = await inscrever()
    const lote = await abrirLote()
    await registrar(lote.id, id, { valor: 0.1 })
    await registrar(lote.id, id, { valor: 0.2, competencia: '2000-12-01' })
    await registrar(lote.id, id, { valor: 30, forma: 'debito' })
    await registrar(lote.id, id, { valor: 50, forma: 'pix' })
    const { data: errada } = await registrar(lote.id, id, { valor: 7, forma: 'pix' })
    await c.pastoral_dizimo
      .from('contribuicao')
      .update({ motivo_estorno: 'valor digitado errado' })
      .eq('id', errada.id)

    const pedir = async (p_inicio: string, p_fim: string) => {
      const { data, error } = await c.tesouraria.rpc('resumo_dos_lotes', { p_inicio, p_fim })
      expect(error).toBeNull()
      return (data as { id: string }[]).filter((l) => l.id === lote.id)
    }
    expect(await pedir('2001-01-01', '2001-12-31')).toMatchObject([
      {
        ...{ contribuicoes: 4, total: 80.3, dinheiro: 0.3, debito: 30, credito: 0, pix: 50 },
        ...{ quantas_dinheiro: 2, quantas_debito: 1, quantas_credito: 0, quantas_pix: 1 },
      },
    ])
    expect(await pedir('2000-12-01', '2000-12-31')).toEqual([])
  })
})

describe('M30: a chave da Secretaria', () => {
  let dizimista: string
  beforeAll(async () => {
    dizimista = (await inscrever()).id
  })

  it('só o pároco vira; administração e Secretaria não', async () => {
    expect((await chave(c.admin, true)).error?.code).toBe('42501')
    expect((await chave(c.secretaria, true)).data ?? []).toEqual([])
    expect((await chave(c.paroco, true)).data).toEqual([{ secretaria_registra_dizimo: true }])
    expect((await chave(c.paroco, false)).error).toBeNull()
  })

  it('desligada: o banco recusa. Ligada: registra e vê só os próprios lotes', async () => {
    await expect(abrirLote('secretaria', c.secretaria)).rejects.toMatchObject({ code: '42501' })

    await chave(c.paroco, true)
    const daPastoral = await abrirLote()
    await registrar(daPastoral.id, dizimista)
    const dela = await abrirLote('secretaria', c.secretaria)
    expect((await registrar(dela.id, dizimista, {}, c.secretaria)).error).toBeNull()
    expect((await registrar(daPastoral.id, dizimista, {}, c.secretaria)).error).not.toBeNull()
    await expect(abrirLote('missa', c.secretaria)).rejects.toMatchObject({ code: '42501' })

    const vistos = await c.secretaria.from('lote_lancamento').select('id')
    expect(vistos.data).toEqual([{ id: dela.id }])
    const contribuicoes = await c.secretaria.from('contribuicao').select('lote_id')
    expect(contribuicoes.data).toEqual([{ lote_id: dela.id }])
    expect((await fechar(dela.id, { p_dinheiro: 100 }, c.secretaria)).data).toBe('fechado')

    await chave(c.paroco, false)
    expect((await c.secretaria.from('contribuicao').select('id')).data).toEqual([])
  })

  it('fase inicial: a Pastoral registra o que a Secretaria recebeu', async () => {
    const lote = await abrirLote('secretaria')
    const { error } = await c.pastoral_dizimo
      .from('lote_lancamento')
      .update({ recebido_por: 'Marta' })
      .eq('id', lote.id)
    expect(error).toBeNull()
    expect((await registrar(lote.id, dizimista)).error).toBeNull()
  })
})

describe('recibos', () => {
  const emitir = (dados: Record<string, unknown>, quem = c.pastoral_dizimo) =>
    quem.rpc('emitir_recibo', dados)
  const ler = async (id: string, quem = c.pastoral_dizimo) =>
    (await quem.from('recibo').select().eq('id', id).single()).data

  it('R1: soma os meses, guarda como foi impresso e tira 2ª via igual', async () => {
    const { id, codigo } = await inscrever({ nome: nome('Recibo') })
    const lote = await abrirLote()
    const p_envio = randomUUID()
    await registrar(lote.id, id, { envio_id: p_envio })
    await registrar(lote.id, id, { envio_id: p_envio, competencia: '2001-02-01', valor: 50 })

    const { data: original } = await emitir({ p_modelo: 'devolucao', p_envio, p_cupom: true })
    const recibo = await ler(original)
    expect(recibo.conteudo).toMatchObject({ codigo, nome: nome('Recibo'), total: 150, cupom: true })
    expect(recibo.conteudo.meses).toHaveLength(2)

    const outroOriginal = await emitir({ p_modelo: 'devolucao', p_envio })
    expect(outroOriginal.error?.code).toBe('23505')

    await c.pastoral_dizimo.rpc('atualizar_dizimista', {
      p_id: id,
      p_dados: { nome: nome('Outro Nome') },
    })
    const { data: via } = await c.pastoral_dizimo.rpc('reimprimir_recibo', { p_recibo: original })
    const segunda = await ler(via)
    expect(segunda.conteudo).toEqual(recibo.conteudo)
    expect(segunda.via_de).toBe(original)
    expect(segunda.numero).toBeGreaterThan(recibo.numero)
  })

  it('M29: entrega só depois de fechar, com o dinheiro contado', async () => {
    const { id } = await inscrever()
    const lote = await abrirLote()
    await registrar(lote.id, id)
    const pedido = { p_modelo: 'entrega_especie', p_lote: lote.id }
    expect((await emitir(pedido)).error?.code).toBe('23514')
    await fechar(lote.id, { p_dinheiro: 90, p_justificativa: 'faltou uma nota de dez' })
    const { data } = await emitir(pedido)
    expect((await ler(data)).conteudo.dinheiro).toBe(90)
  })

  it('M28: extrato não traz nome de dizimista', async () => {
    const { id } = await inscrever({ nome: nome('Sigilo') })
    const lote = await abrirLote()
    await registrar(lote.id, id)
    const { data: doLote } = await emitir({ p_modelo: 'extrato_lote', p_lote: lote.id })
    const { data: doMes } = await emitir(
      { p_modelo: 'extrato_periodo', p_inicio: '2001-01-01', p_fim: '2001-12-31' },
      c.paroco,
    )
    expect((await ler(doLote)).conteudo).toMatchObject({ dinheiro: 100, total: 100 })
    const mes = await ler(doMes, c.paroco)
    expect(mes.conteudo.lotes).toBeGreaterThan(0)
    expect(JSON.stringify(mes)).not.toContain(PREFIXO_TESTE)
  })

  it('DIZ-002-R04: o extrato do período fica como saiu, e cada um tem número próprio', async () => {
    const { id } = await inscrever()
    const lote = await abrirLote()
    await registrar(lote.id, id, { valor: 30 })
    const { data: engano } = await registrar(lote.id, id, { valor: 20, forma: 'pix' })
    const pedido = { p_modelo: 'extrato_periodo', p_inicio: lote.data, p_fim: lote.data }

    const { data: primeiro, error } = await emitir(pedido, c.tesouraria)
    expect(error).toBeNull()
    await c.pastoral_dizimo
      .from('contribuicao')
      .update({ motivo_estorno: 'valor digitado errado' })
      .eq('id', engano.id)
    const { data: segundo } = await emitir(pedido, c.tesouraria)

    const antes = await ler(primeiro, c.tesouraria)
    const depois = await ler(segundo, c.tesouraria)
    expect(antes.conteudo).toMatchObject({ total: 50, pix: 20, lotes: 1, lotes_abertos: 1 })
    expect(antes.conteudo.quantas).toEqual({ dinheiro: 1, debito: 0, credito: 0, pix: 1 })
    expect(depois.conteudo).toMatchObject({ total: 30, pix: 0, contribuicoes: 1 })
    expect(depois.conteudo.quantas).toEqual({ dinheiro: 1, debito: 0, credito: 0, pix: 0 })
    expect(depois.numero).toBeGreaterThan(antes.numero)

    const emitem = ['pastoral_dizimo', 'tesouraria', 'paroco', 'admin']
    for (const papel of TODOS_OS_PAPEIS) {
      const esperado = emitem.includes(papel) ? undefined : '42501'
      expect((await emitir(pedido, c[papel])).error?.code, papel).toBe(esperado)
      const { data: lido } = await c[papel].from('recibo').select('numero').eq('id', primeiro)
      expect(lido, papel).toHaveLength(emitem.includes(papel) ? 1 : 0)
    }
  })

  it('quem não pode ver a origem não emite, e ninguém forja um recibo', async () => {
    const { id } = await inscrever()
    const lote = await abrirLote()
    const p_envio = randomUUID()
    await registrar(lote.id, id, { envio_id: p_envio })
    for (const quem of [c.paroco, c.tesouraria, c.secretaria, c.conselho_economico]) {
      const { error } = await emitir({ p_modelo: 'devolucao', p_envio }, quem)
      expect(error?.code).toBe('42501')
    }
    const forjado = await c.pastoral_dizimo
      .from('recibo')
      .insert({ modelo: 'extrato_lote', lote_id: lote.id, conteudo: { total: 1 } })
    expect(forjado.error?.code).toBe('42501')
  })
})

describe('N03: histórico na tela', () => {
  it('diz quem e o que mudou, sem o valor; a Secretaria não vê contribuição', async () => {
    const { id } = await inscrever()
    await c.pastoral_dizimo.rpc('atualizar_dizimista', {
      p_id: id,
      p_dados: { telefone: '21977776666' },
    })
    const lote = await abrirLote()
    await registrar(lote.id, id)
    const pedir = async (quem: SupabaseClient, p_entidade = 'dizimista', p_id = id) =>
      (await quem.rpc('historico_do_registro', { p_entidade, p_id })).data as {
        quem: string
        entidade: string
        campos: string[]
      }[]

    const pastoral = await pedir(c.pastoral_dizimo)
    expect(pastoral.some((l) => l.campos.includes('telefone'))).toBe(true)
    expect(pastoral.some((l) => l.entidade === 'contribuicao')).toBe(true)
    expect(pastoral.every((l) => l.quem !== 'Sem nome')).toBe(true)
    expect(JSON.stringify(pastoral)).not.toContain('21977776666')

    const secretaria = await pedir(c.secretaria)
    expect(secretaria.length).toBeGreaterThan(0)
    expect(secretaria.some((l) => l.entidade === 'contribuicao')).toBe(false)
    expect(await pedir(c.secretaria, 'lote_lancamento', lote.id)).toEqual([])
    expect(await pedir(c.conselho_economico)).toEqual([])
    expect((await pedir(c.tesouraria, 'lote_lancamento', lote.id)).length).toBeGreaterThan(0)
  })
})

describe('DIZ-001-R07, R09 e R11: assinar, entregar e desfazer', () => {
  const hoje = hojeNaParoquia()
  const ano = Number(hoje.slice(0, 4))
  const doMes = (meses: number) => somarMeses(competenciaDe(hoje), meses)
  const nascido = (data = hoje) =>
    inscrever({
      nascimento_dia: Number(data.slice(8)),
      nascimento_mes: Number(data.slice(5, 7)),
    }).then((d) => d.id)
  const assinar = (ids: string[], p_ano = ano, quem = c.pastoral_dizimo) =>
    quem.rpc('assinar_cartoes', { p_dizimistas: ids, p_ano })
  const entregar = (id: string, quem = c.pastoral_dizimo) =>
    quem.rpc('entregar_cartao', { p_dizimista: id, p_ano: ano })
  const desfazer = (id: string, p_situacao: string, quem = c.pastoral_dizimo) =>
    quem.rpc('desfazer_cartao', { p_dizimista: id, p_ano: ano, p_situacao })
  const ler = async (id: string) =>
    (await c.pastoral_dizimo.from('cartao_aniversario').select().eq('dizimista_id', id)).data!

  it('marca 18 de uma vez, com o autor e a hora do banco', async () => {
    const ids = await Promise.all(Array.from({ length: 18 }, () => nascido()))
    const { data: eu } = await c.pastoral_dizimo.auth.getUser()
    expect((await assinar(ids)).data).toBe(18)
    const { data } = await c.pastoral_dizimo
      .from('cartao_aniversario')
      .select()
      .in('dizimista_id', ids)
    expect(data).toHaveLength(18)
    for (const cartao of data!) {
      expect(cartao).toMatchObject({ ano, assinado_por: eu.user!.id, entregue_em: null })
      expect(Math.abs(Date.now() - Date.parse(cartao.assinado_em))).toBeLessThan(60_000)
    }
  })

  it('só do mês anterior ao do aniversário até o fim do mês seguinte', async () => {
    for (const [meses, codigo] of [
      [-2, 'PS005'],
      [-1, undefined],
      [0, undefined],
      [1, undefined],
      [2, 'PS005'],
    ] as const) {
      const alvo = doMes(meses)
      const id = await nascido(alvo)
      const { error } = await assinar([id], Number(alvo.slice(0, 4)))
      expect(error?.code, alvo).toBe(codigo)
    }
    // O ano faz parte do prazo.
    expect((await assinar([await nascido()], ano + 1)).error?.code).toBe('PS005')
  })

  it('duas pessoas com a mesma lista: nada duplica, sem erro, vale a primeira', async () => {
    const ids = await Promise.all([nascido(), nascido(), nascido()])
    const [a, b] = await Promise.all([assinar(ids), assinar([...ids].reverse())])
    expect([a.error, b.error]).toEqual([null, null])
    expect(a.data + b.data).toBe(3)
    const antes = await ler(ids[0]!)
    expect(antes).toHaveLength(1)
    expect((await assinar(ids)).data).toBe(0)
    expect(await ler(ids[0]!)).toEqual(antes)
  })

  it('quem chega depois não toma a autoria de outra pessoa', async () => {
    const id = await nascido()
    const { data: outra } = await c.paroco.auth.getUser()
    await prepararCartao(id, ano, outra.user!.id)
    expect((await assinar([id])).data).toBe(0)
    expect(await ler(id)).toMatchObject([{ assinado_por: outra.user!.id }])
  })

  it('inativo, sem nascimento e fora do prazo ficam de fora, sem travar os outros', async () => {
    const [bom, inativo] = await Promise.all([nascido(), nascido()])
    const semData = (await inscrever()).id
    await c.pastoral_dizimo.rpc('mudar_situacao_dizimista', {
      p_id: inativo,
      p_ativo: false,
      p_motivo: 'Teste',
    })
    // O mês foi corrigido depois que a lista abriu.
    const longe = await nascido(doMes(5))
    expect((await assinar([bom, inativo, semData, longe])).data).toBe(1)
    expect(await ler(inativo)).toEqual([])
    expect(await ler(longe)).toEqual([])
  })

  it('entrega só o assinado, uma vez, e diz quem já entregou', async () => {
    const id = await nascido()
    expect((await entregar(id)).error?.code).toBe('PS006')
    await assinar([id])
    const primeira = (await entregar(id)).data
    expect(primeira).toMatchObject([{ agora: true }])
    const segunda = (await entregar(id)).data
    expect(segunda).toEqual([{ ...primeira[0], agora: false }])
    expect(segunda[0].quem).not.toBe('Sem nome')
  })

  it('duas entregas ao mesmo tempo: só uma grava, e as duas dizem o mesmo', async () => {
    const id = await nascido()
    await assinar([id])
    const [a, b] = await Promise.all([entregar(id), entregar(id)])
    const [x, y] = [a.data![0]!, b.data![0]!]
    expect([x.agora, y.agora].sort()).toEqual([false, true])
    expect([x.quem, x.em]).toEqual([y.quem, y.em])
  })

  it('desfaz um passo por vez, sem apagar a linha, e deixa assinar de novo', async () => {
    const id = await nascido()
    await assinar([id])
    await entregar(id)
    expect((await desfazer(id, 'assinado')).error?.code).toBe('PS007')
    expect((await desfazer(id, 'entregue')).error).toBeNull()
    expect(await ler(id)).toMatchObject([{ entregue_em: null, entregue_por: null }])
    // Clique repetido não desce dois passos.
    expect((await desfazer(id, 'entregue')).error?.code).toBe('PS007')
    expect((await desfazer(id, 'assinado')).error).toBeNull()
    expect(await ler(id)).toMatchObject([{ assinado_em: null, assinado_por: null }])
    expect((await entregar(id)).error?.code).toBe('PS006')
    expect((await desfazer(id, 'assinado')).error?.code).toBe('PS007')
    expect((await desfazer(id, 'outra')).error?.code).toBe('22023')
    expect((await assinar([id])).data).toBe(1)

    const { data } = await c.secretaria.rpc('historico_do_registro', {
      p_entidade: 'dizimista',
      p_id: id,
    })
    const passos = (data as { entidade: string; acao: string; quem: string }[]).filter(
      (l) => l.entidade === 'cartao_aniversario',
    )
    expect(passos.map((l) => l.acao)).toEqual([
      'assinou',
      'desfez_assinatura',
      'desfez_entrega',
      'entregou',
      'assinou',
    ])
    expect(passos.every((l) => l.quem !== 'Sem nome')).toBe(true)
  })

  it('só a Pastoral assina e desfaz; a Secretaria entrega com a chave e o próprio lote', async () => {
    const id = await nascido()
    const outros = TODOS_OS_PAPEIS.filter((p) => p !== 'pastoral_dizimo')
    const recusar = async () => {
      for (const papel of outros) {
        expect((await assinar([id], ano, c[papel])).error?.code, papel).toBe('42501')
        expect((await desfazer(id, 'assinado', c[papel])).error?.code, papel).toBe('42501')
      }
    }
    await recusar()
    await assinar([id])
    for (const papel of outros) {
      expect((await entregar(id, c[papel])).error?.code, papel).toBe('42501')
    }
    await chave(c.paroco, true)
    try {
      await recusar()
      for (const papel of outros.filter((p) => p !== 'secretaria')) {
        expect((await entregar(id, c[papel])).error?.code, papel).toBe('42501')
      }
      // A mesa dela é o próprio lote aberto: sem ele, não há onde entregar.
      expect((await entregar(id, c.secretaria)).error?.code).toBe('42501')
      const lote = await abrirLote('secretaria', c.secretaria)
      expect((await entregar(id, c.secretaria)).data).toMatchObject([{ agora: true }])
      const { data: eu } = await c.secretaria.auth.getUser()
      expect(await ler(id)).toMatchObject([{ entregue_por: eu.user!.id }])
      await fechar(lote.id, { p_dinheiro: 0 }, c.secretaria)
      expect((await desfazer(id, 'entregue', c.secretaria)).error?.code).toBe('42501')
    } finally {
      await chave(c.paroco, false)
    }
  })

  it('ninguém escreve direto na tabela', async () => {
    const id = await nascido()
    const tabela = () => c.pastoral_dizimo.from('cartao_aniversario')
    expect((await tabela().insert({ dizimista_id: id, ano })).error?.code).toBe('42501')
    await assinar([id])
    const mudar = tabela().update({ entregue_em: hoje }).eq('dizimista_id', id)
    expect((await mudar).error?.code).toBe('42501')
    expect((await tabela().delete().eq('dizimista_id', id)).error?.code).toBe('42501')
  })
})

// Por último: os testes de cima contam lotes e cartões, e estes criam os seus.
describe('DIZ-001-R04 e R05: aniversariantes do mês', () => {
  interface Linha {
    id: string
    codigo: number
    dia: number
    situacao: string
    contribuiu: boolean | null
    total: number
  }
  const leem = ['paroco', 'admin', 'secretaria', 'pastoral_dizimo']
  const hoje = hojeNaParoquia()
  const ontem = somarDias(hoje, -1)
  const partes = (data: string) => data.split('-').map(Number) as [number, number, number]

  const pedir = async (papel: PapelSistema, data: string, filtros = {}) => {
    const [p_ano, p_mes] = partes(data)
    const { data: linhas, error } = await c[papel].rpc('aniversariantes_do_mes', {
      p_ano,
      p_mes,
      ...filtros,
    })
    expect(error, papel).toBeNull()
    return linhas as Linha[]
  }
  const nascido = (data: string, dados = {}) => {
    const [, nascimento_mes, nascimento_dia] = partes(data)
    return inscrever({ nascimento_dia, nascimento_mes, ...dados })
  }
  const assinar = async (dizimista: string, ano: number, entregue = false) => {
    const { data } = await c.pastoral_dizimo.auth.getUser()
    await prepararCartao(dizimista, ano, data.user!.id, entregue)
  }

  it('diz a situação do cartão daquele ano, em ordem de código', async () => {
    const preparar = await nascido('2023-02-10')
    const naoRetirado = await nascido('2023-02-29')
    const entregue = await nascido('2023-02-01')
    const inativo = await nascido('2023-02-02')
    await assinar(naoRetirado.id, 2023)
    await assinar(entregue.id, 2023, true)
    // Cartão de outro ano não conta para este.
    await assinar(preparar.id, 2022)
    await c.pastoral_dizimo.rpc('mudar_situacao_dizimista', {
      p_id: inativo.id,
      p_ativo: false,
      p_motivo: 'Teste',
    })

    const meus = [preparar, naoRetirado, entregue, inativo].map((d) => d.id)
    const so = (linhas: Linha[]) =>
      linhas.filter((l) => meus.includes(l.id)).map((l) => [l.id, l.situacao])
    const todas = await pedir('pastoral_dizimo', '2023-02-01')
    expect(so(todas)).toEqual([
      [preparar.id, 'a_preparar'],
      [naoRetirado.id, 'nao_retirado'],
      [entregue.id, 'entregue'],
    ])
    const codigos = todas.map((l) => l.codigo)
    expect(codigos).toEqual([...codigos].sort((a, b) => a - b))

    const faltam = await pedir('pastoral_dizimo', '2023-02-01', { p_situacao: 'a_preparar' })
    expect(so(faltam)).toEqual([[preparar.id, 'a_preparar']])
    expect(faltam.every((l) => l.situacao === 'a_preparar')).toBe(true)
    // O total é o do mês, para a tela dizer "3 de 18".
    expect(faltam[0]!.total).toBe(todas.length)
  })

  it('só é "não retirado" depois do dia do aniversário', async () => {
    const deHoje = await nascido(hoje)
    const deOntem = await nascido(ontem)
    await assinar(deHoje.id, partes(hoje)[0])
    await assinar(deOntem.id, partes(ontem)[0])
    const situacao = async (data: string, id: string) =>
      (await pedir('pastoral_dizimo', data)).find((l) => l.id === id)?.situacao
    expect(await situacao(hoje, deHoje.id)).toBe('assinado')
    expect(await situacao(ontem, deOntem.id)).toBe('nao_retirado')
  })

  it('só quem lê o cadastro recebe a lista', async () => {
    const { id } = await nascido('2023-03-10')
    for (const papel of TODOS_OS_PAPEIS) {
      const achou = (await pedir(papel, '2023-03-01')).some((l) => l.id === id)
      expect(achou, papel).toBe(leem.includes(papel))
    }
  })

  it('contribuiu a partir de três meses antes, sem estornada, e nunca para a Secretaria', async () => {
    const noLimite = await nascido('2023-04-10')
    const antiga = await nascido('2023-04-11')
    const estornada = await nascido('2023-04-12')
    const meus = [noLimite.id, antiga.id, estornada.id]
    const inicio = somarMeses(competenciaDe(hoje), -3)
    await chave(c.paroco, true)
    try {
      // No lote da própria Secretaria: mesmo o que ela registrou não vira indicador.
      const lote = await abrirLote('secretaria', c.secretaria)
      const contribuir = async (quem: string, competencia: string) => {
        const { data, error } = await registrar(lote.id, quem, { competencia }, c.secretaria)
        expect(error).toBeNull()
        return data.id as string
      }
      await contribuir(noLimite.id, inicio)
      await contribuir(antiga.id, somarMeses(inicio, -1))
      const desfeita = await contribuir(estornada.id, inicio)
      await c.pastoral_dizimo
        .from('contribuicao')
        .update({ motivo_estorno: 'valor digitado errado' })
        .eq('id', desfeita)

      const ids = async (papel: PapelSistema, p_contribuiu: boolean) =>
        (await pedir(papel, '2023-04-01', { p_contribuiu }))
          .filter((l) => meus.includes(l.id))
          .map((l) => [l.id, l.contribuiu])
      for (const papel of ['pastoral_dizimo', 'paroco', 'admin'] as const) {
        expect(await ids(papel, false), papel).toEqual([
          [noLimite.id, true],
          [antiga.id, false],
          [estornada.id, false],
        ])
        expect(await ids(papel, true), papel).toEqual([[noLimite.id, true]])
      }
      const semIndicador = meus.map((id) => [id, null])
      expect(await ids('secretaria', false)).toEqual(semIndicador)
      expect(await ids('secretaria', true)).toEqual(semIndicador)
    } finally {
      await chave(c.paroco, false)
    }
  })
})

describe('DIZ-003-R02: a última contribuição de cada um', () => {
  const pedir = async (papel: PapelSistema, ids: string[]) => {
    const { data, error } = await c[papel]
      .rpc('ultima_contribuicao_dos_ativos')
      .in('id', ids)
      .order('codigo')
    expect(error, papel).toBeNull()
    return data as Record<string, unknown>[]
  }

  it('sem estornada nem inativo, e só para quem acompanha, com a chave nos dois estados', async () => {
    const jose = await inscrever()
    const nunca = await inscrever({ nome: nome('Nunca'), preferencia_contato: 'nenhum' })
    const filho = await inscrever({ mirim: true, responsavel_dizimista_id: jose.id })
    const inativo = await inscrever({ nome: nome('Inativo') })
    await c.pastoral_dizimo.rpc('mudar_situacao_dizimista', {
      p_id: inativo.id,
      p_ativo: false,
      p_motivo: 'Teste',
    })
    const ids = [jose.id, nunca.id, filho.id, inativo.id]
    const acompanham = ['pastoral_dizimo', 'paroco', 'admin']
    await chave(c.paroco, true)
    try {
      // No lote da própria Secretaria: nem o que ela registrou vira indicador.
      const lote = await abrirLote('secretaria', c.secretaria)
      const contribuir = async (competencia: string) => {
        const { data, error } = await registrar(lote.id, jose.id, { competencia }, c.secretaria)
        expect(error).toBeNull()
        return data.id as string
      }
      await contribuir('2001-01-01')
      await contribuir('2001-02-01')
      const { error } = await c.pastoral_dizimo
        .from('contribuicao')
        .update({ motivo_estorno: 'valor digitado errado' })
        .eq('id', await contribuir('2001-03-01'))
      expect(error).toBeNull()

      const linhas = await pedir('pastoral_dizimo', ids)
      expect(linhas).toMatchObject([
        { id: jose.id, ultima_competencia: '2001-02-01', inscrito_em: hojeNaParoquia() },
        { id: nunca.id, ultima_competencia: null, preferencia_contato: 'nenhum' },
        { id: filho.id, mirim: true, responsavel_nome: nome('José') },
      ])
      // R03: nada de valor, quantidade ou total de meses, nem na API.
      expect(Object.keys(linhas[0]!).join()).not.toMatch(/valor|quant|total|meses/)
      for (const papel of TODOS_OS_PAPEIS) {
        expect(await pedir(papel, ids), papel).toHaveLength(acompanham.includes(papel) ? 3 : 0)
      }
    } finally {
      await chave(c.paroco, false)
    }
    expect(await pedir('secretaria', ids)).toEqual([])
  })
})
