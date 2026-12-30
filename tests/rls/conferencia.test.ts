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
