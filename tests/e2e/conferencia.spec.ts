import { expect, test } from '@playwright/test'

import { limparDizimo } from '../setup/limpeza-dizimo'
import { CONTA_DO_PAPEL, CONTA_PASTORAL_2 } from '../setup/matriz-rbac'
import { abrirLote, entrar } from './apoio'

// Domingo de 2002, só deste arquivo.
const DOMINGO = '2002-05-05'
const PREFIXO = 'Teste Conferência na Mesa'
const lotes: string[] = []

test.beforeAll(async () => {
  const { config } = await import('dotenv')
  config({ path: '.env.local', quiet: true })
})
test.afterAll(() => limparDizimo(lotes, PREFIXO))

test('DIZ-004-R01 e R08: só quem abriu fecha; sozinho, o lote ganha a marca', async ({
  browser,
}) => {
  const [rosa, joao] = await Promise.all([
    entrar(browser, CONTA_DO_PAPEL.pastoral_dizimo),
    entrar(browser, CONTA_PASTORAL_2),
  ])
  const lote = await abrirLote(rosa, DOMINGO, '7h')
  lotes.push(lote)

  await joao.goto(`/dizimo/lotes/${lote}`)
  await expect(
    joao.getByText('Aberto por Rita Camargo. Só quem abriu fecha este lote.'),
  ).toBeVisible()
  await expect(joao.getByRole('heading', { name: 'Registrar contribuição' })).toBeVisible()
  await expect(joao.getByRole('button', { name: 'Fechar lote' })).toHaveCount(0)

  await rosa.getByRole('button', { name: 'Fechar lote' }).click()
  await rosa.getByLabel('Dinheiro contado').fill('0')
  await rosa.getByRole('dialog').getByRole('button', { name: 'Fechar lote' }).click()
  await expect(rosa.getByText('Fechado', { exact: true })).toBeVisible()
  await expect(rosa.getByText('Sem segunda conferência')).toBeVisible()
  await expect(joao.getByText('Sem segunda conferência')).toBeVisible({ timeout: 10_000 })

  await joao.goto('/dizimo/lotes?mes=2002-05')
  await expect(joao.getByRole('row', { name: /Missa de domingo, 7h/ })).toContainText(
    'Sem segunda conferência',
  )
})
