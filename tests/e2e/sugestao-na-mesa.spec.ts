import { expect, test, type Page } from '@playwright/test'

import { clienteDoPapel } from '../setup/clientes'
import { deixarComoImportado, limparDizimo, prepararCartao } from '../setup/limpeza-dizimo'
import { CONTA_DO_PAPEL } from '../setup/matriz-rbac'
import { abrirLote, entrar } from './apoio'

const PREFIXO = `Teste Sugestao ${Date.now()}`
const lotes: string[] = []
const nome = (quem: string) => `${PREFIXO} ${quem}`

test.beforeAll(async () => {
  const { config } = await import('dotenv')
  config({ path: '.env.local', quiet: true })
})
test.afterAll(() => limparDizimo(lotes, PREFIXO))

async function escolher(page: Page, quem: string) {
  const trocar = page.getByRole('button', { name: 'Trocar pessoa' })
  if (await trocar.isVisible()) await trocar.click()
  const conferiu = page.waitForResponse('**/aviso')
  await page.getByLabel('Nome ou código').fill(nome(quem))
  await page.keyboard.press('Enter')
  await conferiu
}

test('DIZ-003-R06: uma sugestão por vez, sem atrapalhar o registro', async ({ browser }) => {
  const api = await clienteDoPapel('pastoral_dizimo')
  const { data: eu } = await api.auth.getUser()
  const inscrever = async (quem: string, dados: object = {}) => {
    const { data, error } = await api.rpc('inscrever_dizimista', {
      p_dados: { nome: nome(quem), telefone: '21900000000', ...dados },
    })
    if (error) throw error
    return data[0].id as string
  }
  const rosa = await inscrever('Rosa')
  await deixarComoImportado(rosa, ['sem_telefone', 'possivel_repetido'], true)
  const niver = { nascimento_dia: 12, nascimento_mes: 1 }
  await deixarComoImportado(await inscrever('Bento', niver), ['ddd_presumido'])
  await inscrever('Davi', { ...niver, mirim: true })
  await deixarComoImportado(await inscrever('Lia', niver), ['possivel_repetido'])
  const cartao = await inscrever('Nair', { ...niver, mirim: true })
  await prepararCartao(cartao, 2026, eu.user!.id)

  const page = await entrar(browser, CONTA_DO_PAPEL.pastoral_dizimo)
  const erros: string[] = []
  page.on('console', (m) => m.type() === 'error' && erros.push(m.text()))
  const lote = await abrirLote(page, '2002-05-05', '9h')
  lotes.push(lote)
  const sugestoes = page.getByRole('group', { name: /^(Pergunte|Confira)/ })
  const valor = page.getByLabel('Valor')
  const salva = page.getByText('Informação salva no cadastro.')

  await escolher(page, 'Rosa')
  await expect(sugestoes).toHaveCount(1)
  const aniversario = page.getByRole('group', { name: 'Pergunte o aniversário' })
  await expect(aniversario).toBeVisible()
  await expect(valor).toBeFocused()
  await page.keyboard.type('50')
  await aniversario.getByLabel('Dia').fill('31')
  await aniversario.getByLabel('Mês').selectOption('fevereiro')
  await aniversario.getByRole('button', { name: 'Salvar no cadastro' }).click()
  await expect(page.getByText('Esta data não existe.')).toBeVisible()
  await aniversario.getByLabel('Mês').selectOption('janeiro')
  await aniversario.getByLabel('Dia').fill('12')
  // O Enter daqui salva a sugestão, e não a contribuição.
  await page.keyboard.press('Enter')
  await expect(salva).toBeVisible()
  await expect(sugestoes).toHaveCount(0)
  await expect(page.getByText(/^Registrado: /)).toHaveCount(0)
  await expect(valor).toHaveValue('50')
  await expect(valor).toBeFocused()

  // Agora só o telefone. Registra sem responder.
  await escolher(page, 'Rosa')
  await expect(sugestoes).toHaveCount(1)
  await expect(page.getByRole('group', { name: 'Pergunte o telefone' })).toBeVisible()
  await expect(valor).toBeFocused()
  await valor.fill('50')
  await page.keyboard.press('Tab')
  await page.keyboard.type('DH')
  await page.keyboard.press('Enter')
  await expect(page.getByText(/^Registrado: /)).toBeVisible()

  await escolher(page, 'Bento')
  await page.getByRole('button', { name: 'O número está certo' }).click()
  await expect(salva).toBeVisible()
  await escolher(page, 'Davi')
  await page.getByLabel('Nome do responsável').fill('Ana Teste')
  await page.keyboard.press('Enter')
  await expect(salva).toBeVisible()
  for (const quem of ['Bento', 'Davi', 'Lia']) {
    await escolher(page, quem)
    await expect(valor).toBeFocused()
    await expect(sugestoes, quem).toHaveCount(0)
  }

  // Falta o responsável, mas o cartão vem antes.
  await escolher(page, 'Nair')
  await expect(page.getByRole('button', { name: 'Entregue', exact: true })).toBeVisible()
  await expect(sugestoes).toHaveCount(0)

  // Quem abre o lote sem operar não escolhe ninguém, e a consulta não existe para ele.
  for (const papel of ['paroco', 'tesouraria', 'admin'] as const) {
    const outro = await entrar(browser, CONTA_DO_PAPEL[papel])
    expect((await outro.goto(`/dizimo/lotes/${lote}`))?.status(), papel).toBe(200)
    await expect(outro.getByLabel('Nome ou código')).toHaveCount(0)
    const aviso = await outro.request.get(`/dizimo/dizimistas/${rosa}/aviso`)
    expect(aviso.status(), papel).toBe(404)
    await outro.context().close()
  }
  expect(erros).toEqual([])
})
