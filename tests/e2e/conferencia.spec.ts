import { expect, test, type Page } from '@playwright/test'

import { clienteDoPapel } from '../setup/clientes'
import { limparDizimo } from '../setup/limpeza-dizimo'
import { CONTA_DO_PAPEL, CONTA_PASTORAL_2, CONTA_PASTORAL_3 } from '../setup/matriz-rbac'
import { abrirLote, entrar } from './apoio'

// Domingo de 2002, só deste arquivo.
const DOMINGO = '2002-05-05'
const PREFIXO = 'Teste Conferência na Mesa'
const lotes: string[] = []

test.beforeAll(async () => {
  const { config } = await import('dotenv')
  config({ path: '.env.local', quiet: true })
})
// Cada teste limpa só o que criou: rodam em paralelo.
let prefixo = PREFIXO
test.afterEach(() => limparDizimo(lotes.splice(0), prefixo))

async function inscrever(nome: string) {
  const api = await clienteDoPapel('pastoral_dizimo')
  const { error } = await api.rpc('inscrever_dizimista', {
    p_dados: { nome, telefone: '21900000000' },
  })
  if (error) throw error
}

async function registrar(page: Page, nome: string, valor: string) {
  await page.getByLabel('Nome ou código').fill(nome)
  await page.keyboard.press('Enter')
  await page.getByLabel('Valor').fill(valor)
  await page.getByLabel('Forma').selectOption('dinheiro')
  await page.getByRole('button', { name: 'Registrar', exact: true }).click()
  await expect(page.getByText(/^Registrado: /)).toBeVisible()
}

test('DIZ-004-R01 e R08: só quem abriu fecha; sozinho, o lote ganha a marca', async ({
  browser,
}) => {
  prefixo = `${PREFIXO} Sozinha`
  const [rosa, joao] = await Promise.all([
    entrar(browser, CONTA_DO_PAPEL.pastoral_dizimo),
    entrar(browser, CONTA_PASTORAL_2),
  ])
  const lote = await abrirLote(rosa, DOMINGO, '7h')
  lotes.push(lote)

  await joao.goto(`/dizimo/lotes/${lote}`)
  await expect(
    joao.getByText('Aberto por Rita Camargo. Só quem abriu fecha este lote.'),
  ).toBeVisible()
  await expect(joao.getByRole('heading', { name: 'Registrar contribuição' })).toBeVisible()
  await expect(joao.getByRole('button', { name: 'Fechar lote' })).toHaveCount(0)

  await rosa.getByRole('button', { name: 'Fechar lote' }).click()
  await rosa.getByLabel('Dinheiro contado').fill('0')
  await rosa.getByRole('dialog').getByRole('button', { name: 'Fechar lote' }).click()
  await expect(rosa.getByText('Fechado', { exact: true })).toBeVisible()
  await expect(rosa.getByText('Sem segunda conferência')).toBeVisible()
  await expect(joao.getByText('Sem segunda conferência')).toBeVisible({ timeout: 10_000 })

  await joao.goto('/dizimo/lotes?mes=2002-05')
  await expect(joao.getByRole('row', { name: /Missa de domingo, 7h/ })).toContainText(
    'Sem segunda conferência',
  )
})

test('DIZ-004-R02 a R04, R07 e R09: pedir, aprovar, mudar, aprovar de novo e fechar', async ({
  browser,
}) => {
  prefixo = `${PREFIXO} Três`
  const nome = `${prefixo} Joaquim ${Date.now()}`
  await inscrever(nome)
  const [rosa, joao, ana] = await Promise.all([
    entrar(browser, CONTA_DO_PAPEL.pastoral_dizimo),
    entrar(browser, CONTA_PASTORAL_2),
    entrar(browser, CONTA_PASTORAL_3),
  ])
  const lote = await abrirLote(rosa, DOMINGO, '9h')
  lotes.push(lote)
  await Promise.all([joao, ana].map((page) => page.goto(`/dizimo/lotes/${lote}`)))
  await registrar(joao, nome, '100')
  await registrar(ana, nome, '200')

  const conferencia = (page: Page) => page.getByRole('region', { name: 'Conferência do lote' })
  const fechar = rosa.getByRole('button', { name: 'Fechar lote' })
  const contar = async (botao: string, valor: string) => {
    await rosa.getByRole('button', { name: botao }).click()
    await rosa.getByLabel('Dinheiro contado').fill(valor)
    await rosa.getByRole('dialog').getByRole('button', { name: 'Pedir conferência' }).click()
    await expect(rosa.getByRole('dialog')).toHaveCount(0)
  }
  await contar('Pedir conferência', '300')
  await expect(conferencia(rosa)).toContainText('Falta a aprovação de Ana Lacerda e João Siqueira.')
  await expect(rosa.getByText('Em conferência', { exact: true })).toBeVisible()
  await expect(rosa.getByRole('button', { name: 'Conferi e aprovo' })).toHaveCount(0)

  await joao.getByRole('button', { name: 'Conferi e aprovo' }).click()
  await expect(conferencia(joao)).toContainText('Falta a aprovação de Ana Lacerda.')
  await expect(joao.getByRole('button', { name: 'Conferi e aprovo' })).toHaveCount(0)

  await registrar(ana, nome, '50')
  for (const page of [ana, joao, rosa]) {
    await expect(conferencia(page)).toContainText('O lote mudou: é preciso conferir de novo.', {
      timeout: 10_000,
    })
  }
  await expect(fechar).toHaveCount(0)

  await contar('Mudar o contado', '350')
  for (const page of [joao, ana]) {
    await expect(page.getByText('Contado: R$ 350,00, bateu')).toBeVisible({ timeout: 10_000 })
    await page.getByRole('button', { name: 'Conferi e aprovo' }).click()
    await expect(page.getByRole('button', { name: 'Conferi e aprovo' })).toHaveCount(0)
  }
  await fechar.click()
  await rosa.getByRole('dialog').getByRole('button', { name: 'Fechar lote' }).click()
  await expect(rosa.getByText('Fechado', { exact: true })).toBeVisible()

  await rosa.getByRole('button', { name: 'Ver histórico do lote' }).click()
  for (const [ato, vezes] of [
    ['Conferiu e aprovou', 3],
    ['Registrou uma contribuição. Caiu a aprovação de João Siqueira', 1],
    ['Pediu a conferência', 1],
    ['Mudou o dinheiro contado', 1],
    ['Fechou o lote', 1],
  ] as const) {
    await expect(rosa.getByText(ato, { exact: true })).toHaveCount(vezes)
  }
})

test('DIZ-004-R05 e R06: o Pároco passa o fechamento, e quem recebe indica quem confere', async ({
  browser,
}) => {
  prefixo = `${PREFIXO} Indicação`
  const nome = `${prefixo} Joaquim ${Date.now()}`
  await inscrever(nome)
  const [rosa, joao, paroco] = await Promise.all([
    entrar(browser, CONTA_DO_PAPEL.pastoral_dizimo),
    entrar(browser, CONTA_PASTORAL_2),
    entrar(browser, CONTA_DO_PAPEL.paroco),
  ])
  const lote = await abrirLote(rosa, DOMINGO, '18h')
  lotes.push(lote)
  await registrar(rosa, nome, '100')

  await joao.goto(`/dizimo/lotes/${lote}`)
  await expect(joao.getByRole('button', { name: 'Passar o fechamento' })).toHaveCount(0)
  await paroco.goto(`/dizimo/lotes/${lote}`)
  await paroco.getByRole('button', { name: 'Passar o fechamento' }).click()
  await paroco.getByLabel('Quem vai fechar').selectOption('João Siqueira')
  await paroco.getByRole('dialog').getByRole('button', { name: 'Passar o fechamento' }).click()
  await expect(paroco.getByText(/^Escreva o motivo/)).toBeVisible()
  await paroco.getByLabel('Motivo').fill('perdeu o acesso ao sistema')
  await paroco.getByRole('dialog').getByRole('button', { name: 'Passar o fechamento' }).click()

  const frase =
    'Aberto por Rita Camargo. Quem fecha é João Siqueira, por indicação de Padre Antônio Ribeiro.'
  for (const page of [paroco, joao, rosa]) {
    await expect(page.getByText(frase)).toBeVisible({ timeout: 10_000 })
  }
  await expect(rosa.getByRole('button', { name: 'Fechar lote' })).toHaveCount(0)

  await joao.getByRole('button', { name: 'Pedir conferência' }).click()
  await joao.getByLabel('Dinheiro contado').fill('100')
  await joao.getByRole('dialog').getByRole('button', { name: 'Pedir conferência' }).click()
  await expect(joao.getByText('Falta a aprovação de Rita Camargo.')).toBeVisible()

  await joao.getByRole('button', { name: 'Indicar outra pessoa' }).click()
  const quem = joao.getByLabel('Quem vai conferir')
  await expect(quem.getByRole('option', { name: 'João Siqueira' })).toHaveCount(0)
  await quem.selectOption('Padre Antônio Ribeiro')
  await joao.getByLabel('Motivo').fill('perdeu o acesso ao sistema')
  await joao.getByRole('button', { name: 'Indicar pessoa' }).click()
  await expect(joao.getByText('Falta a aprovação de Padre Antônio Ribeiro.')).toBeVisible()

  await paroco.getByRole('button', { name: 'Conferi e aprovo' }).click({ timeout: 10_000 })
  await expect(paroco.getByText(/^Aprovado por Padre Antônio Ribeiro/)).toBeVisible()
  await joao.getByRole('button', { name: 'Fechar lote' }).click()
  await joao.getByRole('dialog').getByRole('button', { name: 'Fechar lote' }).click()
  await expect(
    joao.getByText(/^Fechado por João Siqueira em .*, por indicação de Padre Antônio Ribeiro$/),
  ).toBeVisible()

  await paroco.getByRole('button', { name: 'Ver histórico do lote' }).click()
  for (const ato of [
    'Indicou João Siqueira para fechar: perdeu o acesso ao sistema',
    'Indicou Padre Antônio Ribeiro para conferir no lugar de Rita Camargo: perdeu o acesso ao sistema',
  ]) {
    await expect(paroco.getByText(ato, { exact: true })).toBeVisible()
  }
})

test('DIZ-004-R10: em lote fechado, a correção espera outra pessoa', async ({ browser }) => {
  prefixo = `${PREFIXO} Correção`
  const nome = `${prefixo} Joaquim ${Date.now()}`
  await inscrever(nome)
  const [rosa, joao] = await Promise.all([
    entrar(browser, CONTA_DO_PAPEL.pastoral_dizimo),
    entrar(browser, CONTA_PASTORAL_2),
  ])
  const lote = await abrirLote(rosa, '2002-05-12', '9h')
  lotes.push(lote)
  await registrar(rosa, nome, '60')
  await rosa.getByRole('button', { name: 'Fechar lote' }).click()
  await rosa.getByLabel('Dinheiro contado').fill('60')
  await rosa.getByRole('dialog').getByRole('button', { name: 'Fechar lote' }).click()
  await expect(rosa.getByText('Fechado', { exact: true })).toBeVisible()

  const totais = (page: Page) => page.getByRole('region', { name: 'Totais do lote' })
  const pedir = async () => {
    await joao.getByRole('button', { name: /^Corrigir/ }).click()
    await joao.getByLabel('Valor').fill('50')
    await joao.getByLabel('Motivo').fill('valor digitado errado')
    await joao.getByRole('button', { name: 'Enviar pedido' }).click()
    await expect(
      joao.getByRole('heading', { name: '1 correção esperando aprovação' }),
    ).toBeVisible()
  }
  await joao.goto(`/dizimo/lotes/${lote}`)
  await pedir()
  await expect(totais(joao)).toContainText('60,00')
  await expect(joao.getByRole('button', { name: /^(Corrigir|Estornar)/ })).toHaveCount(0)
  await expect(joao.getByRole('button', { name: 'Aprovar correção' })).toHaveCount(0)

  await rosa.reload()
  await expect(rosa.getByText(/^Passa a ser: .*R\$\s50,00/)).toBeVisible()
  await rosa.getByRole('button', { name: 'Recusar' }).click()
  // Abrir o campo não envia nada.
  await rosa.waitForTimeout(1000)
  await expect(rosa.getByText(/^Escreva o motivo/)).toHaveCount(0)
  await rosa.getByRole('button', { name: 'Recusar pedido' }).click()
  await expect(rosa.getByText(/^Escreva o motivo/)).toBeVisible()
  await rosa.getByLabel('Motivo da recusa').fill('o valor registrado está certo')
  await rosa.getByRole('button', { name: 'Recusar pedido' }).click()
  await expect(rosa.getByRole('heading', { name: /esperando aprovação/ })).toHaveCount(0)
  await expect(totais(rosa)).toContainText('60,00')

  await expect(joao.getByRole('button', { name: /^Corrigir/ })).toBeVisible({ timeout: 10_000 })
  await pedir()
  await rosa.reload()
  // Com a tela aberta em dois lugares, a segunda decisão diz que chegou tarde.
  const paroco = await entrar(browser, CONTA_DO_PAPEL.paroco)
  await paroco.goto(`/dizimo/lotes/${lote}`)
  const aprovarTarde = paroco.getByRole('button', { name: 'Aprovar correção' })
  await expect(aprovarTarde).toBeVisible()
  await paroco.route('**/estado', (rota) => rota.abort())
  await rosa.getByRole('button', { name: 'Aprovar correção' }).click()
  await expect(totais(rosa)).toContainText('50,00')
  await aprovarTarde.click()
  const tarde = paroco.getByText('Outra pessoa já decidiu este pedido.')
  await expect(tarde).toBeVisible()
  await paroco.unroute('**/estado')
  await expect(aprovarTarde).toHaveCount(0)
  await expect(tarde).toBeVisible()
  await expect(totais(rosa)).toContainText('50,00')
  await expect(rosa.getByText('Fechado', { exact: true })).toBeVisible()
  await expect(totais(joao)).toContainText('50,00', { timeout: 10_000 })

  await rosa.getByRole('button', { name: 'Ver histórico do lote' }).click()
  for (const ato of [
    'Aprovou a correção pedida por João Siqueira: valor digitado errado',
    'Recusou a correção pedida por João Siqueira: o valor registrado está certo',
  ]) {
    await expect(rosa.getByText(ato, { exact: true })).toBeVisible()
  }
})
