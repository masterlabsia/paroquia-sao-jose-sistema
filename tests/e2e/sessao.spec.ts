import { expect, test, type Page } from '@playwright/test'

import { COOKIE_ATIVIDADE, LIMITE_INATIVIDADE_MS } from '@/lib/auth/inatividade'

import { CONTA_DO_PAPEL } from '../setup/matriz-rbac'
import { menu, preencherLogin } from './apoio'

test('anônimo em rota protegida vai ao login e volta para onde queria ir', async ({ page }) => {
  await page.goto('/financeiro')
  await expect(page).toHaveURL('/login?proximo=%2Ffinanceiro')

  await preencherLogin(page, CONTA_DO_PAPEL.tesouraria)

  await expect(page).toHaveURL('/financeiro')
  await expect(menu(page)).toBeVisible()
})

test('senha errada e conta inexistente dão a mesma mensagem', async ({ page }) => {
  // Mensagens diferentes fariam do login um oráculo de quem tem conta.
  for (const email of [CONTA_DO_PAPEL.paroco, 'ninguem@psj.local']) {
    await page.goto('/login')
    await preencherLogin(page, email, 'senha-errada')
    await expect(page.getByText('E-mail ou senha incorretos.')).toBeVisible()
    await expect(page).toHaveURL('/login')
  }
})

test('proximo externo é ignorado', async ({ page, baseURL }) => {
  await page.goto('/login?proximo=//example.com')
  await preencherLogin(page, CONTA_DO_PAPEL.paroco)

  await expect(menu(page)).toBeVisible()
  expect(new URL(page.url()).origin).toBe(baseURL)
})

// O navegador lê `/\` como `//`.
test('proximo com barra invertida é ignorado', async ({ page, baseURL }) => {
  // Nada sai para a rede: o destino externo é respondido aqui.
  await page.route('**://example.com/**', (rota) => rota.fulfill({ body: 'externo' }))
  await page.goto(`/login?proximo=${encodeURIComponent('/\\example.com')}`)
  await preencherLogin(page, CONTA_DO_PAPEL.paroco)

  await page.waitForURL((url) => url.pathname !== '/login')
  expect(new URL(page.url()).origin).toBe(baseURL)
})

async function entrarComCarimboVencido(page: Page, baseURL: string) {
  await page.goto('/login')
  await preencherLogin(page, CONTA_DO_PAPEL.tesouraria)
  await expect(menu(page)).toBeVisible()
  await page.context().addCookies([
    {
      name: COOKIE_ATIVIDADE,
      value: String(Date.now() - LIMITE_INATIVIDADE_MS - 1000),
      url: baseURL,
    },
  ])
}

test('inatividade não expulsa de módulo comum', async ({ page, baseURL }) => {
  await entrarComCarimboVencido(page, baseURL!)
  await page.goto('/membros')
  await expect(page).toHaveURL('/membros')
})

test('inatividade exige novo login em módulo sensível', async ({ page, baseURL }) => {
  await entrarComCarimboVencido(page, baseURL!)
  await page.goto('/financeiro')
  await expect(page.getByText('Sua sessão expirou por inatividade.')).toBeVisible()

  // Insistir não pode funcionar: a sessão acabou, não só esta navegação.
  await page.goto('/financeiro')
  await expect(page).toHaveURL('/login?proximo=%2Ffinanceiro')

  await preencherLogin(page, CONTA_DO_PAPEL.tesouraria)
  await expect(page).toHaveURL('/financeiro')
})

test('o carimbo de atividade sobrevive a fechar o navegador', async ({ page, context }) => {
  await page.goto('/login')
  await preencherLogin(page, CONTA_DO_PAPEL.tesouraria)
  await expect(menu(page)).toBeVisible()

  const carimbo = (await context.cookies()).find((c) => c.name === COOKIE_ATIVIDADE)
  // `expires` -1 é cookie de sessão do navegador.
  expect(carimbo?.expires).toBeGreaterThan(Date.now() / 1000)
})
