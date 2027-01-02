import { expect, test } from '@playwright/test'

import { hojeNaParoquia } from '@/lib/hoje'
import { competenciaDe, nomeDaCompetencia, somarMeses } from '@/modules/dizimo/dominio/competencia'

import type { PapelSistema } from '@/lib/auth/papeis'

import { clienteDoPapel } from '../setup/clientes'
import { inscritoDesde, limparDizimo } from '../setup/limpeza-dizimo'
import { CONTA_DO_PAPEL } from '../setup/matriz-rbac'
import { entrar } from './apoio'

const ROTA = '/admin/paroquia'
const LISTA = '/dizimo/acompanhamento'
const PREFIXO = `Teste Cuidado ${Date.now()}`
const ATUAL = competenciaDe(hojeNaParoquia())
const MES = nomeDaCompetencia(ATUAL)
const lotes: string[] = []
let antes: string | null = null

async function gravar(mes: string | null) {
  const api = await clienteDoPapel('paroco')
  const { error } = await api
    .from('paroquia')
    .update({ dizimo_inicio_do_uso: mes })
    .not('id', 'is', null)
  if (error) throw error
}

// O início do uso é um só: os dois testes não podem rodar ao mesmo tempo.
test.describe.configure({ mode: 'serial' })
test.beforeAll(async () => {
  const { config } = await import('dotenv')
  config({ path: '.env.local', quiet: true })
  const api = await clienteDoPapel('paroco')
  const { data, error } = await api.from('paroquia').select('dizimo_inicio_do_uso').single()
  if (error) throw error
  antes = data.dizimo_inicio_do_uso
  await gravar(null)
})
// É o banco de quem desenvolve: devolve o que havia.
test.afterAll(async () => {
  await gravar(antes)
  await limparDizimo(lotes, PREFIXO)
})

test('DIZ-003-R01: o Pároco informa o mês, a Administração vê, e os demais não abrem', async ({
  browser,
}) => {
  const paroco = await entrar(browser, CONTA_DO_PAPEL.paroco)
  await paroco.goto(ROTA)
  const campo = paroco.getByLabel('Mês de início')
  const salvar = paroco.getByRole('button', { name: 'Salvar mês de início' })
  await expect(paroco.getByText(/^Ainda não informado\./)).toBeVisible()
  await salvar.click()
  await expect(paroco.getByText('Escolha o mês.')).toBeVisible()
  await campo.selectOption(MES)
  await salvar.click()
  await expect(paroco.getByText('Salvo.', { exact: true })).toBeVisible()
  await expect(paroco.getByText(/^Ainda não informado\./)).toHaveCount(0)
  await expect(campo.locator('option:checked')).toHaveText(MES)

  const admin = await entrar(browser, CONTA_DO_PAPEL.admin)
  await admin.goto(ROTA)
  await expect(admin.getByLabel('Mês de início').locator('option:checked')).toHaveText(MES)

  for (const papel of ['pastoral_dizimo', 'secretaria', 'conselho_economico'] as const) {
    const page = await entrar(browser, CONTA_DO_PAPEL[papel])
    expect((await page.goto(ROTA))?.status(), papel).toBe(404)
    await page.context().close()
  }
})

test('DIZ-003-R02, R03 e R07: a lista diz quem visitar, sem cobrar', async ({ browser }) => {
  await gravar(null)
  const api = await clienteDoPapel('pastoral_dizimo')
  const inscrever = async (quem: string, dados: object = {}) => {
    const { data, error } = await api.rpc('inscrever_dizimista', {
      p_dados: { nome: `${PREFIXO} ${quem}`, telefone: '21900000000', ...dados },
    })
    if (error) throw error
    const id = data[0].id as string
    await inscritoDesde(id, somarMeses(ATUAL, -8))
    return id
  }
  const jose = await inscrever('José')
  await inscrever('Bia', { preferencia_contato: 'nenhum' })
  const fiel = await inscrever('Fiel')
  const { data: lote, error } = await api
    .from('lote_lancamento')
    .insert({ origem: 'missa', data: '2002-07-07', horario: '09:00' })
    .select('id')
    .single()
  if (error) throw error
  lotes.push(lote.id)
  const contribuir = async (dizimista: string, competencia: string) => {
    const { error } = await api.from('contribuicao').insert({
      lote_id: lote.id,
      dizimista_id: dizimista,
      competencia,
      valor: 73.19,
      forma: 'dinheiro',
      data_pagamento: '2002-07-07',
      envio_id: crypto.randomUUID(),
    })
    if (error) throw error
  }
  const antiga = somarMeses(ATUAL, -4)
  await contribuir(jose, antiga)
  await contribuir(fiel, somarMeses(ATUAL, -3))

  const pastoral = await entrar(browser, CONTA_DO_PAPEL.pastoral_dizimo)
  await pastoral.goto('/dizimo')
  const abas = pastoral.getByRole('navigation', { name: 'Telas do dízimo' })
  await expect(abas.getByRole('link', { name: 'Completar cadastro' })).toBeVisible()
  await abas.getByRole('link', { name: 'Acompanhamento' }).click()
  await expect(pastoral.getByText('Falta definir o início do uso')).toBeVisible()
  await expect(pastoral.getByRole('link', { name: 'Informar o mês de início' })).toHaveCount(0)

  await gravar(ATUAL)
  await pastoral.reload()
  await expect(
    pastoral.getByText(`ela começa em ${nomeDaCompetencia(somarMeses(ATUAL, 3))}.`),
  ).toBeVisible()

  await gravar(somarMeses(ATUAL, -6))
  await pastoral.reload()
  const principal = pastoral.locator('main')
  const meus = principal.getByRole('listitem').filter({ hasText: PREFIXO })
  await expect(meus).toHaveCount(2)
  await expect(meus.nth(0)).toContainText('Bia')
  await expect(meus.nth(0)).toContainText('Nenhuma contribuição registrada aqui')
  await expect(meus.nth(0)).toContainText('Prefere não receber contato')
  await expect(meus.nth(0)).not.toContainText('90000-0000')
  await expect(meus.nth(1)).toContainText(`Última contribuição: ${nomeDaCompetencia(antiga)}`)
  await expect(meus.nth(1)).toContainText('(21) 90000-0000')
  const texto = await principal.innerText()
  expect(texto).toContain('Ainda não contribuiu nos últimos três meses')
  expect(texto).not.toMatch(/inadimplente|devedor|em atraso|R\$|73,19/i)

  await contribuir(jose, ATUAL)
  await pastoral.reload()
  await expect(meus).toHaveCount(1)

  const conferir = async (papel: PapelSistema, abre: boolean) => {
    const page = await entrar(browser, CONTA_DO_PAPEL[papel])
    await page.goto('/dizimo')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(
      page.locator('main').getByRole('link', { name: 'Acompanhamento' }),
      papel,
    ).toHaveCount(abre ? 1 : 0)
    expect((await page.goto(LISTA))?.status(), papel).toBe(abre ? 200 : 404)
    await page.context().close()
  }
  await Promise.all([conferir('paroco', true), conferir('admin', true)])
  await Promise.all([conferir('secretaria', false), conferir('tesouraria', false)])
  await Promise.all([conferir('conselho_economico', false), conferir('acao_social', false)])
})
