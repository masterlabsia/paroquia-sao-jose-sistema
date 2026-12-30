import { expect, test } from '@playwright/test'

import { CONTA_DO_PAPEL } from '../setup/matriz-rbac'
import { menu, preencherLogin } from './apoio'

test('o tema escolhido vem pronto do servidor', async ({ page }) => {
  await page.goto('/login')
  await preencherLogin(page, CONTA_DO_PAPEL.pastoral_dizimo)
  await menu(page).getByRole('button', { name: 'Usar tema escuro' }).click()
  await expect(menu(page).getByRole('button', { name: 'Usar tema claro' })).toBeVisible()
  await expect(page.locator('html')).toHaveClass(/\bdark\b/)

  // No HTML da resposta, não só depois do JavaScript: senão a tela pisca branca.
  const html = await (await page.request.get('/')).text()
  expect(html).toMatch(/<html[^>]*class="[^"]*\bdark\b/)
})

test('nem a tela de login vai para buscador', async ({ page }) => {
  await page.goto('/login')
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/)
})

test('no celular o menu é uma gaveta que fecha ao navegar', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 })
  await page.goto('/login')
  await preencherLogin(page, CONTA_DO_PAPEL.secretaria)

  await page.getByRole('button', { name: 'Menu' }).click()
  await menu(page).getByRole('link', { name: 'Membros', exact: true }).click()

  await expect(page).toHaveURL('/membros')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  expect(sobra).toBeLessThanOrEqual(0)
})
