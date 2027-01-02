import { expect, test } from '@playwright/test'

import type { PapelSistema } from '@/lib/auth/papeis'
import { hojeNaParoquia } from '@/lib/hoje'
import { competenciaDe, nomeDaCompetencia, somarMeses } from '@/modules/dizimo/dominio/competencia'
import { somarDias } from '@/modules/dizimo/dominio/data'

import { clienteDoPapel } from '../setup/clientes'
import { limparDizimo } from '../setup/limpeza-dizimo'
import { CONTA_DO_PAPEL } from '../setup/matriz-rbac'
import { entrar } from './apoio'

const PREFIXO = 'Teste Aniversário'
/** `dd/mm`, como a tela mostra. */
const DIA = hojeNaParoquia().split('-').slice(1).reverse().join('/')
const ONTEM = somarDias(hojeNaParoquia(), -1)
const MES_SEGUINTE = somarMeses(competenciaDe(hojeNaParoquia()), 1)
const CARIMBO = Date.now()
// O carimbo vem antes: a limpeza de um processo não pode levar as pessoas do outro.
const MEU_PREFIXO = `${PREFIXO} ${process.pid} ${CARIMBO}`
const nome = (quem: string) => `${MEU_PREFIXO} ${quem}`
// A pessoa não existe: para quem opera a mesa, a resposta seria 200 e vazia.
const AVISO_DA_MESA = `/dizimo/dizimistas/${crypto.randomUUID()}/aviso`

// Aqui dentro, e não no arquivo: cada processo prepara e limpa, e o teste que
// acabasse primeiro apagaria as pessoas do outro.
test.describe('com aniversariantes', () => {
  let codigo: number
  test.beforeAll(async () => {
    const { config } = await import('dotenv')
    config({ path: '.env.local', quiet: true })

    const [, mes, dia] = hojeNaParoquia().split('-').map(Number)
    const pastoral = await clienteDoPapel('pastoral_dizimo')
    const inscrever = async (quem: string, dados: object = {}) => {
      const { data, error } = await pastoral.rpc('inscrever_dizimista', {
        p_dados: {
          nome: nome(quem),
          telefone: '21900000000',
          nascimento_dia: dia,
          nascimento_mes: mes,
          ...dados,
        },
      })
      if (error) throw error
      return data[0] as { id: string; codigo: number }
    }
    const adulto = await inscrever('Adulto', { observacao_contato: 'Ligar depois das 18h' })
    await inscrever('Mirim', { mirim: true, responsavel_nome: 'Ana Fictícia' })
    // O responsável também pode vir só pelo código de dizimista dele.
    await inscrever('Vinculado', { mirim: true, responsavel_dizimista_id: adulto.id })
    codigo = adulto.codigo
    const cartao = await pastoral.rpc('assinar_cartoes', {
      p_dizimistas: [adulto.id],
      p_ano: Number(hojeNaParoquia().slice(0, 4)),
    })
    if (cartao.error) throw cartao.error
    await inscrever('Reservada', { preferencia_contato: 'nenhum' })

    // O prazo do painel alcança ontem em qualquer dia do ano.
    const [anoOntem, mesOntem, diaOntem] = ONTEM.split('-').map(Number)
    const deOntem = { nascimento_dia: diaOntem, nascimento_mes: mesOntem }
    await inscrever('De Ontem Sem Assinar', deOntem)
    const inativoComCartao = await inscrever('De Ontem Inativo', deOntem)
    const naoRetirados = [
      inativoComCartao,
      await inscrever('De Ontem', deOntem),
      await inscrever('De Ontem Reservada', { ...deOntem, preferencia_contato: 'nenhum' }),
    ]
    const antigos = await pastoral.rpc('assinar_cartoes', {
      p_dizimistas: naoRetirados.map((d) => d.id),
      p_ano: anoOntem,
    })
    if (antigos.error) throw antigos.error
    const inativado = await pastoral.rpc('mudar_situacao_dizimista', {
      p_id: inativoComCartao.id,
      p_ativo: false,
      p_motivo: 'Teste',
    })
    if (inativado.error) throw inativado.error
    const mesSeguinte = Number(MES_SEGUINTE.slice(5, 7))
    await inscrever('Do Mês Seguinte', { nascimento_dia: 10, nascimento_mes: mesSeguinte })

    await inscrever('Sem Data', { nascimento_dia: null, nascimento_mes: null })
    const { error } = await pastoral.rpc('mudar_situacao_dizimista', {
      p_id: (await inscrever('Inativo')).id,
      p_ativo: false,
      p_motivo: 'Teste',
    })
    if (error) throw error
  })
  test.afterAll(() => limparDizimo([], MEU_PREFIXO))

  test('DIZ-001-R01 e R02: quem lê o cadastro vê os aniversários e o contato', async ({
    browser,
  }) => {
    const conferir = async (papel: 'pastoral_dizimo' | 'secretaria' | 'paroco' | 'admin') => {
      const page = await entrar(browser, CONTA_DO_PAPEL[papel])
      await page.goto('/dizimo')
      const hoje = page.getByRole('list', { name: /^Hoje/ })
      const linha = (quem: string) =>
        hoje.getByRole('listitem').filter({ has: page.getByRole('link', { name: nome(quem) }) })

      await expect(linha('Adulto')).toContainText('(21) 90000-0000')
      await expect(linha('Adulto')).toContainText(String(codigo))
      await expect(linha('Adulto')).toContainText(DIA)
      await expect(linha('Adulto')).toContainText('Ligar depois das 18h')
      await expect(linha('Mirim')).toContainText('Responsável: Ana Fictícia')
      await expect(linha('Vinculado')).toContainText(`Responsável: ${nome('Adulto')}`)
      await expect(linha('Reservada')).toContainText('Prefere não receber contato')
      await expect(linha('Reservada')).not.toContainText('90000')
      await expect(page.getByText(nome('Inativo'))).toHaveCount(0)
      await expect(page.getByText(nome('Sem Data'))).toHaveCount(0)
      await page.context().close()
    }
    await Promise.all((['pastoral_dizimo', 'secretaria', 'paroco', 'admin'] as const).map(conferir))
  })

  test('DIZ-001-R06: a partir do dia 20, só a Pastoral vê o aviso de preparar', async ({
    browser,
  }) => {
    const conferir = async (papel: PapelSistema) => {
      const page = await entrar(browser, CONTA_DO_PAPEL[papel])
      await page.goto('/dizimo')
      await expect(page.getByRole('heading', { name: 'Aniversários' })).toBeVisible()
      const aviso = page.getByText(/^\d+ cart(ão|ões) a preparar$/)
      if (papel !== 'pastoral_dizimo' || Number(hojeNaParoquia().slice(8)) < 20) {
        await expect(aviso, papel).toHaveCount(0)
      } else {
        const [ano, mes] = MES_SEGUINTE.split('-').map(Number)
        const pastoral = await clienteDoPapel('pastoral_dizimo')
        // De novo se outro teste inscrever alguém entre a tela e a conta.
        await expect(async () => {
          await page.reload()
          const { count } = await pastoral.rpc(
            'aniversariantes_do_mes',
            { p_ano: ano, p_mes: mes, p_situacao: 'a_preparar' },
            { count: 'exact', head: true, get: true },
          )
          expect(count).toBeGreaterThan(0)
          await expect(aviso).toContainText(`${count} cart`, { timeout: 2000 })
        }).toPass({ timeout: 20_000 })
        await page.getByRole('link', { name: /^Ver a lista de / }).click()
        await expect(
          page.getByRole('heading', { name: nomeDaCompetencia(MES_SEGUINTE) }),
        ).toBeVisible()
        await expect(page.getByRole('link', { name: nome('Do Mês Seguinte') })).toBeVisible()
      }
      await page.context().close()
    }
    await Promise.all((['pastoral_dizimo', 'secretaria', 'paroco', 'admin'] as const).map(conferir))
  })

  test('DIZ-001-R10: cartão não retirado aparece com o contato para quem lê o cadastro', async ({
    browser,
  }) => {
    const conferir = async (papel: PapelSistema) => {
      const page = await entrar(browser, CONTA_DO_PAPEL[papel])
      await page.goto('/dizimo')
      const lista = page.getByRole('region', { name: 'Cartões não retirados' })
      const linha = (quem: string) =>
        lista
          .getByRole('listitem')
          .filter({ has: page.getByRole('link', { name: nome(quem), exact: true }) })
      await expect(linha('De Ontem')).toContainText('(21) 90000-0000')
      await expect(linha('De Ontem')).toContainText(ONTEM.split('-').slice(1).reverse().join('/'))
      await expect(linha('De Ontem Reservada')).toContainText('Prefere não receber contato')
      await expect(linha('De Ontem Reservada')).not.toContainText('90000')
      await expect(linha('De Ontem Sem Assinar')).toHaveCount(0)
      await expect(linha('De Ontem Inativo')).toHaveCount(0)
      // Assinado, mas o aniversário é hoje.
      await expect(linha('Adulto')).toHaveCount(0)
      // R09: entregar é só na mesa.
      await expect(lista.getByRole('button')).toHaveCount(0)
      await page.context().close()
    }
    await Promise.all((['pastoral_dizimo', 'secretaria', 'paroco', 'admin'] as const).map(conferir))
  })

  test('DIZ-001-R01, R06 e R10: Tesouraria e Conselho abrem o módulo sem aniversário nem cartão', async ({
    browser,
  }) => {
    for (const papel of ['tesouraria', 'conselho_economico'] as const) {
      const page = await entrar(browser, CONTA_DO_PAPEL[papel])
      expect((await page.goto('/dizimo'))?.status(), papel).toBe(200)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Aniversários' })).toHaveCount(0)
      await expect(page.getByText(/cartões/i)).toHaveCount(0)
      await page.context().close()
    }
  })

  test('DIZ-001-R04 e R05: a Pastoral filtra a lista do mês', async ({ browser }) => {
    const page = await entrar(browser, CONTA_DO_PAPEL.pastoral_dizimo)
    const linha = (quem: string) => page.getByRole('row').filter({ hasText: nome(quem) })
    const mesAtual = nomeDaCompetencia(competenciaDe(hojeNaParoquia()))
    await page.goto('/dizimo')
    await page.getByRole('link', { name: 'Ver a lista do mês' }).click()

    await expect(page.getByRole('heading', { name: mesAtual })).toBeVisible()
    await expect(linha('Adulto')).toContainText('Assinado')
    await expect(linha('Adulto')).toContainText('Ainda não contribuiu')
    await expect(linha('Mirim')).toContainText('A preparar')
    await expect(linha('Inativo')).toHaveCount(0)

    await page.getByLabel('Situação do cartão').selectOption('A preparar')
    await page.getByRole('button', { name: 'Filtrar' }).click()
    await expect(page).toHaveURL(/situacao=a_preparar/)
    await expect(linha('Mirim')).toBeVisible()
    await expect(linha('Adulto')).toHaveCount(0)
    await expect(page.getByLabel('Situação do cartão')).toHaveValue('a_preparar')

    await expect(page.getByText('Filtro ligado: cartão "A preparar".')).toBeVisible()

    // Trocar de mês mantém o filtro.
    await page.getByRole('link', { name: 'Mês seguinte' }).click()
    await expect(page.getByRole('heading', { name: mesAtual })).toHaveCount(0)
    await expect(page).toHaveURL(/situacao=a_preparar/)

    await page.goto('/dizimo/aniversarios?mes=2027-13')
    await expect(page.getByRole('heading', { name: mesAtual })).toBeVisible()
    await page.getByLabel('Só quem contribuiu nos últimos três meses').check()
    await page.getByRole('button', { name: 'Filtrar' }).click()
    await expect(page).toHaveURL(/contribuiu=1/)
    await expect(linha('Adulto')).toHaveCount(0)
    await page.context().close()
  })

  test('DIZ-001-R07 e R11: a Pastoral marca, vê no histórico e desfaz', async ({ browser }) => {
    const page = await entrar(browser, CONTA_DO_PAPEL.pastoral_dizimo)
    const linha = (quem: string) => page.getByRole('row').filter({ hasText: nome(quem) })
    const modal = page.getByRole('dialog')
    const erros: string[] = []
    page.on('console', (m) => m.type() === 'error' && erros.push(m.text()))
    await page.goto('/dizimo/aniversarios')

    await page.getByLabel(`Selecionar ${nome('Mirim')}`).check()
    await page.getByLabel(`Selecionar ${nome('Reservada')}`).check()
    await page.getByRole('button', { name: 'Marcar 2 cartões como assinados' }).click()
    await expect(modal.getByRole('heading')).toHaveText('Marcar 2 cartões como assinados?')
    await modal.getByRole('button', { name: 'Marcar como assinado' }).click()
    await expect(page.getByText('2 cartões marcados como assinados.')).toBeVisible()
    await expect(linha('Mirim')).toContainText('Assinado')
    await expect(linha('Reservada')).toContainText('Assinado')
    await expect(linha('Vinculado')).toContainText('A preparar')

    await page.getByRole('button', { name: `Desfazer assinatura de ${nome('Mirim')}` }).click()
    await modal.getByRole('button', { name: 'Desfazer' }).click()
    await expect(page.getByText(/^Assinatura desfeita/)).toBeVisible()
    await expect(linha('Mirim')).toContainText('A preparar')

    await page.getByRole('link', { name: nome('Mirim') }).click()
    await expect(page.getByText('Marcou o cartão de aniversário como assinado')).toBeVisible()
    await expect(page.getByText('Desfez a assinatura do cartão de aniversário')).toBeVisible()

    // Longe do aniversário não se marca.
    await page.goto(
      `/dizimo/aniversarios?mes=${Number(hojeNaParoquia().slice(0, 4)) - 1}-${DIA.slice(3)}`,
    )
    await expect(linha('Vinculado')).toBeVisible()
    await expect(page.getByRole('button', { name: /^Marcar/ })).toHaveCount(0)
    await expect(page.getByText(/^Dá para marcar como assinado do mês anterior/)).toBeVisible()
    expect(erros).toEqual([])
    await page.context().close()
  })

  test('DIZ-001-R07: quem não é da Pastoral lê a lista e não marca', async ({ browser }) => {
    const conferir = async (papel: PapelSistema) => {
      const page = await entrar(browser, CONTA_DO_PAPEL[papel])
      await page.goto('/dizimo/aniversarios')
      await expect(page.getByRole('link', { name: nome('Vinculado') })).toBeVisible()
      await expect(page.getByRole('button', { name: /^(Marcar|Desfazer)/ })).toHaveCount(0)
      await expect(page.getByLabel(/^Selecionar/)).toHaveCount(0)
      // R08: nem o aviso da mesa. A Secretaria depende da chave: `mesa.spec.ts`.
      if (papel !== 'secretaria') expect((await page.request.get(AVISO_DA_MESA)).status()).toBe(404)
      await page.context().close()
    }
    await Promise.all((['secretaria', 'paroco', 'admin'] as const).map(conferir))
  })

  test('DIZ-001-R05: para a Secretaria o filtro de contribuição não existe', async ({
    browser,
  }) => {
    const page = await entrar(browser, CONTA_DO_PAPEL.secretaria)
    await page.goto('/dizimo/aniversarios?contribuiu=1')
    await expect(page.getByRole('link', { name: nome('Adulto') })).toBeVisible()
    await expect(page.getByLabel('Situação do cartão')).toBeVisible()
    await expect(page.getByText(/contribuiu/i)).toHaveCount(0)
    await page.context().close()
  })

  test('DIZ-001-R03: o alerta do Painel geral aparece só para os três papéis', async ({
    browser,
  }) => {
    const conferir = async (papel: PapelSistema, ve: boolean) => {
      const page = await entrar(browser, CONTA_DO_PAPEL[papel])
      await expect(page.getByRole('heading', { name: 'Onde você pode trabalhar' })).toBeVisible()
      await expect(page.getByText(/^\d+ aniversários? hoje/), papel).toHaveCount(ve ? 1 : 0)
      await expect(page.getByRole('main'), papel).not.toContainText(PREFIXO)
      if (ve) {
        await page.getByRole('link', { name: 'Ver aniversários' }).click()
        await expect(page).toHaveURL('/dizimo/aniversarios')
      }
      await page.context().close()
    }
    await Promise.all([
      conferir('pastoral_dizimo', true),
      conferir('secretaria', true),
      conferir('paroco', true),
      conferir('admin', false),
      conferir('cantina', false),
    ])
  })
})

test('DIZ-001-R04: quem não lê o cadastro recebe "não encontrado" na lista do mês', async ({
  browser,
}) => {
  const recusar = async (papel: PapelSistema) => {
    const page = await entrar(browser, CONTA_DO_PAPEL[papel])
    expect((await page.goto('/dizimo/aniversarios'))?.status(), papel).toBe(404)
    expect((await page.request.get(AVISO_DA_MESA)).status(), papel).toBe(404)
    await page.context().close()
  }
  await Promise.all(
    (['tesouraria', 'conselho_economico', 'cantina', 'acao_social'] as const).map(recusar),
  )
})
