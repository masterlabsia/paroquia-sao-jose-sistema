import { expect, test } from '@playwright/test'

import type { PapelSistema } from '@/lib/auth/papeis'

import { apagarLotesVazios } from '../setup/limpeza-dizimo'
import { CONTA_DO_PAPEL } from '../setup/matriz-rbac'
import { entrar } from './apoio'

// A grade tem cinco missas por semana, e só uma pode estar na primeira hora:
// em qualquer dia há missa na lista, a menos que alguém já tenha aberto todas.

const lotes: string[] = []
test.beforeAll(async () => {
  const { config } = await import('dotenv')
  config({ path: '.env.local', quiet: true })
})
// Só o lote, e não `limparDizimo`: ela desliga a chave da Secretaria, que
// `mesa.spec.ts` pode estar usando.
test.afterEach(() => apagarLotesVazios(lotes.splice(0)))

test('DIZ-001-R12: a Pastoral abre o lote da missa que faltava, e a linha some', async ({
  browser,
}) => {
  const page = await entrar(browser, CONTA_DO_PAPEL.pastoral_dizimo)
  await page.goto('/dizimo')
  const secao = page.getByRole('region', { name: 'Missas sem lote' })
  const linha = secao.getByRole('listitem').first()
  const frase = (await linha.getByText(/: nenhum lote$/).textContent())!
  expect(frase).toMatch(/^(Sábado, (16|18)h|Domingo, (7|9|18)h): nenhum lote$/)
  const missa = frase.replace(': nenhum lote', '')

  await linha.getByRole('link', { name: /^Abrir lote/ }).click()
  await expect(page.getByLabel('Data da missa')).toHaveValue(/^20\d{2}-\d{2}-\d{2}$/)
  await expect(page.getByLabel('Horário', { exact: true }).locator('option:checked')).toHaveText(
    missa.split(', ')[1]!,
  )
  await page.getByRole('button', { name: 'Abrir lote' }).click()
  await page.waitForURL(/\/dizimo\/lotes\/[0-9a-f-]{36}$/)
  lotes.push(page.url().split('/').at(-1)!)
  await expect(
    page.getByRole('heading', { name: `Missa de ${missa[0]!.toLowerCase()}${missa.slice(1)}` }),
  ).toBeVisible()

  await page.goto('/dizimo')
  await expect(page.getByRole('heading', { name: 'Lotes abertos' })).toBeVisible()
  await expect(page.getByText(frase, { exact: true })).toHaveCount(0)

  // Endereço adulterado: a tela abre como se nada tivesse vindo.
  await page.goto('/dizimo/lotes/novo')
  const padrao = await page.getByLabel('Data', { exact: false }).first().inputValue()
  await page.goto('/dizimo/lotes/novo?data=2027-02-31&horario=99:99')
  await expect(page.getByLabel('Data da missa')).toHaveValue(padrao)
  await page.context().close()
})

test('DIZ-001-R12: quem lê todos os lotes vê, sem o link; Secretaria e Conselho não veem', async ({
  browser,
}) => {
  const conferir = async (papel: PapelSistema, ve: boolean) => {
    const page = await entrar(browser, CONTA_DO_PAPEL[papel])
    await page.goto('/dizimo')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const secao = page.getByRole('region', { name: 'Missas sem lote' })
    await expect(secao, papel).toHaveCount(ve ? 1 : 0)
    if (ve) {
      await expect(secao.getByText(/: nenhum lote$/).first()).toBeVisible()
      await expect(secao.getByRole('link'), papel).toHaveCount(0)
    }
    await page.context().close()
  }
  await Promise.all([
    conferir('paroco', true),
    conferir('tesouraria', true),
    conferir('admin', true),
    conferir('secretaria', false),
    conferir('conselho_economico', false),
  ])
})
