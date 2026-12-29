import { expect, test, type Page } from '@playwright/test'

import { limparDizimo } from '../setup/limpeza-dizimo'
import { CONTA_DO_PAPEL } from '../setup/matriz-rbac'
import { abrirLote, entrar } from './apoio'

const PREFIXO = 'Teste Recibo'
const NOME = `${PREFIXO} Joana ${Date.now()}`
const lotes: string[] = []

test.beforeAll(async () => {
  const { config } = await import('dotenv')
  config({ path: '.env.local', quiet: true })
})
test.afterAll(() => limparDizimo(lotes, PREFIXO))

/** Anota o que iria para a impressora, inclusive a partir do quadro invisível. */
async function vigiarImpressora(page: Page) {
  const impressos: string[] = []
  await page.context().exposeFunction('anotarImpressao', (caminho: string) => {
    impressos.push(caminho)
  })
  await page.context().addInitScript(() => {
    window.print = () =>
      (window as unknown as { anotarImpressao: (c: string) => void }).anotarImpressao(
        window.location.pathname,
      )
  })
  await page.reload()
  return impressos
}

test('recibo ao salvar, 2ª via, cancelamento, entrega e extrato', async ({ browser }) => {
  const [mesa, paroco] = await Promise.all([
    entrar(browser, CONTA_DO_PAPEL.pastoral_dizimo),
    entrar(browser, CONTA_DO_PAPEL.paroco),
  ])
  const impressos = await vigiarImpressora(mesa)
  const lote = await abrirLote(mesa, '2002-03-03', '9h')
  lotes.push(lote)

  // M06: recibo e cupom ao salvar, dois meses de uma vez, sem sair da mesa.
  await mesa.getByRole('link', { name: 'Inscrever nova pessoa' }).click()
  await mesa.getByLabel('Nome completo').fill(NOME)
  await mesa.getByLabel('Telefone principal').fill('90000-0000')
  await mesa.getByRole('button', { name: 'Inscrever e contribuir' }).click()
  await mesa.getByLabel('Valor').fill('50')
  await mesa.getByLabel('Forma').selectOption('dinheiro')
  await mesa.getByLabel('Quantos meses').selectOption('2')
  await mesa.getByLabel('Recibo', { exact: true }).selectOption('cupom')
  await mesa.getByRole('button', { name: 'Registrar', exact: true }).click()
  await expect(mesa.getByText(/^Registrado: .*R\$\s100,00\.$/)).toBeVisible()
  await expect.poll(() => impressos.length).toBe(1)
  await expect(mesa.getByLabel('Nome ou código')).toBeFocused()
  const devolucao = impressos[0]!

  // M18: código no recibo. O cupom vai para a urna, então sai sem valor.
  const folha = mesa.locator('[data-recibo]')
  const cupom = mesa.getByRole('region', { name: 'Cupom da procissão' })
  await mesa.goto(devolucao)
  await expect(folha).toContainText('Comprovante interno, sem valor fiscal')
  await expect(folha).toContainText('abril de 2002')
  await expect(folha).toContainText('100,00')
  await expect(cupom).toContainText(NOME)
  await expect(cupom).toContainText(/Código \d+/)
  await expect(cupom).not.toContainText('R$')

  await mesa.getByRole('button', { name: 'Imprimir 2ª via' }).click()
  await expect.poll(() => impressos.length).toBe(2)
  expect(impressos[1]).not.toBe(devolucao)
  await mesa.goto(impressos[1]!)
  await expect(folha).toContainText(/2ª via do nº \d+/)

  // A escolha fica como na última vez; e dá para salvar sem recibo.
  await mesa.goto(`/dizimo/lotes/${lote}`)
  const registrar = async (valor: string) => {
    await mesa.getByLabel('Nome ou código').fill(NOME)
    await mesa.keyboard.press('Enter')
    await mesa.getByLabel('Valor').fill(valor)
    await mesa.getByLabel('Forma').selectOption('dinheiro')
  }
  await registrar('30')
  await expect(mesa.getByLabel('Recibo', { exact: true })).toHaveValue('cupom')
  await mesa.getByLabel('Recibo', { exact: true }).selectOption('nao')
  await mesa.getByRole('button', { name: 'Registrar', exact: true }).click()
  await expect(mesa.getByText(/^Registrado: .*R\$\s30,00\.$/)).toBeVisible()
  expect(impressos).toHaveLength(2)

  // Depois, pela lista. Pedir de novo leva ao recibo que já saiu.
  const linha = mesa.getByRole('row').filter({ hasText: '30,00' })
  await linha.getByRole('button', { name: /^Recibo/ }).click()
  await expect.poll(() => impressos.length).toBe(3)
  await linha.getByRole('button', { name: /^Recibo/ }).click()
  await mesa.waitForURL(`**${impressos[2]}`)
  expect(impressos).toHaveLength(3)

  // Estorno de um dos meses cancela o recibo, e não há 2ª via dele.
  await mesa.goto(`/dizimo/lotes/${lote}`)
  await mesa
    .getByRole('row')
    .filter({ hasText: 'abril de 2002' })
    .getByRole('button', { name: /Estornar/ })
    .click()
  await mesa.getByLabel('Motivo').fill('registrada por engano')
  await mesa.getByRole('button', { name: 'Estornar contribuição' }).click()
  await expect(mesa.getByText('Estornado', { exact: true })).toBeVisible()
  await mesa.goto(devolucao)
  await expect(folha).toContainText('Cancelado')
  await expect(cupom).toHaveCount(0)
  await expect(mesa.getByRole('button', { name: 'Imprimir 2ª via' })).toHaveCount(0)

  // M29: a entrega só aparece com o lote fechado, e leva o dinheiro contado.
  await mesa.goto(`/dizimo/lotes/${lote}`)
  const entregar = mesa.getByRole('button', { name: 'Imprimir recibo de entrega' })
  await expect(mesa.getByRole('button', { name: 'Imprimir extrato do lote' })).toBeVisible()
  await expect(entregar).toHaveCount(0)
  await mesa.getByRole('button', { name: 'Fechar lote' }).click()
  await mesa.getByLabel('Dinheiro contado').fill('80')
  await mesa.getByRole('dialog').getByRole('button', { name: 'Fechar lote' }).click()
  await entregar.click()
  await expect.poll(() => impressos.length).toBe(4)
  await expect(mesa.getByRole('link', { name: 'Ver recibo de entrega' })).toBeVisible()
  const entrega = impressos[3]!

  await mesa.getByRole('button', { name: 'Imprimir extrato do lote' }).click()
  await expect.poll(() => impressos.length).toBe(5)
  const extrato = impressos[4]!
  await mesa.goto(entrega)
  await expect(folha).toContainText('oitenta reais')
  await expect(folha).toContainText('Nome e assinatura de quem recebeu')

  // Seção 7: o pároco lê o extrato, sem nomes, e não o recibo da pessoa.
  await paroco.goto(extrato)
  await expect(paroco.locator('[data-recibo]')).toContainText('80,00')
  await expect(paroco.locator('[data-recibo]')).not.toContainText(PREFIXO)
  for (const caminho of [devolucao, entrega]) {
    expect((await paroco.goto(caminho))?.status(), caminho).toBe(404)
  }
  await paroco.goto(`/dizimo/lotes/${lote}`)
  await expect(paroco.getByRole('button', { name: 'Imprimir extrato do lote' })).toBeVisible()
  await expect(paroco.getByRole('button', { name: /^Recibo/ })).toHaveCount(0)

  // A ficha mostra as contribuições; o recibo dela é só da Pastoral.
  await mesa.goto('/dizimo/dizimistas')
  await mesa.getByRole('searchbox').fill(NOME)
  await mesa.getByRole('link', { name: NOME }).click()
  await expect(mesa.getByRole('heading', { name: 'Contribuições' })).toBeVisible()
  await expect(mesa.getByRole('button', { name: /^Recibo de/ })).toHaveCount(2)
  await paroco.goto(new URL(mesa.url()).pathname)
  await expect(paroco.getByRole('heading', { name: 'Contribuições' })).toBeVisible()
  await expect(paroco.getByRole('button', { name: /^Recibo de/ })).toHaveCount(0)
})
