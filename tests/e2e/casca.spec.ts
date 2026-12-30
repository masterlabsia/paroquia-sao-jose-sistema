import { expect, test } from '@playwright/test'

import { CONTA_DO_PAPEL } from '../setup/matriz-rbac'
import { menu, preencherLogin } from './apoio'

test('o tema escolhido vem pronto do servidor', async ({ page }) => {
  await page.goto('/login')
  await preencherLogin(page, CONTA_DO_PAPEL.pastoral_dizimo)
  const chave = menu(page).getByRole('switch', { name: 'Modo escuro' })
  await expect(chave).not.toBeChecked()
  await chave.click()
  await expect(chave).toBeChecked()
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

test('o menu recolhido continua completo e é lembrado ao recarregar', async ({ page }) => {
  await page.goto('/login')
  await preencherLogin(page, CONTA_DO_PAPEL.secretaria)

  await menu(page).getByRole('button', { name: 'Recolher menu' }).click()
  await page.reload()

  await expect(menu(page).getByRole('button', { name: 'Expandir menu' })).toBeVisible()
  await expect(menu(page).getByRole('switch', { name: 'Modo escuro' })).toBeVisible()
  await expect(menu(page).getByRole('button', { name: 'Sair' })).toBeVisible()

  await menu(page).getByRole('link', { name: 'Dízimo', exact: true }).hover()
  await expect(page.getByRole('tooltip')).toHaveText('Dízimo')

  // A lupa abre o menu já com o cursor no campo.
  await menu(page).getByRole('button', { name: 'Buscar no menu' }).click()
  await expect(menu(page).getByRole('searchbox', { name: 'Buscar no menu' })).toBeFocused()
})

test('a busca do menu acha sem acento e se limpa ao navegar', async ({ page }) => {
  await page.goto('/login')
  await preencherLogin(page, CONTA_DO_PAPEL.secretaria)

  const busca = menu(page).getByRole('searchbox', { name: 'Buscar no menu' })
  const dizimo = menu(page).getByRole('link', { name: 'Dízimo', exact: true })
  const membros = menu(page).getByRole('link', { name: 'Membros', exact: true })

  await busca.fill('tesouraria')
  await expect(menu(page).getByRole('status')).toContainText('Nenhuma tela com esse nome')

  await busca.fill('dizi')
  await expect(membros).toHaveCount(0)
  await dizimo.click()

  await expect(page).toHaveURL('/dizimo')
  await expect(busca).toHaveValue('')
  await expect(membros).toBeVisible()
})
