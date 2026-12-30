import { execFileSync } from 'node:child_process'

import { expect, test, type Page } from '@playwright/test'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

import { SENHA_DEV } from '../setup/matriz-rbac'
import { entrar, menu, preencherLogin } from './apoio'

const SENHA_NOVA = 'girassol azul da praça'

let supabase: SupabaseClient
let caixaDeEntrada: string
let id: string
let email: string

// A chave de administração vem da CLI, que só conhece o banco local. A do
// `.env.local` pode ser a da nuvem: nunca use em teste.
test.beforeAll(async () => {
  const local = JSON.parse(
    execFileSync('npx', ['supabase', 'status', '-o', 'json'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }),
  )
  expect(local.API_URL).toMatch(/^http:\/\/(127\.0\.0\.1|localhost):/)
  supabase = createClient(local.API_URL, local.SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  })
  caixaDeEntrada = local.MAILPIT_URL ?? local.INBUCKET_URL

  // Uma conta só deste teste: trocar a senha de uma do seed quebraria os outros.
  email = `conta-${Date.now()}@psj.local`
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password: SENHA_DEV,
    email_confirm: true,
    user_metadata: { nome: 'Conta Descartável' },
  })
  expect(error).toBeNull()
  id = data.user!.id
})

test.afterAll(async () => {
  if (id) await supabase.auth.admin.deleteUser(id)
})

async function linkDeConfirmacao(page: Page, para: string): Promise<string> {
  let link: string | undefined
  await expect(async () => {
    const busca = await page.request.get(`${caixaDeEntrada}/api/v1/search`, {
      params: { query: `to:"${para}"` },
    })
    const { messages } = (await busca.json()) as {
      messages: { ID: string; Subject: string; To: { Address: string }[] }[]
    }
    // A busca casa por trecho, e o endereço atual está contido no novo.
    const minhas = messages.filter((m) => m.To.some((d) => d.Address === para))
    expect(minhas).toHaveLength(1)
    expect(minhas[0].Subject).toBe('Confirme a troca de e-mail')
    const mensagem = await page.request.get(`${caixaDeEntrada}/api/v1/message/${minhas[0].ID}`)
    link = /href="([^"]+\/verify[^"]+)"/.exec((await mensagem.json()).HTML)?.[1]
    expect(link).toBeTruthy()
  }).toPass({ timeout: 15_000 })
  return link!.replaceAll('&amp;', '&')
}

test('a pessoa troca a própria senha e o próprio e-mail', async ({ browser }) => {
  test.setTimeout(120_000)
  const page = await entrar(browser, email)
  const outroAparelho = await entrar(browser, email)

  await menu(page).getByRole('link', { name: 'Minha conta' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Minha conta' })).toBeVisible()

  const trocarSenha = async (atual: string, nova: string, repetida = nova) => {
    await page.getByLabel('Senha atual').fill(atual)
    await page.getByLabel('Senha nova', { exact: true }).fill(nova)
    await page.getByLabel('Repita a senha nova').fill(repetida)
    await page.getByRole('button', { name: 'Trocar a senha' }).click()
  }
  await trocarSenha('senha errada', SENHA_NOVA)
  await expect(page.getByText('A senha atual está incorreta.')).toBeVisible()
  await trocarSenha(SENHA_DEV, SENHA_NOVA, 'outra coisa qualquer')
  await expect(page.getByText('As duas senhas novas não são iguais.')).toBeVisible()
  await trocarSenha(SENHA_DEV, SENHA_NOVA)
  await expect(page.getByText('Senha trocada.')).toBeVisible()

  // Esta sessão continua; a do outro aparelho cai.
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Minha conta' })).toBeVisible()
  await outroAparelho.goto('/conta')
  await expect(outroAparelho).toHaveURL(/\/login/)
  await preencherLogin(outroAparelho, email, SENHA_DEV)
  await expect(outroAparelho.getByText('E-mail ou senha incorretos.')).toBeVisible()

  const novo = `novo-${email}`
  const trocarEmail = async (senha: string) => {
    await page.getByLabel('E-mail novo').fill(novo)
    await page.getByLabel('Sua senha').fill(senha)
    await page.getByRole('button', { name: 'Trocar o e-mail' }).click()
  }
  await trocarEmail(SENHA_DEV)
  await expect(page.getByText('A senha atual está incorreta.')).toBeVisible()
  await expect(page.getByLabel('E-mail novo')).toHaveValue(novo)
  await trocarEmail(SENHA_NOVA)
  await expect(page.getByText(`Falta confirmar ${novo}.`)).toBeVisible()

  // Só muda depois de confirmado nos dois endereços.
  await page.goto(await linkDeConfirmacao(page, email))
  await page.goto('/conta')
  await expect(page.getByText(`Hoje você entra com ${email}.`)).toBeVisible()
  await page.goto(await linkDeConfirmacao(page, novo))
  await page.goto('/conta')
  await expect(page.getByText(`Hoje você entra com ${novo}.`)).toBeVisible()
  await expect(page.getByText('Falta confirmar')).toHaveCount(0)

  await preencherLogin(outroAparelho, novo, SENHA_NOVA)
  await expect(menu(outroAparelho)).toBeVisible()
})
