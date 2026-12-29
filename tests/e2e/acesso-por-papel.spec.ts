import { expect, test, type Page } from '@playwright/test'

import type { PapelSistema } from '@/lib/auth/papeis'
import { MODULOS } from '@/modules/registro'

import {
  CONTA_DO_PAPEL,
  CONTA_SEM_PAPEL,
  MODULOS_POR_PAPEL,
  TODOS_OS_PAPEIS,
} from '../setup/matriz-rbac'
import { menu, preencherLogin } from './apoio'

// O esperado vem da matriz do PRD §6, não do manifesto: do manifesto saem só a
// rota e o rótulo. Senão o teste compararia o código com ele mesmo.
async function conferirAcesso(page: Page, papel: PapelSistema | null) {
  for (const modulo of MODULOS) {
    const permitido = papel !== null && MODULOS_POR_PAPEL[modulo.id].includes(papel)

    await test.step(`${modulo.rota}: ${permitido ? 'abre' : '404'}`, async () => {
      const link = menu(page).getByRole('link', { name: modulo.rotulo, exact: true })
      await expect(link).toHaveCount(permitido ? 1 : 0)

      // Pela URL direta: esconder o item do menu não é controle de acesso.
      const resposta = await page.goto(modulo.rota)
      expect(resposta?.status()).toBe(permitido ? 200 : 404)
      await expect(page).toHaveURL(modulo.rota)
      await expect(page.getByRole('heading', { name: 'Página não encontrada' })).toHaveCount(
        permitido ? 0 : 1,
      )
    })
  }
}

for (const papel of TODOS_OS_PAPEIS) {
  test(`${papel} acessa só os módulos da matriz`, async ({ page }) => {
    await page.goto('/login')
    await preencherLogin(page, CONTA_DO_PAPEL[papel])
    await expect(menu(page)).toBeVisible()

    await conferirAcesso(page, papel)
  })
}

test('conta sem papel não acessa módulo nenhum, e Sair encerra a sessão', async ({ page }) => {
  await page.goto('/login')
  await preencherLogin(page, CONTA_SEM_PAPEL)
  await expect(menu(page).getByText('Sem papel atribuído')).toBeVisible()

  await conferirAcesso(page, null)

  // O logout fica aqui porque `signOut()` derruba TODAS as sessões da conta, e
  // esta é a única que nenhum outro teste em paralelo usa.
  await menu(page).getByRole('button', { name: 'Sair' }).click()
  await expect(page).toHaveURL('/login')
  await page.goto('/')
  await expect(page).toHaveURL('/login?proximo=%2F')
})
