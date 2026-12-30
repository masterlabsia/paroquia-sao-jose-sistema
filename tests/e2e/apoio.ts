import { expect, type Browser, type Page } from '@playwright/test'

import { SENHA_DEV } from '../setup/matriz-rbac'

export async function preencherLogin(page: Page, email: string, senha: string = SENHA_DEV) {
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha').fill(senha)
  await page.getByRole('button', { name: 'Entrar' }).click()
}

export function menu(page: Page) {
  return page.getByRole('navigation', { name: 'Navegação principal' })
}

export async function entrar(browser: Browser, email: string) {
  const page = await (await browser.newContext()).newPage()
  await page.goto('/login')
  await preencherLogin(page, email)
  await expect(menu(page)).toBeVisible()
  return page
}

export async function abrirLote(page: Page, domingo: string, horario: string) {
  await page.goto('/dizimo/lotes/novo')
  // De novo até as missas do domingo aparecerem: a lista só acompanha a data
  // depois de o React assumir a página.
  await expect(async () => {
    await page.getByLabel('Data da missa').fill('')
    await page.getByLabel('Data da missa').fill(domingo)
    await page.getByLabel('Horário', { exact: true }).selectOption(horario, { timeout: 1000 })
  }).toPass()
  await page.getByRole('button', { name: 'Abrir lote' }).click()
  await page.waitForURL(/\/dizimo\/lotes\/[0-9a-f-]{36}$/)
  return page.url().split('/').at(-1)!
}

/** Anota o que iria para a impressora, inclusive a partir do quadro invisível. */
export async function vigiarImpressora(page: Page) {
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
