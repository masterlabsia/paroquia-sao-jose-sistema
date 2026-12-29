import type { Page } from '@playwright/test'

import { SENHA_DEV } from '../setup/matriz-rbac'

export async function preencherLogin(page: Page, email: string, senha: string = SENHA_DEV) {
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha').fill(senha)
  await page.getByRole('button', { name: 'Entrar' }).click()
}

export function menu(page: Page) {
  return page.getByRole('navigation', { name: 'Navegação principal' })
}
