import { randomUUID } from 'node:crypto'

import { expect, test, type Page } from '@playwright/test'
import type { SupabaseClient } from '@supabase/supabase-js'

import type { PapelSistema } from '@/lib/auth/papeis'
import { hojeNaParoquia } from '@/lib/hoje'
import { competenciaDe, MESES, nomeDaCompetencia } from '@/modules/dizimo/dominio/competencia'
import { mesDe, somarDias } from '@/modules/dizimo/dominio/data'

import { clienteDoPapel } from '../setup/clientes'
import { limparDizimo } from '../setup/limpeza-dizimo'
import { CONTA_DO_PAPEL } from '../setup/matriz-rbac'
import { entrar, vigiarImpressora } from './apoio'

// Janeiro de 2004: longe dos lotes de quem desenvolve e dos outros testes.

const PREFIXO = 'Teste Prestação'
const ROTA = '/dizimo/prestacao-de-contas'
const lotes: string[] = []
let api: SupabaseClient
let dizimista: string

test.describe.configure({ mode: 'serial' })
test.beforeAll(async () => {
  const { config } = await import('dotenv')
  config({ path: '.env.local', quiet: true })
  api = await clienteDoPapel('pastoral_dizimo')
  const { data, error } = await api.rpc('inscrever_dizimista', {
    p_dados: { nome: `${PREFIXO} Rosa`, telefone: '21900000000' },
  })
  if (error) throw error
  dizimista = data[0].id
})
test.afterAll(() => limparDizimo(lotes, PREFIXO))

async function criarLote(dados: { origem: string; data: string; horario?: string }) {
  const { data, error } = await api.from('lote_lancamento').insert(dados).select('id').single()
  if (error) throw error
  lotes.push(data.id)
  return data.id as string
}

async function registrar(lote: string, valor: number, forma: string, data: string, mes: string) {
  const { error } = await api.from('contribuicao').insert({
    lote_id: lote,
    dizimista_id: dizimista,
    competencia: mes,
    valor,
    forma,
    data_pagamento: data,
    envio_id: randomUUID(),
  })
  if (error) throw error
}

async function fechar(lote: string, dados: object) {
  const { error } = await api.rpc('fechar_lote', { p_lote: lote, ...dados })
  if (error) throw error
}

const totais = (page: Page) => page.getByRole('region', { name: 'Total do período' })

test('DIZ-002-R01 e R03: o mês soma os lotes e avisa o que pode mudar', async ({ browser }) => {
  const primeiro = await criarLote({ origem: 'missa', data: '2004-01-04', horario: '09:00' })
  await registrar(primeiro, 200, 'dinheiro', '2004-01-04', '2004-01-01')
  // De dezembro, devolvida em janeiro: soma em janeiro.
  await registrar(primeiro, 100, 'pix', '2004-01-04', '2003-12-01')
  await fechar(primeiro, { p_dinheiro: 190, p_justificativa: 'faltaram dez reais na contagem' })
  const segundo = await criarLote({ origem: 'missa', data: '2004-01-11', horario: '09:00' })
  await registrar(segundo, 200, 'debito', '2004-01-11', '2004-01-01')

  const paroco = await entrar(browser, CONTA_DO_PAPEL.paroco)
  await paroco.goto(`${ROTA}?mes=2004-01`)
  await expect(paroco.getByRole('heading', { name: 'janeiro de 2004' })).toBeVisible()
  await expect(totais(paroco)).toContainText(/3 contribuições.*R\$\s500,00/)
  await expect(totais(paroco)).toContainText(/1x Dinheiro\s*R\$\s200,00/)
  await expect(totais(paroco)).toContainText(/1x Cartão de débito\s*R\$\s200,00/)
  await expect(totais(paroco)).toContainText(/1x PIX\s*R\$\s100,00/)
  const aviso = paroco.getByText(/ainda aberto/)
  await expect(aviso).toHaveText('1 lote ainda aberto: os valores podem mudar.')
  await expect(paroco.getByRole('row', { name: /04\/01\/2004/ })).toContainText('Divergente')

  await fechar(segundo, { p_dinheiro: 0 })
  await paroco.reload()
  await expect(totais(paroco)).toBeVisible()
  await expect(aviso).toHaveCount(0)

  await paroco.getByRole('link', { name: 'Mês anterior' }).click()
  await expect(paroco.getByRole('heading', { name: 'dezembro de 2003' })).toBeVisible()
  await expect(paroco.getByRole('heading', { name: 'Nenhum lote neste mês' })).toBeVisible()
  await expect(totais(paroco)).toHaveCount(0)
  await paroco.getByRole('link', { name: 'Mês seguinte' }).click()
  await paroco.getByRole('link', { name: 'Missa de domingo, 9h' }).first().click()
  await expect(paroco).toHaveURL(new RegExp(`/dizimo/lotes/${segundo}$`))

  const atual = nomeDaCompetencia(competenciaDe(hojeNaParoquia()))
  await paroco.goto(`${ROTA}?mes=2004-13`)
  await expect(paroco.getByRole('heading', { name: atual })).toBeVisible()
  await paroco.context().close()
})

test('DIZ-002-R02: o fim de semana soma missas, Secretaria e PIX da semana', async ({
  browser,
}) => {
  const quarta = await criarLote({ origem: 'secretaria', data: '2004-12-29' })
  await registrar(quarta, 30, 'dinheiro', '2004-12-29', '2004-12-01')
  await fechar(quarta, { p_dinheiro: 30 })
  const sexta = await criarLote({ origem: 'pix_direto', data: '2004-12-31' })
  await registrar(sexta, 50, 'pix', '2004-12-31', '2004-12-01')
  await fechar(sexta, {})
  const domingo = await criarLote({ origem: 'missa', data: '2005-01-02', horario: '09:00' })
  await registrar(domingo, 100, 'dinheiro', '2005-01-02', '2005-01-01')
  const segunda = await criarLote({ origem: 'secretaria', data: '2005-01-03' })
  await registrar(segunda, 7, 'dinheiro', '2005-01-03', '2005-01-01')

  const page = await entrar(browser, CONTA_DO_PAPEL.pastoral_dizimo)
  const parte = (nome: string) => page.getByRole('region', { name: nome, exact: true })
  await page.goto(`${ROTA}?domingo=2005-01-02`)
  await expect(page.getByRole('heading', { name: '27/12/2004 a 02/01/2005' })).toBeVisible()
  await expect(totais(page)).toContainText(/3 contribuições.*R\$\s180,00/)
  await expect(page.getByText('1 lote ainda aberto: os valores podem mudar.')).toBeVisible()
  await expect(parte('Missas')).toContainText(/1 lote.*R\$\s100,00/)
  await expect(parte('Secretaria')).toContainText(/1 lote.*R\$\s30,00/)
  await expect(parte('PIX direto')).toContainText(/1 lote.*R\$\s50,00/)

  await page.getByRole('link', { name: 'Semana seguinte' }).click()
  await expect(page.getByRole('heading', { name: '03/01/2005 a 09/01/2005' })).toBeVisible()
  await expect(parte('Secretaria')).toContainText(/R\$\s7,00/)
  await expect(parte('Missas')).toContainText('Nenhum lote')

  await page.goto(`${ROTA}?mes=2004-12`)
  await expect(totais(page)).toContainText(/R\$\s80,00/)
  const tipo = page.getByRole('navigation', { name: 'Tipo de período' })
  await expect(tipo.getByRole('link', { name: 'Mês' })).toHaveAttribute('aria-current', 'true')
  await tipo.getByRole('link', { name: 'Fim de semana' }).click()
  await expect(page.getByRole('heading', { name: '20/12/2004 a 26/12/2004' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Nenhum lote neste fim de semana' })).toBeVisible()
  await tipo.getByRole('link', { name: 'Mês' }).click()
  await expect(page.getByRole('heading', { name: 'dezembro de 2004' })).toBeVisible()
  await page.context().close()
})

test('DIZ-002-R08: no domingo, a Pastoral abre os dias da Secretaria', async ({ browser }) => {
  const [page, paroco] = await Promise.all([
    entrar(browser, CONTA_DO_PAPEL.pastoral_dizimo),
    entrar(browser, CONTA_DO_PAPEL.paroco),
  ])
  const semana = `${ROTA}?domingo=2005-03-06`
  const dia = (de: Page, nome: string) =>
    de
      .getByRole('region', { name: 'Secretaria', exact: true })
      .getByRole('listitem')
      .filter({ hasText: nome })
  const abrir = async (nome: string, data: string) => {
    await page.goto(semana)
    await expect(dia(page, nome)).toContainText('nenhum lote')
    await dia(page, nome).getByRole('link', { name: 'Abrir lote deste dia' }).click()
    await expect(page.getByLabel('De onde vem')).toHaveValue('secretaria')
    await expect(page.getByLabel('Data', { exact: true })).toHaveValue(data)
    await page.getByLabel('Quem recebeu na Secretaria').fill('Marta')
    await page.getByRole('button', { name: 'Abrir lote' }).click()
    await page.waitForURL(/\/dizimo\/lotes\/[0-9a-f-]{36}$/)
    const id = page.url().split('/').at(-1)!
    lotes.push(id)
    return id
  }
  const terca = await abrir('Terça, 01/03/2005', '2005-03-01')
  await registrar(terca, 40, 'dinheiro', '2005-03-01', '2005-03-01')
  await fechar(terca, { p_dinheiro: 40 })
  const quinta = await abrir('Quinta, 03/03/2005', '2005-03-03')
  await registrar(quinta, 60, 'dinheiro', '2005-03-03', '2005-03-01')
  await fechar(quinta, { p_dinheiro: 50, p_justificativa: 'faltaram dez reais na contagem' })

  await page.goto(semana)
  await expect(totais(page)).toContainText(/R\$\s100,00/)
  await expect(dia(page, 'Terça')).toContainText(/Fechado.*R\$\s40,00/)
  await expect(dia(page, 'Quinta')).toContainText(/Divergente.*R\$\s60,00/)
  await expect(dia(page, 'Domingo')).toHaveCount(0)

  // Já existe: avisa, oferece entrar, e só abre outro depois de confirmar.
  const novo = '/dizimo/lotes/novo?origem=secretaria&data=2005-03-01'
  await page.goto(novo)
  await page.getByRole('button', { name: 'Abrir lote' }).click()
  await expect(page.getByText('Já existe um lote da Secretaria neste dia.')).toBeVisible()
  await page.getByRole('link', { name: 'Entrar no lote' }).click()
  await expect(page).toHaveURL(new RegExp(`/dizimo/lotes/${terca}$`))
  await page.goto(novo)
  await page.getByRole('button', { name: 'Abrir lote' }).click()
  // O aviso é daquele dia: trocar a data obriga a conferir de novo.
  const data = page.getByLabel('Data', { exact: true })
  await expect(page.getByRole('button', { name: 'Abrir outro lote' })).toBeVisible()
  await data.fill('2005-03-03')
  await page.getByRole('button', { name: 'Abrir lote', exact: true }).click()
  await expect(page.getByText(/^Divergente, R\$\s60,00/)).toBeVisible()
  await data.fill('2005-03-01')
  await page.getByRole('button', { name: 'Abrir lote', exact: true }).click()
  await page.getByRole('button', { name: 'Abrir outro lote' }).click()
  await page.waitForURL(/\/dizimo\/lotes\/[0-9a-f-]{36}$/)
  const outro = page.url().split('/').at(-1)!
  lotes.push(outro)
  expect(outro).not.toBe(terca)

  // Amanhã: aponta o campo.
  await page.goto('/dizimo/lotes/novo?origem=secretaria')
  await page.getByLabel('Data', { exact: true }).fill(somarDias(hojeNaParoquia(), 1))
  await page.getByRole('button', { name: 'Abrir lote' }).click()
  await expect(page.getByText('Esta data ainda não chegou.')).toBeVisible()
  await expect(page).toHaveURL(/\/lotes\/novo/)

  await paroco.goto(semana)
  await expect(dia(paroco, 'Segunda, 28')).toContainText('nenhum lote')
  await expect(dia(paroco, 'Terça').getByRole('link', { name: 'Ver lote' })).toHaveCount(2)
  await expect(paroco.getByRole('link', { name: 'Abrir lote deste dia' })).toHaveCount(0)
  // A semana que vem: nenhum dia chegou.
  await page.goto(`${ROTA}?domingo=${somarDias(hojeNaParoquia(), 14)}`)
  await expect(dia(page, 'Terça')).toContainText('ainda não chegou')
  await expect(page.getByRole('link', { name: 'Abrir lote deste dia' })).toHaveCount(0)
  // Semana sem lote nenhum: os dias continuam à vista.
  await page.goto(`${ROTA}?domingo=2005-04-10`)
  await expect(page.getByRole('link', { name: 'Abrir lote deste dia' })).toHaveCount(6)
  await Promise.all([page.context().close(), paroco.context().close()])
})

test('DIZ-002-R05: copiar o extrato, do lote e do período', async ({ browser }) => {
  const lote = await criarLote({ origem: 'missa', data: '2005-05-01', horario: '09:00' })
  await registrar(lote, 200, 'dinheiro', '2005-05-01', '2005-05-01')
  await registrar(lote, 100, 'pix', '2005-05-01', '2005-06-01')

  const page = await entrar(browser, CONTA_DO_PAPEL.tesouraria)
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  const colado = () => page.evaluate(() => navigator.clipboard.readText())
  const copiar = page.getByRole('button', { name: 'Copiar extrato' })
  const aberto = '1 lote ainda aberto: os valores podem mudar.'

  await page.goto(`/dizimo/lotes/${lote}`)
  await copiar.click()
  await expect(page.getByText('Extrato copiado', { exact: true })).toBeVisible()
  const formas =
    '1x Dinheiro: R$ 200,00\n0x Cartão de débito: R$ 0,00\n0x Cartão de crédito: R$ 0,00\n1x PIX: R$ 100,00'
  const fim = `${formas}\n\n2 contribuições\nTotal: R$ 300,00\n\n${aberto}`
  // O texto inteiro: não sobra lugar para nome, código, telefone nem equipe.
  expect(await colado()).toBe(`Dízimo\nMissa de domingo, 9h\n01/05/2005\n\n${fim}`)

  await page.goto(`${ROTA}?domingo=2005-05-01`)
  await copiar.click()
  await expect(page.getByText('Extrato copiado', { exact: true })).toBeVisible()
  expect(await colado()).toBe(`Dízimo\nFim de semana, 25/04/2005 a 01/05/2005\n\n${fim}`)

  // O navegador recusa: o texto aparece, pronto para copiar à mão.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined })
  })
  await page.goto(`${ROTA}?mes=2005-05`)
  await copiar.click()
  await expect(page.getByLabel('Copie o texto abaixo')).toHaveValue(
    `Dízimo\nmaio de 2005\n\n${fim}`,
  )
  await expect(page.getByText('Extrato copiado', { exact: true })).toHaveCount(0)
  // Outro período começa do zero: ninguém pediu para copiar aquele.
  await page.getByRole('link', { name: 'Fim de semana' }).click()
  await expect(page.getByRole('heading', { name: /^\d.* a \d/ })).toBeVisible()
  await page.getByRole('link', { name: 'Mês', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'maio de 2005' })).toBeVisible()
  await expect(copiar).toBeVisible()
  await expect(page.getByLabel('Copie o texto abaixo')).toHaveCount(0)
  await page.context().close()
})

test('DIZ-002-R04: imprimir o extrato do período', async ({ browser }) => {
  const lote = await criarLote({ origem: 'missa', data: '2005-07-03', horario: '09:00' })
  await registrar(lote, 200, 'dinheiro', '2005-07-03', '2005-07-01')
  await registrar(lote, 100, 'pix', '2005-07-03', '2005-08-01')

  const page = await entrar(browser, CONTA_DO_PAPEL.tesouraria)
  await page.goto(`${ROTA}?domingo=2005-07-03`)
  const impressos = await vigiarImpressora(page)
  const imprimir = page.getByRole('button', { name: 'Imprimir extrato' })
  // A mesa registra com esta tela aberta: o papel soma na hora, e a tela acompanha.
  await registrar(lote, 50, 'pix', '2005-07-03', '2005-07-01')
  await expect(totais(page)).toContainText(/R\$\s300,00/)
  await imprimir.click()
  await expect.poll(() => impressos.length).toBe(1)
  await expect(totais(page)).toContainText(/R\$\s350,00/)
  await imprimir.click()
  await expect.poll(() => impressos.length).toBe(2)
  expect(impressos[1]).not.toBe(impressos[0])

  // Quem quer reabrir acha pelo número.
  const saidos = page.getByRole('link', { name: /^Extrato nº \d+$/ })
  await expect(saidos).toHaveCount(2)
  await saidos.last().click()
  await expect(page).toHaveURL(new RegExp(`${impressos[0]}$`))
  const folha = page.locator('[data-recibo]')
  await expect(folha).toContainText('27/06/2005 a 03/07/2005')
  await expect(folha).toContainText('1 lote')
  await expect(folha).toContainText(/1x Dinheiro\s*R\$\s200,00/)
  await expect(folha).toContainText(/2x PIX\s*R\$\s150,00/)
  await expect(folha).toContainText('1 lote ainda aberto: os valores podem mudar.')
  await expect(folha).not.toContainText(PREFIXO)
  await page.getByRole('link', { name: 'Voltar para a prestação de contas' }).click()
  await expect(page.getByRole('heading', { name: '27/06/2005 a 03/07/2005' })).toBeVisible()
  await page.context().close()
})

test('DIZ-002-R06: o Conselho vê o ano, mês a mês, sem lote nem nome', async ({ browser }) => {
  const lote = await criarLote({ origem: 'missa', data: '2005-10-02', horario: '09:00' })
  await registrar(lote, 300, 'dinheiro', '2005-10-02', '2005-09-01')

  const page = await entrar(browser, CONTA_DO_PAPEL.conselho_economico)
  await page.goto('/dizimo?ano=2005')
  await expect(page.getByRole('heading', { name: '2005', exact: true })).toBeVisible()
  const linha = (mes: string) => page.getByRole('row').filter({ hasText: mes })
  await expect(linha('outubro')).toContainText(/R\$\s300,00/)
  await expect(linha('outubro')).toContainText('menos de 5')
  await expect(linha('setembro')).toContainText('Sem lotes')
  await expect(linha('setembro')).not.toContainText('R$')
  await expect(page.getByText('mês em andamento')).toHaveCount(0)
  await expect(page.locator('main a[href*="/dizimo/"]')).toHaveCount(0)
  await expect(page.locator('main')).not.toContainText(/Dinheiro|PIX|9h/)
  expect(await page.content()).not.toContain(PREFIXO)

  // Abrir a tela fica na auditoria, em nome de quem abriu.
  const conselho = await clienteDoPapel('conselho_economico')
  const { data: conta } = await conselho.auth.getUser()
  const auditoria = await clienteDoPapel('paroco')
  const { data: registro } = await auditoria
    .from('audit_log')
    .select('ator_id, payload_diff')
    .eq('ator_origem', 'app:resumo-dizimo')
    .order('id', { ascending: false })
    .limit(1)
  expect(registro).toEqual([{ ator_id: conta.user!.id, payload_diff: { ano: 2005 } }])

  // O mesmo total do Pároco.
  const paroco = await entrar(browser, CONTA_DO_PAPEL.paroco)
  await paroco.goto(`${ROTA}?mes=2005-10`)
  await expect(totais(paroco)).toContainText(/R\$\s300,00/)
  await paroco.context().close()

  await page.getByRole('link', { name: 'Ano anterior' }).click()
  await expect(page.getByRole('heading', { name: '2004', exact: true })).toBeVisible()
  await page.goto('/dizimo?ano=2000')
  await expect(page.getByRole('link', { name: 'Ano seguinte' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Ano anterior' })).toHaveCount(0)
  await page.goto('/dizimo')
  const hoje = hojeNaParoquia()
  await expect(linha(MESES[mesDe(hoje) - 1]!)).toContainText('mês em andamento')
  await expect(page.getByRole('link', { name: 'Ano seguinte' })).toHaveCount(0)
  await page.context().close()
})

test('DIZ-002-R07: a entrada do Dízimo leva ao mês; Secretaria e Conselho não veem', async ({
  browser,
}) => {
  const hoje = hojeNaParoquia()
  const mes = MESES[mesDe(hoje) - 1]
  const lote = await criarLote({ origem: 'pix_direto', data: hoje })
  await registrar(lote, 50, 'pix', hoje, competenciaDe(hoje))

  const ver = async (papel: PapelSistema) => {
    const page = await entrar(browser, CONTA_DO_PAPEL[papel])
    // De novo se não bater: outro teste pode mexer num lote deste mês entre as duas telas.
    await expect(async () => {
      await page.goto('/dizimo')
      const bloco = page.getByRole('region', { name: `Total de ${mes}` })
      const valor = /R\$\s[\d.]+,\d{2}/.exec((await bloco.textContent())!)![0]
      expect(valor, papel).not.toBe('R$\u00a00,00')
      await bloco.getByRole('link', { name: 'Ver prestação de contas' }).click()
      await expect(page.getByRole('heading', { name: 'Prestação de contas' })).toBeVisible()
      await expect(page.getByRole('heading', { name: `${mes} de` })).toBeVisible()
      await expect(totais(page), papel).toContainText(valor, { timeout: 2000 })
    }).toPass({ timeout: 40_000 })
    await page.context().close()
  }
  const naoVer = async (papel: PapelSistema) => {
    const page = await entrar(browser, CONTA_DO_PAPEL[papel])
    await page.goto('/dizimo')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByText(/^(Total de|Sem lotes em)/), papel).toHaveCount(0)
    expect((await page.goto(ROTA))?.status(), papel).toBe(404)
    await page.context().close()
  }
  await Promise.all([ver('pastoral_dizimo'), ver('tesouraria'), naoVer('secretaria')])
  await Promise.all([ver('paroco'), ver('admin'), naoVer('conselho_economico')])
})
