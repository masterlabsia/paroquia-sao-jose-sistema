import { expect, test, type Page } from '@playwright/test'

import type { PapelSistema } from '@/lib/auth/papeis'

import { clienteDoPapel } from '../setup/clientes'
import { deixarComoImportado, limparDizimo } from '../setup/limpeza-dizimo'
import { CONTA_DO_PAPEL } from '../setup/matriz-rbac'
import { entrar } from './apoio'

// "Aa": a lista sai em ordem de nome, e quem o teste cria fica na primeira página.
const PREFIXO = 'Aa Teste Completar'
const ROTA = '/dizimo/completar'

test.describe.configure({ mode: 'serial' })
const ids: Record<string, string> = {}
test.beforeAll(async () => {
  const { config } = await import('dotenv')
  config({ path: '.env.local', quiet: true })
  const api = await clienteDoPapel('pastoral_dizimo')
  const inscrever = async (nome: string, dados: object = {}) => {
    const { data, error } = await api.rpc('inscrever_dizimista', {
      p_dados: { nome: `${PREFIXO} ${nome}`, telefone: '21900000000', ...dados },
    })
    if (error) throw error
    return (ids[nome] = data[0].id as string)
  }
  const niver = { nascimento_dia: 12, nascimento_mes: 1 }
  await inscrever('Bento')
  await deixarComoImportado(await inscrever('Caio'), ['sem_telefone'], true)
  await deixarComoImportado(await inscrever('Célia'), ['ddd_presumido'])
  // Só faltam e-mail e endereço, que não contam.
  const rosa = await inscrever('Rosa', niver)
  await inscrever('Davi', { ...niver, mirim: true })
  await inscrever('Fábio', { ...niver, mirim: true })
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

const titulo = (page: Page, nome: string) =>
  page.getByRole('heading', { level: 1, name: `${PREFIXO} ${nome}` })

async function abrir(page: Page, nome: string) {
  await linha(page, nome).getByRole('link').click()
  await expect(titulo(page, nome)).toBeVisible()
}

async function aniversario(page: Page, dia: string, mes: string) {
  await page.getByLabel('Dia', { exact: true }).fill(dia)
  await page.getByLabel('Mês', { exact: true }).selectOption(mes)
}

const salvar = (page: Page) => page.getByRole('button', { name: 'Salvar e ir ao próximo' }).click()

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
  await abrir(page, 'Bento')
  await aniversario(page, '12', 'maio')
  await salvar(page)
  await expect(titulo(page, 'Caio')).toBeVisible()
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
    const um = await page.goto(`${ROTA}/${ids.Davi}`)
    expect(um?.status(), papel).toBe(abre ? 200 : 404)
    await page.context().close()
  }
  await Promise.all([conferir('pastoral_dizimo', true), conferir('admin', true)])
  await Promise.all([conferir('paroco', false), conferir('tesouraria', false)])
  await Promise.all([conferir('conselho_economico', false), conferir('acao_social', false)])
})

test('DIZ-003-R05: salva o que souber, aponta o erro, pula e confirma o telefone', async ({
  browser,
}) => {
  const page = await entrar(browser, CONTA_DO_PAPEL.pastoral_dizimo)
  await page.goto(ROTA)
  await abrir(page, 'Caio')
  await salvar(page)
  await expect(page.getByText('Nada foi preenchido.')).toBeVisible()
  await aniversario(page, '31', 'fevereiro')
  await salvar(page)
  await expect(page.getByText('Esta data não existe.')).toBeVisible()
  await expect(page.getByLabel('Dia', { exact: true })).toBeFocused()
  await expect(titulo(page, 'Caio')).toBeVisible()
  await aniversario(page, '28', 'fevereiro')
  await salvar(page)
  await expect(titulo(page, 'Célia')).toBeVisible()
  // O que foi digitado para um não passa para o outro.
  await expect(page.getByLabel('Dia', { exact: true })).toHaveValue('')

  await page.getByRole('link', { name: 'Pular' }).click()
  await expect(titulo(page, 'Davi')).toBeVisible()
  await page.getByRole('link', { name: 'Voltar' }).click()
  await expect(linha(page, 'Caio')).toContainText('Falta o telefone.')
  await expect(linha(page, 'Caio')).not.toContainText('aniversário')
  await expect(linha(page, 'Célia')).toContainText('Falta o aniversário. Telefone a conferir.')

  await abrir(page, 'Célia')
  await page.getByLabel('O número (21) 90000-0000 está certo').check()
  await salvar(page)
  await expect(titulo(page, 'Davi')).toBeVisible()
  await page.goto(ROTA)
  await expect(linha(page, 'Célia')).toContainText('Falta o aniversário.')
  await expect(linha(page, 'Célia')).not.toContainText('Telefone')
  await page.context().close()
})

test('DIZ-003-R05: não apaga o que outra pessoa da equipe preencheu', async ({ browser }) => {
  const page = await entrar(browser, CONTA_DO_PAPEL.admin)
  await page.goto(`${ROTA}/${ids['Célia']}`)
  const api = await clienteDoPapel('secretaria')
  const { error } = await api.rpc('atualizar_dizimista', {
    p_id: ids['Célia'],
    p_dados: { nascimento_dia: 3, nascimento_mes: 5 },
  })
  expect(error).toBeNull()
  await aniversario(page, '4', 'junho')
  await salvar(page)
  await expect(page.getByText('já tinha completado o aniversário')).toBeVisible()
  const { data } = await api
    .from('dizimista')
    .select('pessoa(nascimento_dia, nascimento_mes)')
    .eq('id', ids['Célia'])
    .single()
  expect(data!.pessoa).toEqual({ nascimento_dia: 3, nascimento_mes: 5 })
  await page.getByRole('link', { name: 'Ir ao próximo' }).click()
  await expect(titulo(page, 'Davi')).toBeVisible()
  await page.context().close()
})

test('DIZ-003-R05: o próximo segue o filtro, e depois do último a tela avisa', async ({
  browser,
}) => {
  const page = await entrar(browser, CONTA_DO_PAPEL.pastoral_dizimo)
  await page.goto(`${ROTA}?falta=responsavel`)
  await abrir(page, 'Davi')
  await page.getByLabel('Código do responsável').fill('999999999')
  await salvar(page)
  await expect(page.getByText('Não há dizimista com este código.')).toBeVisible()
  await page.getByLabel('Código do responsável').fill('')
  await page.getByLabel('Nome do responsável').fill('Ana Teste')
  await salvar(page)
  await expect(titulo(page, 'Fábio')).toBeVisible()
  await expect(page).toHaveURL(/falta=responsavel/)
  await page.getByRole('link', { name: 'Pular' }).click()
  await expect(page.getByText('Você chegou ao fim da lista.')).toBeVisible()
  await expect(linha(page, 'Fábio')).toBeVisible()
  await expect(linha(page, 'Davi')).toHaveCount(0)
  await page.context().close()
})
