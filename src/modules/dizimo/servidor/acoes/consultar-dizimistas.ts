import 'server-only'

import { exigirPapel } from '@/lib/auth/guards'
import { ehUuid } from '@/lib/uuid'

import { resumirHistorico } from '../../dominio/historico'
import { agruparPorEnvio } from '../../dominio/recibo'
import { buscarDizimista, buscarHistorico, buscarPagina } from '../dados/dizimistas'
import { buscarContribuicoesDaPessoa } from '../dados/recibos'
import { ESCREVEM_CADASTRO, escreveCadastro, LEEM_CADASTRO } from '../papeis'

// Leitura para RSC, sem 'use server': com a diretiva viraria endpoint público.

export async function consultarDizimistas() {
  const papeis = await exigirPapel(...LEEM_CADASTRO)
  return { ...(await buscarPagina('', 0)), escreve: escreveCadastro(papeis) }
}

export async function consultarFicha(id: string) {
  const papeis = await exigirPapel(...LEEM_CADASTRO)
  if (!ehUuid(id)) return null
  // A Secretaria não vê se alguém contribuiu, nem com a chave ligada (SDD, seção 7).
  const veContribuicoes = (['pastoral_dizimo', 'paroco', 'admin'] as const).some((papel) =>
    papeis.includes(papel),
  )
  const [dizimista, historico, contribuicoes] = await Promise.all([
    buscarDizimista(id),
    buscarHistorico(id),
    veContribuicoes ? buscarContribuicoesDaPessoa(id) : null,
  ])
  if (!dizimista) return null
  return {
    dizimista,
    historico: resumirHistorico(historico),
    escreve: escreveCadastro(papeis),
    contribuicoes: contribuicoes && agruparPorEnvio(contribuicoes),
    emiteRecibo: papeis.includes('pastoral_dizimo'),
  }
}

export async function consultarParaEditar(id: string) {
  await exigirPapel(...ESCREVEM_CADASTRO)
  return ehUuid(id) ? buscarDizimista(id) : null
}

/** Para a página de inscrição, que não busca nada mas também não abre a todos. */
export const exigirEscritaDeCadastro = () => exigirPapel(...ESCREVEM_CADASTRO)
