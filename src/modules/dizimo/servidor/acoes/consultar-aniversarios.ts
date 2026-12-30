import 'server-only'

import { exigirPapel } from '@/lib/auth/guards'
import { temAlgumPapel } from '@/lib/auth/papeis'
import { hojeNaParoquia } from '@/lib/hoje'

import { agruparAniversarios, fraseDoAlerta, mesesDoPainel } from '../../dominio/aniversario'
import {
  fraseDePreparar,
  lerSituacao,
  mesAPreparar,
  mesesDosNaoRetirados,
  naoRetirados,
  podeAssinar,
  type FiltrosDoMes,
} from '../../dominio/cartao'
import { lerMes } from '../../dominio/competencia'
import { buscarAniversariantes, buscarCartoesDoMes } from '../dados/aniversarios'
import { LEEM_CADASTRO, PREPARAM_CARTAO, veAlertaDeAniversarios, veContribuicao } from '../papeis'

// Leitura para RSC, sem 'use server': com a diretiva viraria endpoint público.

/** Os aniversários (DIZ-001-R01) e os avisos de cartão (R06 e R10). */
export async function consultarAniversariosDoPainel() {
  const papeis = await exigirPapel(...LEEM_CADASTRO)
  const hoje = hojeNaParoquia()
  const meses = [...new Set([...mesesDoPainel(hoje), ...mesesDosNaoRetirados(hoje)])]
  const [pessoas, preparar] = await Promise.all([
    buscarAniversariantes(meses),
    temAlgumPapel(papeis, PREPARAM_CARTAO) ? avisoDePreparar(hoje) : null,
  ])
  return {
    grupos: agruparAniversarios(pessoas, hoje),
    naoRetirados: naoRetirados(pessoas, hoje),
    preparar,
  }
}

async function avisoDePreparar(hoje: string) {
  const inicio = mesAPreparar(hoje)
  if (!inicio) return null
  const { pessoas } = await buscarCartoesDoMes(inicio, {
    situacao: 'a_preparar',
    contribuiu: false,
  })
  const frase = fraseDePreparar(inicio, pessoas.length)
  return frase ? { frase, inicio } : null
}

async function agruparDeHoje() {
  const hoje = hojeNaParoquia()
  return agruparAniversarios(await buscarAniversariantes(mesesDoPainel(hoje)), hoje)
}

/** Só a contagem, sem nomes (DIZ-001-R03). `null`: sem alerta para mostrar. */
export async function consultarAlertaDeAniversarios(): Promise<string | null> {
  // Sem papel exigido: todos abrem o Painel geral, e 404 aqui o derrubaria.
  if (!veAlertaDeAniversarios(await exigirPapel())) return null
  const { hoje, semana } = await agruparDeHoje()
  return fraseDoAlerta({ hoje: hoje.length, semana: semana.length })
}

/** A lista do mês, com a situação dos cartões (DIZ-001-R04 e R05). */
export async function consultarAniversariosDoMes(endereco: {
  mes?: unknown
  situacao?: unknown
  contribuiu?: unknown
}) {
  const papeis = await exigirPapel(...LEEM_CADASTRO)
  const filtraContribuicao = veContribuicao(papeis)
  const hoje = hojeNaParoquia()
  const inicio = lerMes(endereco.mes, hoje)
  const filtros: FiltrosDoMes = {
    situacao: lerSituacao(endereco.situacao),
    contribuiu: filtraContribuicao && endereco.contribuiu === '1',
  }
  return {
    inicio,
    filtros,
    filtraContribuicao,
    prepara: temAlgumPapel(papeis, PREPARAM_CARTAO),
    noPrazo: podeAssinar(inicio, hoje),
    ...(await buscarCartoesDoMes(inicio, filtros)),
  }
}
