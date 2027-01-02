import 'server-only'

import { exigirPapel } from '@/lib/auth/guards'
import { temAlgumPapel } from '@/lib/auth/papeis'
import { hojeNaParoquia } from '@/lib/hoje'

import { quemAcompanhar } from '../../dominio/acompanhamento'
import { paginar } from '../../dominio/paginacao'
import { buscarAtivosComUltima, buscarInicioDoUso } from '../dados/acompanhamento'
import { DEFINEM_INICIO, VEEM_CONTRIBUICAO } from '../papeis'

// Leitura para RSC, sem 'use server': com a diretiva viraria endpoint público.

/** DIZ-003-R02. A Secretaria não: não pode saber se alguém contribuiu. */
export async function consultarAcompanhamento(pagina: unknown) {
  const papeis = await exigirPapel(...VEEM_CONTRIBUICAO)
  const inicio = await buscarInicioDoUso()
  const hoje = hojeNaParoquia()
  const pessoas = inicio ? quemAcompanhar(await buscarAtivosComUltima(), inicio, hoje) : []
  const { itens, ...onde } = paginar(pessoas, pagina)
  return {
    inicio,
    hoje,
    define: temAlgumPapel(papeis, DEFINEM_INICIO),
    pessoas: itens.map(({ id, codigo, nome, contato, observacaoContato, ultima }) => ({
      id,
      codigo,
      nome,
      contato,
      observacaoContato,
      ultima,
    })),
    total: pessoas.length,
    ...onde,
  }
}
