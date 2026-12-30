import { expect, test, type Page } from '@playwright/test'

import { hojeNaParoquia } from '@/lib/hoje'
import { competenciaDe, somarMeses } from '@/modules/dizimo/dominio/competencia'

import { clienteDoPapel } from '../setup/clientes'
import { limparDizimo, prepararCartao } from '../setup/limpeza-dizimo'
import { CONTA_DO_PAPEL } from '../setup/matriz-rbac'
import { abrirLote, entrar } from './apoio'

const PREFIXO = `Teste Entrega ${Date.now()}`
const lotes: string[] = []
const nome = (quem: string) => `${PREFIXO} ${quem}`

// O aniversário é no mês que vem: o aviso aparece antes do dia.
const MES = somarMeses(competenciaDe(hojeNaParoquia()), 1)
const ANO = Number(MES.slice(0, 4))
const DIA = `12/${MES.slice(5, 7)}`
const AVISO = `Aniversário em ${DIA}: entregar cartão`

test.beforeAll(async () => {
  const { config } = await import('dotenv')
  config({ path: '.env.local', quiet: true })
})
test.afterAll(() => limparDizimo(lotes, PREFIXO))

test('DIZ-001-R08, R09 e R11: assinar, avisar, entregar e desfazer em dois computadores', async ({
  browser,
}) => {
  const api = await clienteDoPapel('pastoral_dizimo')
  const { data: eu } = await api.auth.getUser()
  const inscrever = async (quem: string) => {
    const { data, error } = await api.rpc('inscrever_dizimista', {
      p_dados: {
        nome: nome(quem),
        telefone: '21900000000',
        nascimento_dia: 12,
        nascimento_mes: Number(MES.slice(5, 7)),
      },
    })
    if (error) throw error
    return (data[0] as { id: string }).id
  }
  const rosa = await inscrever('Rosa')
  // Cartão de anos atrás, nunca retirado: continua valendo.
  await prepararCartao(await inscrever('Antiga'), ANO - 2, eu.user!.id)

  const [mesa1, mesa2] = await Promise.all([
    entrar(browser, CONTA_DO_PAPEL.pastoral_dizimo),
    entrar(browser, CONTA_DO_PAPEL.pastoral_dizimo),
  ])
  // A lista do mês em outra aba do primeiro.
  const lista = await mesa1.context().newPage()
  const erros: string[] = []
  let consultas = 0
  for (const page of [mesa1, mesa2]) {
    page.on('request', (r) => void (r.url().endsWith('/cartao') && consultas++))
    page.on('console', (m) => m.type() === 'error' && erros.push(m.text()))
  }
  const lote = await abrirLote(mesa1, '2002-04-07', '9h')
  lotes.push(lote)
  await mesa2.goto(`/dizimo/lotes/${lote}`)

  /** Escolhe Rosa e devolve o que a mesa recebeu ao conferir o cartão. */
  const escolherRosa = async (page: Page) => {
    const conferiu = page.waitForResponse(`**/dizimo/dizimistas/${rosa}/cartao`)
    await escolher(page, 'Rosa')
    return (await conferiu).json()
  }
  let escolhas = 0
  const escolher = async (page: Page, quem: string) => {
    escolhas++
    const trocar = page.getByRole('button', { name: 'Trocar pessoa' })
    if (await trocar.isVisible()) await trocar.click()
    await page.getByLabel('Nome ou código').fill(nome(quem))
    await page.keyboard.press('Enter')
    await expect(page.getByLabel('Valor')).toBeFocused()
  }
  const entregue = (page: Page) => page.getByRole('button', { name: 'Entregue', exact: true })
  const naLista = lista.getByRole('row').filter({ hasText: nome('Rosa') })

  // Sem assinatura, sem aviso.
  expect(await escolherRosa(mesa1)).toBeNull()
  await expect(entregue(mesa1)).toHaveCount(0)

  await lista.goto(`/dizimo/aniversarios?mes=${MES.slice(0, 7)}`)
  await lista.getByLabel(`Selecionar ${nome('Rosa')}`).check()
  await lista.getByRole('button', { name: 'Marcar 1 cartão como assinado' }).click()
  await lista.getByRole('dialog').getByRole('button', { name: 'Marcar como assinado' }).click()
  await expect(naLista).toContainText('Assinado')
  // A entrega é só na mesa.
  await expect(entregue(lista)).toHaveCount(0)

  // Avisa sem tirar o cursor do valor, e registra sem responder.
  await escolher(mesa1, 'Rosa')
  await expect(mesa1.getByText(AVISO)).toBeVisible()
  await expect(mesa1.getByLabel('Valor')).toBeFocused()
  await mesa1.keyboard.type('50')
  await mesa1.keyboard.press('Tab')
  await mesa1.keyboard.type('DH')
  await mesa1.keyboard.press('Enter')
  await expect(mesa1.getByText(/^Registrado: /)).toBeVisible()
  await expect(mesa1.getByText(AVISO)).toHaveCount(0)

  // Os dois veem; um entrega, e o outro fica sabendo.
  await Promise.all([escolher(mesa1, 'Rosa'), escolher(mesa2, 'Rosa')])
  await expect(mesa2.getByText(AVISO)).toBeVisible()
  await entregue(mesa1).click()
  await expect(mesa1.getByText('Cartão marcado como entregue.')).toBeVisible()
  await expect(entregue(mesa1)).toHaveCount(0)
  await expect(mesa1.getByLabel('Valor')).toBeFocused()
  await entregue(mesa2).click()
  await expect(mesa2.getByText(/^Este cartão já foi entregue por .+ em .+ às .+\.$/)).toBeVisible()

  await lista.reload()
  await expect(naLista).toContainText('Entregue')
  expect(await escolherRosa(mesa2)).toBeNull()
  await expect(entregue(mesa2)).toHaveCount(0)

  await lista.getByRole('button', { name: `Desfazer entrega de ${nome('Rosa')}` }).click()
  await lista.getByRole('dialog').getByRole('button', { name: 'Desfazer' }).click()
  await expect(naLista).toContainText('Assinado')
  await escolher(mesa2, 'Rosa')
  await expect(mesa2.getByText(AVISO)).toBeVisible()

  await escolher(mesa1, 'Antiga')
  await expect(mesa1.getByText(AVISO)).toBeVisible()
  // Rede lenta: quem já foi para outro campo não perde o cursor.
  await mesa1.route(`**/dizimo/lotes/${lote}`, async (rota) => {
    await new Promise((pronto) => setTimeout(pronto, 1000))
    await rota.continue()
  })
  await entregue(mesa1).click()
  await mesa1.getByLabel('Forma').focus()
  await expect(mesa1.getByText('Cartão marcado como entregue.')).toBeVisible()
  await expect(mesa1.getByLabel('Forma')).toBeFocused()
  const { data } = await api
    .from('cartao_aniversario')
    .select('ano, entregue_por, dizimista!inner(pessoa!inner(nome))')
    .eq('dizimista.pessoa.nome', nome('Antiga'))
  expect(data).toMatchObject([{ ano: ANO - 2, entregue_por: eu.user!.id }])
  await lista.getByRole('link', { name: nome('Rosa') }).click()
  await expect(lista.getByText('Entregou o cartão de aniversário')).toBeVisible()
  await expect(lista.getByText('Desfez a entrega do cartão de aniversário')).toBeVisible()

  // Uma por escolha, dobrada pelo StrictMode do `next dev`. Já foi uma repetição sem fim.
  expect(consultas).toBeLessThanOrEqual(2 * escolhas)
  expect(erros).toEqual([])
})
