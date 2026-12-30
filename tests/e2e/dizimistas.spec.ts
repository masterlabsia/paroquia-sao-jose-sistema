import { expect, test } from '@playwright/test'

import { clienteDoPapel } from '../setup/clientes'
import { limparDizimo } from '../setup/limpeza-dizimo'
import { CONTA_DO_PAPEL } from '../setup/matriz-rbac'
import { entrar, menu, preencherLogin } from './apoio'

// Carimbo no nome: a base local pode ter gente de verdade, e a busca do teste
// só pode achar quem o teste criou.
// Prefixo próprio: a suíte de integração limpa o dela, e não pode levar este.
const PREFIXO = 'Teste Navegador'
const NOME = `${PREFIXO} Conceição ${Date.now()}`
const SEM_ACENTO = NOME.replace('Conceição', 'conceicao').toLowerCase()

test.describe('com inscrição', () => {
  test.beforeAll(async () => {
    const { config } = await import('dotenv')
    config({ path: '.env.local', quiet: true })
  })
  // Aqui dentro, e não no arquivo: os testes rodam em paralelo, e o que acabasse
  // primeiro apagaria a pessoa do outro.
  test.afterAll(() => limparDizimo([], PREFIXO))

  test('a Pastoral inscreve, busca, edita e acompanha o histórico', async ({ page }) => {
    await page.goto('/login')
    await preencherLogin(page, CONTA_DO_PAPEL.pastoral_dizimo)
    await expect(menu(page)).toBeVisible()
    await page.goto('/dizimo/dizimistas/novo')

    // Erro não apaga o que foi digitado, e leva ao campo.
    await page.getByLabel('Nome completo').fill(NOME)
    await page.getByRole('button', { name: 'Inscrever dizimista' }).click()
    await expect(page.getByText('Nada foi salvo ainda.')).toBeVisible()
    await expect(page.getByLabel('Nome completo')).toHaveValue(NOME)

    // M15: com nome e telefone, salva. M13: o código vem do sistema.
    await page.getByLabel('Telefone principal').fill('90000-0000')
    await page.getByRole('button', { name: 'Inscrever dizimista' }).click()
    await expect(page.getByText('Inscrição feita.')).toBeVisible()
    const codigo = await page.getByRole('status').locator('strong').innerText()
    // M16: a autoria aparece.
    await expect(
      page.getByText(/^Inscrito por .+ em \d{2}\/\d{2}\/\d{4} às \d{2}:\d{2}$/),
    ).toBeVisible()

    // O aviso é daquela gravação: recarregar não anuncia de novo.
    await expect(page).not.toHaveURL(/feito/)
    await page.reload()
    await expect(page.getByRole('heading', { name: NOME })).toBeVisible()
    await expect(page.getByText('Inscrição feita.')).toHaveCount(0)

    await page.getByRole('link', { name: 'Editar cadastro' }).click()
    await page.getByLabel('Dia', { exact: true }).fill('12')
    await page.getByLabel('Mês', { exact: true }).selectOption('maio')
    await page.getByLabel('Bairro').fill('Taquara')
    await page.getByLabel('Li o aviso para a pessoa').check()
    await page.getByRole('button', { name: 'Salvar cadastro' }).click()
    await expect(page.getByText('Cadastro salvo.')).toBeVisible()
    await expect(page.getByText('12 de maio', { exact: true })).toBeVisible()
    await expect(page.getByText(/^Alterou: .*endereço.*aniversário/)).toBeVisible()

    // M09: nome sem acento e código exato, e nada na URL.
    await page.goto('/dizimo/dizimistas')
    const busca = page.getByLabel('Nome ou código')
    await busca.fill(SEM_ACENTO)
    await expect(page.getByText('1 dizimista', { exact: true })).toBeVisible()
    await expect(page.getByText('Taquara · aniversário em 12 de maio')).toBeVisible()
    await busca.fill(codigo)
    await expect(page.getByText('1 dizimista', { exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: NOME })).toBeVisible()
    await expect(page).toHaveURL('/dizimo/dizimistas')

    // Homônimo: avisa com o código antes de criar outro, sem impedir.
    await page.goto('/dizimo/dizimistas/novo')
    await page.getByLabel('Nome completo').fill(NOME)
    await page.getByLabel('Telefone principal').focus()
    await expect(page.getByText('Confira se a pessoa já está inscrita:')).toBeVisible()
    await expect(page.getByRole('link', { name: `${codigo} · ${NOME}` })).toBeVisible()
  })
})

// Prefixo próprio: a limpeza de um teste não pode levar a pessoa do outro.
test.describe('com cadastro para a Administração', () => {
  const PREFIXO_ADMIN = 'Teste Administração'
  test.afterAll(() => limparDizimo([], PREFIXO_ADMIN))

  test('a Administração edita o cadastro', async ({ browser }) => {
    const { config } = await import('dotenv')
    config({ path: '.env.local', quiet: true })
    const pastoral = await clienteDoPapel('pastoral_dizimo')
    const { data, error } = await pastoral.rpc('inscrever_dizimista', {
      p_dados: { nome: `${PREFIXO_ADMIN} Editado ${Date.now()}`, telefone: '21900000000' },
    })
    if (error) throw error

    const page = await entrar(browser, CONTA_DO_PAPEL.admin)
    await page.goto(`/dizimo/dizimistas/${data[0].id}`)
    await page.getByRole('link', { name: 'Editar cadastro' }).click()
    await page.getByLabel('Bairro').fill('Taquara')
    await page.getByRole('button', { name: 'Salvar cadastro' }).click()
    await expect(page.getByText('Cadastro salvo.')).toBeVisible()
    await expect(page.getByText(/^Alterou: .*endereço/)).toBeVisible()
    await page.context().close()
  })
})

test('o pároco lê e não altera; a Tesouraria não abre cadastro', async ({ browser }) => {
  const paroco = await entrar(browser, CONTA_DO_PAPEL.paroco)
  expect((await paroco.goto('/dizimo/dizimistas'))?.status()).toBe(200)
  await expect(paroco.getByRole('link', { name: 'Inscrever dizimista' })).toHaveCount(0)
  expect((await paroco.goto('/dizimo/dizimistas/novo'))?.status()).toBe(404)

  const tesouraria = await entrar(browser, CONTA_DO_PAPEL.tesouraria)
  expect((await tesouraria.goto('/dizimo/dizimistas'))?.status()).toBe(404)
})
