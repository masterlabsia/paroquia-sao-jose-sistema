import { expect, test, type Page } from '@playwright/test'

import { hojeNaParoquia } from '@/lib/hoje'

import { clienteDoPapel } from '../setup/clientes'
import { desligarChaveDaSecretaria, limparDizimo, prepararCartao } from '../setup/limpeza-dizimo'
import { CONTA_DO_PAPEL, CONTA_PASTORAL_2 } from '../setup/matriz-rbac'
import { abrirLote as abrir, entrar } from './apoio'

const PREFIXO = 'Teste Mesa'
const NOME = `${PREFIXO} Joaquim ${Date.now()}`
// Domingo de 2002: longe de qualquer lote de quem desenvolve.
const DOMINGO = '2002-02-03'
const lotes: string[] = []
const abrirLote = (page: Page, horario: string) => abrir(page, DOMINGO, horario)

test.beforeAll(async () => {
  const { config } = await import('dotenv')
  config({ path: '.env.local', quiet: true })
})
// Cada teste limpa só o que criou: rodam em paralelo, e o que acabasse primeiro
// tentaria apagar a pessoa do outro.
let prefixo = PREFIXO
let ligouChave = false
test.afterEach(async () => {
  if (ligouChave) await desligarChaveDaSecretaria()
  await limparDizimo(lotes.splice(0), prefixo)
})

test('plantão em dois computadores, do lote aberto ao fechado', async ({ browser }) => {
  prefixo = PREFIXO
  const [mesa1, mesa2] = await Promise.all([
    entrar(browser, CONTA_DO_PAPEL.pastoral_dizimo),
    entrar(browser, CONTA_PASTORAL_2),
  ])

  // Um abre; o outro, ao abrir a mesma missa, entra no mesmo lote.
  const lote = await abrirLote(mesa1, '9h')
  lotes.push(lote)
  expect(await abrirLote(mesa2, '9h')).toBe(lote)
  await expect(mesa2.getByRole('heading', { name: 'Missa de domingo, 9h' })).toBeVisible()

  // M20: inscreve e volta com a pessoa escolhida e o foco no valor.
  await mesa1.getByRole('link', { name: 'Inscrever nova pessoa' }).click()
  await mesa1.getByLabel('Nome completo').fill(NOME)
  await mesa1.getByLabel('Telefone principal').fill('90000-0000')
  await mesa1.getByRole('button', { name: 'Inscrever e contribuir' }).click()
  await expect(mesa1.getByLabel('Valor')).toBeFocused()

  // M03 e M10: valor, sigla e Enter, sem mouse.
  await mesa1.keyboard.type('50')
  await mesa1.keyboard.press('Tab')
  await mesa1.keyboard.type('DH')
  await mesa1.keyboard.press('Enter')
  await expect(mesa1.getByText(/^Registrado: .*R\$\s50,00\.$/)).toBeVisible()
  await expect(mesa1.getByLabel('Nome ou código')).toBeFocused()

  // N01: aparece no outro sem recarregar.
  const linhas = (page: Page) => page.getByRole('row').filter({ hasText: NOME })
  await expect(linhas(mesa2)).toHaveCount(1, { timeout: 10_000 })

  // N04: igual no mesmo dia pede confirmação. Enter logo após digitar, sem esperar a lista.
  await mesa2.getByLabel('Nome ou código').fill(NOME)
  await mesa2.keyboard.press('Enter')
  await expect(mesa2.getByLabel('Valor')).toBeFocused()
  await mesa2.keyboard.type('50')
  await mesa2.keyboard.press('Tab')
  await mesa2.keyboard.type('DH')
  await mesa2.keyboard.press('Enter')
  await expect(mesa2.getByText('Confira se não é repetida.')).toBeVisible()
  await expect(linhas(mesa2)).toHaveCount(1)
  await mesa2.getByRole('button', { name: 'Registrar mesmo assim' }).click()
  await expect(linhas(mesa2)).toHaveCount(2)

  // Era repetida mesmo: estorna na mesa 1. A linha fica, e a soma volta.
  await expect(linhas(mesa1)).toHaveCount(2, { timeout: 10_000 })
  await linhas(mesa1)
    .first()
    .getByRole('button', { name: /Estornar/ })
    .click()
  await mesa1.getByLabel('Motivo').fill('curto')
  await mesa1.getByRole('button', { name: 'Estornar contribuição' }).click()
  await expect(mesa1.getByText('Escreva o motivo com pelo menos 10 letras.')).toBeVisible()
  await mesa1.getByLabel('Motivo').fill('registrada duas vezes')
  await mesa1.getByRole('button', { name: 'Estornar contribuição' }).click()
  await expect(mesa1.getByText('Estornado', { exact: true })).toBeVisible()
  const totais = (page: Page) => page.getByRole('region', { name: 'Totais do lote' })
  await expect(totais(mesa1)).toContainText('1 contribuição')

  // Corrige a que ficou: estorno e novo registro juntos.
  await linhas(mesa1)
    .nth(1)
    .getByRole('button', { name: /Corrigir/ })
    .click()
  await mesa1.getByLabel('Valor').fill('60')
  await mesa1.getByLabel('Motivo').fill('valor digitado errado')
  await mesa1.getByRole('button', { name: 'Salvar correção' }).click()
  await expect(linhas(mesa1)).toHaveCount(3)
  await expect(totais(mesa2)).toContainText('R$ 60,00', { timeout: 10_000 })

  // M24 e DIZ-004-R02: não bateu, mostra onde e pede justificativa. Quem abriu conta.
  await mesa1.getByRole('button', { name: 'Pedir conferência' }).click()
  const pedido = mesa1.getByRole('dialog')
  await pedido.getByLabel('Dinheiro contado').fill('55')
  await expect(pedido.getByText('Dinheiro: faltam R$ 5,00.')).toBeVisible()
  await pedido.getByRole('button', { name: 'Pedir conferência' }).click()
  await expect(pedido.getByText(/escreva a justificativa/)).toBeVisible()
  await pedido.getByLabel('Justificativa').fill('faltou uma nota de cinco')
  await pedido.getByRole('button', { name: 'Pedir conferência' }).click()
  await expect(mesa1.getByText('Falta a aprovação de João Siqueira.')).toBeVisible()
  await expect(mesa1.getByRole('button', { name: 'Fechar lote' })).toHaveCount(0)

  // DIZ-004-R03: João vê a diferença e a justificativa antes de aprovar.
  await expect(totais(mesa2)).toContainText('Faltou R$ 5,00', { timeout: 10_000 })
  await expect(totais(mesa2)).toContainText('faltou uma nota de cinco')
  await mesa2.getByRole('button', { name: 'Conferi e aprovo' }).click()
  await expect(mesa2.getByText(/^Aprovado por João Siqueira às \d+h/)).toBeVisible()
  await mesa1.getByRole('button', { name: 'Fechar lote' }).click()
  await mesa1.getByRole('button', { name: 'Fechar com diferença' }).click()
  await expect(mesa1.getByText('Divergente', { exact: true })).toBeVisible()
  await expect(mesa1.getByText('Sem segunda conferência')).toHaveCount(0)

  // O outro computador percebe e para de oferecer o registro.
  await expect(mesa2.getByText('Divergente', { exact: true })).toBeVisible({ timeout: 10_000 })
  await expect(mesa2.getByRole('heading', { name: 'Registrar contribuição' })).toHaveCount(0)

  await mesa1.getByRole('button', { name: 'Ver histórico do lote' }).click()
  for (const ato of ['Abriu o lote', 'Fechou o lote', 'Corrigiu uma contribuição']) {
    await expect(mesa1.getByText(ato, { exact: true })).toBeVisible()
  }

  await mesa1.goto('/dizimo/lotes?mes=2002-02')
  await expect(mesa1.getByRole('row', { name: /Missa de domingo, 9h/ })).toContainText('60,00')
})

test('quem só lê não opera; Secretaria sem a chave não entra; atualizar sozinho não é uso', async ({
  browser,
}) => {
  // Não começa por PREFIXO: a limpeza do outro teste, em paralelo, levaria esta pessoa.
  prefixo = 'Teste Só Leitura'
  const [pastoral, paroco, secretaria] = await Promise.all([
    entrar(browser, CONTA_DO_PAPEL.pastoral_dizimo),
    entrar(browser, CONTA_DO_PAPEL.paroco),
    entrar(browser, CONTA_DO_PAPEL.secretaria),
  ])
  const lote = await abrirLote(pastoral, '7h')
  lotes.push(lote)

  await paroco.goto(`/dizimo/lotes/${lote}`)
  await expect(paroco.getByRole('heading', { name: 'Missa de domingo, 7h' })).toBeVisible()
  await expect(paroco.getByRole('button', { name: 'Fechar lote' })).toHaveCount(0)
  expect((await paroco.goto('/dizimo/lotes/novo'))?.status()).toBe(404)
  for (const rota of ['/dizimo/lotes', `/dizimo/lotes/${lote}`, `/dizimo/lotes/${lote}/estado`]) {
    expect((await secretaria.goto(rota))?.status(), rota).toBe(404)
  }

  // M21: a chave PIX cadastrada pela paróquia aparece na mesa. Devolve a que havia.
  await paroco.goto('/admin/paroquia')
  const campoPix = paroco.getByLabel('Chave PIX', { exact: true })
  const pixAntes = await campoPix.inputValue()
  const salvarPix = async (chave: string) => {
    await campoPix.fill(chave)
    await paroco.getByRole('button', { name: 'Salvar dados do PIX' }).click()
    await expect(paroco.getByText('Salvo.', { exact: true })).toBeVisible()
  }
  await salvarPix('pix-de-teste@exemplo.com')
  await pastoral.reload()
  await expect(pastoral.getByText('pix-de-teste@exemplo.com')).toBeVisible()
  await paroco.reload()
  await salvarPix(pixAntes)

  // DIZ-001-R08: um cartão assinado, para a Secretaria ver na mesa dela.
  const api = await clienteDoPapel('pastoral_dizimo')
  const nome = `${prefixo} Rosa ${Date.now()}`
  const { data: rosa, error } = await api.rpc('inscrever_dizimista', {
    p_dados: { nome, telefone: '21900000000', nascimento_dia: 12, nascimento_mes: 1 },
  })
  if (error) throw error
  const { data: eu } = await api.auth.getUser()
  await prepararCartao(rosa[0]!.id, 2025, eu.user!.id)

  // M30: o pároco liga a chave, e a Secretaria registra só no lote dela.
  ligouChave = true
  await paroco.getByRole('button', { name: 'Permitir que a Secretaria registre' }).click()
  await expect(
    paroco.getByRole('button', { name: 'Voltar o registro para a Pastoral' }),
  ).toBeVisible()
  // DIZ-001-R12: nem com a chave ligada, porque ela não vê os lotes dos outros.
  await secretaria.goto('/dizimo')
  await expect(secretaria.getByRole('link', { name: 'Abrir lote' })).toBeVisible()
  await expect(secretaria.getByRole('region', { name: 'Missas sem lote' })).toHaveCount(0)
  // DIZ-002-R01 e R07: nem total do mês, nem parcial só com os lotes dela.
  await expect(secretaria.getByRole('link', { name: 'Lotes', exact: false })).toBeVisible()
  await expect(secretaria.getByText(/^(Total de|Sem lotes em)/)).toHaveCount(0)
  expect((await secretaria.goto('/dizimo/prestacao-de-contas'))?.status()).toBe(404)
  await secretaria.goto('/dizimo/lotes/novo')
  await expect(secretaria.getByLabel('De onde vem')).toHaveCount(0)
  await secretaria.getByRole('button', { name: 'Abrir lote' }).click()
  await secretaria.waitForURL(/\/dizimo\/lotes\/[0-9a-f-]{36}$/)
  const daSecretaria = secretaria.url().split('/').at(-1)!
  lotes.push(daSecretaria)
  // DIZ-002-R05: no lote dela, copia o extrato.
  await expect(secretaria.getByRole('button', { name: 'Copiar extrato' })).toBeVisible()
  // DIZ-002-R08: o lote dela aparece no dia, para a Pastoral.
  const outraAba = await pastoral.context().newPage()
  await outraAba.goto(`/dizimo/prestacao-de-contas?domingo=${hojeNaParoquia()}`)
  await expect(
    outraAba
      .getByRole('region', { name: 'Secretaria', exact: true })
      .locator(`a[href="/dizimo/lotes/${daSecretaria}"]`),
  ).toBeVisible()
  await outraAba.close()
  await expect(secretaria.getByRole('heading', { name: 'Registrar contribuição' })).toBeVisible()
  await secretaria.getByLabel('Nome ou código').fill(nome)
  await secretaria.keyboard.press('Enter')
  await expect(secretaria.getByText('Aniversário em 12/01: entregar cartão')).toBeVisible()
  await secretaria.getByRole('button', { name: 'Entregue', exact: true }).click()
  await expect(secretaria.getByText('Cartão marcado como entregue.')).toBeVisible()
  // DIZ-003-R06: entregue o cartão, a próxima escolha traz a sugestão do cadastro.
  const mirim = await (
    await clienteDoPapel('secretaria')
  ).rpc('atualizar_dizimista', { p_id: rosa[0]!.id, p_dados: { mirim: true } })
  expect(mirim.error).toBeNull()
  await secretaria.getByRole('button', { name: 'Trocar pessoa' }).click()
  await secretaria.getByLabel('Nome ou código').fill(nome)
  await secretaria.keyboard.press('Enter')
  await secretaria.getByLabel('Nome do responsável').fill('Ana Teste')
  await secretaria.getByRole('button', { name: 'Salvar no cadastro' }).click()
  await expect(secretaria.getByText('Informação salva no cadastro.')).toBeVisible()
  expect((await secretaria.goto(`/dizimo/lotes/${lote}`))?.status()).toBe(404)

  await paroco.getByRole('button', { name: 'Voltar o registro para a Pastoral' }).click()
  await expect(
    paroco.getByRole('button', { name: 'Permitir que a Secretaria registre' }),
  ).toBeVisible()
  expect((await secretaria.goto('/dizimo/lotes'))?.status()).toBe(404)
  const aviso = `/dizimo/dizimistas/${rosa[0]!.id}/aviso`
  expect((await secretaria.request.get(aviso)).status()).toBe(404)
  expect((await pastoral.request.get(aviso)).status()).toBe(200)

  const contexto = paroco.context()
  await paroco.goto('/')
  const carimbo = async () =>
    (await contexto.cookies()).find((cookie) => cookie.name === 'psj_atividade')!
  const antes = await carimbo()
  const estado = () =>
    contexto.request.get(`/dizimo/lotes/${lote}/estado`, {
      headers: { 'x-psj-automatico': '1' },
      maxRedirects: 0,
    })
  expect((await estado()).status()).toBe(200)
  expect((await carimbo()).value).toBe(antes.value)

  await contexto.addCookies([{ ...antes, value: String(Date.now() - 31 * 60 * 1000) }])
  const expirada = await estado()
  expect(expirada.status()).toBe(401)
  expect(await expirada.json()).toEqual({ motivo: 'inatividade' })
})
