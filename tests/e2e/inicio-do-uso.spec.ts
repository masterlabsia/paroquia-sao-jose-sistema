import { expect, test } from '@playwright/test'

import { hojeNaParoquia } from '@/lib/hoje'
import { competenciaDe, nomeDaCompetencia } from '@/modules/dizimo/dominio/competencia'

import { clienteDoPapel } from '../setup/clientes'
import { CONTA_DO_PAPEL } from '../setup/matriz-rbac'
import { entrar } from './apoio'

const ROTA = '/admin/paroquia'
const MES = nomeDaCompetencia(competenciaDe(hojeNaParoquia()))
let antes: string | null = null

async function gravar(mes: string | null) {
  const api = await clienteDoPapel('paroco')
  const { error } = await api
    .from('paroquia')
    .update({ dizimo_inicio_do_uso: mes })
    .not('id', 'is', null)
  if (error) throw error
}

test.beforeAll(async () => {
  const { config } = await import('dotenv')
  config({ path: '.env.local', quiet: true })
  const api = await clienteDoPapel('paroco')
  const { data, error } = await api.from('paroquia').select('dizimo_inicio_do_uso').single()
  if (error) throw error
  antes = data.dizimo_inicio_do_uso
  await gravar(null)
})
// É o banco de quem desenvolve: devolve o que havia.
test.afterAll(() => gravar(antes))

test('DIZ-003-R01: o Pároco informa o mês, a Administração vê, e os demais não abrem', async ({
  browser,
}) => {
  const paroco = await entrar(browser, CONTA_DO_PAPEL.paroco)
  await paroco.goto(ROTA)
  const campo = paroco.getByLabel('Mês de início')
  const salvar = paroco.getByRole('button', { name: 'Salvar mês de início' })
  await expect(paroco.getByText(/^Ainda não informado\./)).toBeVisible()
  await salvar.click()
  await expect(paroco.getByText('Escolha o mês.')).toBeVisible()
  await campo.selectOption(MES)
  await salvar.click()
  await expect(paroco.getByText('Salvo.', { exact: true })).toBeVisible()
  await expect(paroco.getByText(/^Ainda não informado\./)).toHaveCount(0)
  await expect(campo.locator('option:checked')).toHaveText(MES)

  const admin = await entrar(browser, CONTA_DO_PAPEL.admin)
  await admin.goto(ROTA)
  await expect(admin.getByLabel('Mês de início').locator('option:checked')).toHaveText(MES)

  for (const papel of ['pastoral_dizimo', 'secretaria', 'conselho_economico'] as const) {
    const page = await entrar(browser, CONTA_DO_PAPEL[papel])
    expect((await page.goto(ROTA))?.status(), papel).toBe(404)
    await page.context().close()
  }
})
