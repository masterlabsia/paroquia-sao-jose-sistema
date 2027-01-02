import { expect, test, type Page } from '@playwright/test'

import type { PapelSistema } from '@/lib/auth/papeis'

import { clienteDoPapel } from '../setup/clientes'
import { limparDizimo } from '../setup/limpeza-dizimo'
import { CONTA_DO_PAPEL } from '../setup/matriz-rbac'
import { entrar } from './apoio'

// "Aa": a lista sai em ordem de nome, e quem o teste cria fica na primeira página.
const PREFIXO = 'Aa Teste Completar'
const ROTA = '/dizimo/completar'

test.describe.configure({ mode: 'serial' })
test.beforeAll(async () => {
  const { config } = await import('dotenv')
  config({ path: '.env.local', quiet: true })
  const api = await clienteDoPapel('pastoral_dizimo')
  const inscrever = async (nome: string, dados: object = {}) => {
    const { data, error } = await api.rpc('inscrever_dizimista', {
      p_dados: { nome: `${PREFIXO} ${nome}`, telefone: '21900000000', ...dados },
    })
    if (error) throw error
    return data[0].id as string
  }
  const niver = { nascimento_dia: 12, nascimento_mes: 1 }
  await inscrever('Bento')
  // Só faltam e-mail e endereço, que não contam.
  const rosa = await inscrever('Rosa', niver)
  await inscrever('Davi', { ...niver, mirim: true })
  await inscrever('Elisa', { ...niver, mirim: true, responsavel_dizimista_id: rosa })
  const inativo = await inscrever('Otto')
  const { error } = await api.rpc('mudar_situacao_dizimista', {
    p_id: inativo,
    p_ativo: false,
    p_motivo: 'mudou de paróquia',
  })
  if (error) throw error
})
test.afterAll(() => limparDizimo([], PREFIXO))

const linha = (page: Page, nome: string) =>
  page.getByRole('row').filter({ hasText: `${PREFIXO} ${nome}` })

test('DIZ-003-R04 e R07: a Secretaria chega à lista, filtra e completa', async ({ browser }) => {
  const page = await entrar(browser, CONTA_DO_PAPEL.secretaria)
  await page.goto('/dizimo')
  await page
    .getByRole('navigation', { name: 'Telas do dízimo' })
    .getByRole('link', { name: 'Completar cadastro' })
    .click()
  await expect(page.getByRole('heading', { name: 'Completar cadastro' })).toBeVisible()
  await expect(linha(page, 'Bento')).toContainText('Falta o aniversário.')
  await expect(linha(page, 'Davi')).toContainText('Falta o responsável.')
  for (const nome of ['Rosa', 'Elisa', 'Otto']) await expect(linha(page, nome)).toHaveCount(0)

  const filtrar = async (texto: RegExp) => {
    const campo = page.getByLabel('O que falta')
    const opcao = campo.locator('option').filter({ hasText: texto })
    await campo.selectOption(await opcao.getAttribute('value'))
    await page.getByRole('button', { name: 'Filtrar' }).click()
  }
  await filtrar(/^Falta o responsável/)
  await expect(page).toHaveURL(`${ROTA}?falta=responsavel`)
  await expect(linha(page, 'Davi')).toBeVisible()
  await expect(linha(page, 'Bento')).toHaveCount(0)

  // Filtro inventado no endereço mostra todos.
  await page.goto(`${ROTA}?falta=email&pagina=x`)
  await linha(page, 'Bento').getByRole('link').click()
  await page.getByRole('link', { name: 'Editar cadastro' }).click()
  await page.getByLabel('Dia', { exact: true }).fill('12')
  await page.getByLabel('Mês', { exact: true }).selectOption('maio')
  await page.getByRole('button', { name: 'Salvar cadastro' }).click()
  await expect(page.getByText('Cadastro salvo.')).toBeVisible()
  await page.goto(ROTA)
  await expect(linha(page, 'Davi')).toBeVisible()
  await expect(linha(page, 'Bento')).toHaveCount(0)
  await page.context().close()
})

test('DIZ-003-R04: só abre para quem escreve no cadastro', async ({ browser }) => {
  const conferir = async (papel: PapelSistema, abre: boolean) => {
    const page = await entrar(browser, CONTA_DO_PAPEL[papel])
    await page.goto('/dizimo')
    const aba = page.locator('main').getByRole('link', { name: 'Completar cadastro' })
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(aba, papel).toHaveCount(abre ? 1 : 0)
    expect((await page.goto(ROTA))?.status(), papel).toBe(abre ? 200 : 404)
    await page.context().close()
  }
  await Promise.all([conferir('pastoral_dizimo', true), conferir('admin', true)])
  await Promise.all([conferir('paroco', false), conferir('tesouraria', false)])
  await Promise.all([conferir('conselho_economico', false), conferir('acao_social', false)])
})
