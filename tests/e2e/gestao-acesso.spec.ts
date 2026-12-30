import { expect, test, type Browser } from '@playwright/test'

import { CONTA_ACESSO, CONTA_DO_PAPEL } from '../setup/matriz-rbac'
import { menu, preencherLogin } from './apoio'

const NOME = 'Clara Menezes'

async function entrarComo(browser: Browser, email: string) {
  const page = await (await browser.newContext()).newPage()
  await page.goto('/login')
  await preencherLogin(page, email)
  await expect(menu(page)).toBeVisible()
  return page
}

test('admin pede ou registra a autorização, pároco aprova e retira, e o acesso da pessoa acompanha', async ({
  browser,
}) => {
  test.setTimeout(120_000)
  const paroco = await entrarComo(browser, CONTA_DO_PAPEL.paroco)
  await paroco.goto('/admin/usuarios')
  await paroco.getByRole('link', { name: `Ver acesso de ${NOME}` }).click()
  await expect(paroco.getByRole('heading', { level: 1, name: NOME })).toBeVisible()
  const ficha = new URL(paroco.url()).pathname
  // O pároco não pede: a caixa de papel novo fica bloqueada para ele.
  await expect(paroco.getByRole('checkbox', { name: 'Tesouraria' })).toBeDisabled()

  const admin = await entrarComo(browser, CONTA_DO_PAPEL.admin)
  await admin.goto(ficha)
  await admin.getByRole('checkbox', { name: 'Cantina' }).check()
  await expect(admin.getByText('Com as mudanças:')).toBeVisible()
  await admin.getByRole('button', { name: 'Pedir aprovação: Cantina' }).click()
  await expect(admin.getByText('Pedido enviado.')).toBeVisible()
  await expect(admin.getByRole('checkbox', { name: 'Cantina' })).toBeDisabled()
  await expect(admin.getByRole('button', { name: /^Aprovar/ })).toHaveCount(0)

  // Pedido não é acesso.
  const pessoa = await entrarComo(browser, CONTA_ACESSO)
  expect((await pessoa.goto('/financeiro'))?.status()).toBe(404)

  await paroco.reload()
  await paroco.getByRole('button', { name: `Aprovar Cantina para ${NOME}` }).click()
  await expect(paroco.getByText('Acesso aprovado.')).toBeVisible()
  expect((await pessoa.goto('/financeiro'))?.status()).toBe(200)

  await paroco.getByRole('checkbox', { name: 'Cantina' }).uncheck()
  await paroco.getByRole('button', { name: 'Retirar acesso: Cantina…' }).click()
  const modal = paroco.getByRole('dialog')
  await expect(modal.getByRole('button', { name: 'Retirar acesso' })).toBeDisabled()
  await modal.getByLabel('Motivo').fill('fim do teste automatizado')
  await modal.getByRole('button', { name: 'Retirar acesso' }).click()
  await expect(modal).toHaveCount(0)
  await expect(paroco.getByRole('checkbox', { name: 'Cantina' })).not.toBeChecked()
  expect((await pessoa.goto('/financeiro'))?.status()).toBe(404)

  // A outra via: a administração aprova, documentando que o pároco autorizou.
  await admin.reload()
  await admin.getByRole('checkbox', { name: 'Pároco' }).check()
  await expect(admin.getByRole('button', { name: 'Pedir aprovação: Pároco' })).toBeVisible()
  await expect(admin.getByRole('button', { name: 'O pároco já autorizou…' })).toHaveCount(0)
  await admin.getByRole('checkbox', { name: 'Pároco' }).uncheck()

  await admin.getByRole('checkbox', { name: 'Cantina' }).check()
  await admin.getByRole('button', { name: 'O pároco já autorizou…' }).click()
  const registro = admin.getByRole('dialog')
  const aprovar = registro.getByRole('button', { name: 'Aprovar acesso' })
  await expect(aprovar).toBeDisabled()
  await registro.getByLabel('Dia em que o pároco autorizou').fill('2026-01-05')
  await expect(aprovar).toBeDisabled()
  await registro.getByLabel('Como ele autorizou').fill('por telefone, no teste automatizado')
  await aprovar.click()
  await expect(admin.getByText('Acesso aprovado.')).toBeVisible()
  await expect(registro).toHaveCount(0)
  expect((await pessoa.goto('/financeiro'))?.status()).toBe(200)

  // O pároco vê o que foi declarado em nome dele, e pode retirar.
  await paroco.reload()
  await expect(
    paroco.getByText('autorizado em 05/01/2026. por telefone, no teste automatizado'),
  ).toBeVisible()
  await expect(paroco.getByText('Registrado por Administrador do Sistema')).toBeVisible()
  await paroco.getByRole('checkbox', { name: 'Cantina' }).uncheck()
  await paroco.getByRole('button', { name: 'Retirar acesso: Cantina…' }).click()
  await modal.getByLabel('Motivo').fill('fim do teste automatizado')
  await modal.getByRole('button', { name: 'Retirar acesso' }).click()
  await expect(modal).toHaveCount(0)
  expect((await pessoa.goto('/financeiro'))?.status()).toBe(404)
})

test('Conselho Econômico entra em Administração, mas não na gestão de usuários', async ({
  page,
}) => {
  await page.goto('/login')
  await preencherLogin(page, CONTA_DO_PAPEL.conselho_economico)
  await expect(menu(page)).toBeVisible()
  await page.goto('/admin')
  await expect(page.getByRole('link', { name: 'Usuários e acessos' })).toHaveCount(0)
  expect((await page.goto('/admin/usuarios'))?.status()).toBe(404)
})
