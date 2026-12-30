import { expect, test } from '@playwright/test'

import { hojeNaParoquia } from '@/lib/hoje'

import { clienteDoPapel } from '../setup/clientes'
import { limparDizimo } from '../setup/limpeza-dizimo'
import { CONTA_DO_PAPEL } from '../setup/matriz-rbac'
import { entrar } from './apoio'

const PREFIXO = 'Teste Aniversário'
/** `dd/mm`, como a tela mostra. */
const DIA = hojeNaParoquia().split('-').slice(1).reverse().join('/')
const CARIMBO = Date.now()
const nome = (quem: string) => `${PREFIXO} ${quem} ${CARIMBO}`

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
    await inscrever('Reservada', { preferencia_contato: 'nenhum' })
    await inscrever('Sem Data', { nascimento_dia: null, nascimento_mes: null })
    const { error } = await pastoral.rpc('mudar_situacao_dizimista', {
      p_id: (await inscrever('Inativo')).id,
      p_ativo: false,
      p_motivo: 'Teste',
    })
    if (error) throw error
  })
  test.afterAll(() => limparDizimo([], PREFIXO))

  test('DIZ-001-R01 e R02: quem lê o cadastro vê os aniversários e o contato', async ({
    browser,
  }) => {
    const conferir = async (papel: 'pastoral_dizimo' | 'secretaria' | 'paroco' | 'admin') => {
      const page = await entrar(browser, CONTA_DO_PAPEL[papel])
      await page.goto('/dizimo')
      const hoje = page.getByRole('rowgroup', { name: /^Hoje/ })
      const linha = (quem: string) =>
        hoje.getByRole('row').filter({ has: page.getByRole('link', { name: nome(quem) }) })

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
})

test('DIZ-001-R01: Tesouraria e Conselho abrem o módulo sem a seção', async ({ browser }) => {
  for (const papel of ['tesouraria', 'conselho_economico'] as const) {
    const page = await entrar(browser, CONTA_DO_PAPEL[papel])
    expect((await page.goto('/dizimo'))?.status(), papel).toBe(200)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Aniversários' })).toHaveCount(0)
    await page.context().close()
  }
})
