import 'server-only'

import { exigirPapel } from '@/lib/auth/guards'
import { ehUuid } from '@/lib/uuid'

import {
  enderecoDeCompletar,
  enderecoDoProximo,
  fraseDoQueFalta,
  lerFalta,
  listarACompletar,
  oQueFalta,
  proximoACompletar,
} from '../../dominio/completar'
import { buscarAtivos } from '../dados/completar'
import { ESCREVEM_CADASTRO } from '../papeis'
import { buscarParecidos } from './buscar-dizimistas'

// Leitura para RSC, sem 'use server': com a diretiva viraria endpoint público.

/** Os cadastros a completar (DIZ-003-R04). O Pároco lê o cadastro, mas não o altera. */
export async function consultarACompletar(endereco: {
  falta?: unknown
  pagina?: unknown
  fim?: unknown
}) {
  await exigirPapel(...ESCREVEM_CADASTRO)
  const falta = lerFalta(endereco.falta)
  const lista = listarACompletar(await buscarAtivos(), { falta, pagina: endereco.pagina })
  return {
    ...lista,
    falta,
    chegouAoFim: endereco.fim === '1',
    // À tela vai a frase, e não os dados que a formaram.
    pessoas: lista.pessoas.map((p) => ({
      id: p.id,
      codigo: p.codigo,
      nome: p.nome,
      frase: fraseDoQueFalta(p),
    })),
  }
}

/** Um cadastro da lista, só com o que falta nele (DIZ-003-R05). `null`: não existe ou está inativo. */
export async function consultarUmACompletar(id: string, filtro: unknown) {
  await exigirPapel(...ESCREVEM_CADASTRO)
  if (!ehUuid(id)) return null
  const falta = lerFalta(filtro)
  const ativos = await buscarAtivos()
  const pessoa = ativos.find((p) => p.id === id)
  if (!pessoa) return null
  const faltas = oQueFalta(pessoa)
  return {
    falta,
    faltas,
    nome: pessoa.nome,
    codigo: pessoa.codigo,
    telefone: faltas.includes('telefone') ? pessoa.telefone : null,
    parecidos: faltas.includes('repetido')
      ? await buscarParecidos(pessoa.nome, pessoa.telefone ?? '', id)
      : [],
    lista: enderecoDeCompletar({ falta }),
    proximo: enderecoDoProximo(proximoACompletar(ativos, id, falta), falta),
  }
}
