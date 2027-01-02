'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

import { exigirPapel } from '@/lib/auth/guards'
import { hojeNaParoquia } from '@/lib/hoje'
import { criarClienteServidor } from '@/lib/supabase/server'
import { ehUuid } from '@/lib/uuid'

import { PENDENCIAS, type ResultadoCadastro } from '../../dominio/cadastro'
import {
  enderecoDoProximo,
  lerFalta,
  proximoACompletar,
  type CadastroACompletar,
  type ResultadoCompletar,
  type ResultadoSugestao,
} from '../../dominio/completar'
import { exigirOperacaoDeLotes } from '../acesso-lotes'
import { buscarAtivo, buscarAtivos } from '../dados/completar'
import { buscarIdPorCodigo } from '../dados/dizimistas'
import { lerCadastro, lerCompletar, type DadosCadastro } from '../leitura-cadastro'
import { ESCREVEM_CADASTRO, OPERAM_LOTES } from '../papeis'

const INVALIDO: ResultadoCadastro = {
  erro: 'Pedido inválido. Recarregue a página e tente de novo.',
}

function traduzir(erro: { code?: string; message: string }): ResultadoCadastro {
  switch (erro.code) {
    case 'P0002':
      return { erro: 'Este cadastro não existe mais. Volte para a lista.' }
    case '42501':
      return { erro: 'Seu acesso não permite alterar dizimistas.' }
    default:
      // A mensagem do Postgres pode citar a linha recusada: só o código vai ao log.
      console.error('gravar-dizimista:', erro.code)
      return { erro: 'Não foi possível salvar. Confira os campos e tente de novo.' }
  }
}

async function acharResponsavel(
  codigo: number | null,
  id?: string,
): Promise<ResultadoCadastro | { responsavel: string | null }> {
  if (codigo === null) return { responsavel: null }
  const responsavel = await buscarIdPorCodigo(codigo)
  if (!responsavel) return { erros: { responsavel_codigo: 'Não há dizimista com este código.' } }
  if (responsavel === id) {
    return { erros: { responsavel_codigo: 'Este é o código da própria criança.' } }
  }
  return { responsavel }
}

async function ler(
  formulario: FormData,
  id?: string,
): Promise<ResultadoCadastro | { dados: DadosCadastro }> {
  const lido = lerCadastro(formulario, hojeNaParoquia())
  if ('erros' in lido) return lido

  const achado = await acharResponsavel(lido.codigoResponsavel, id)
  if (!('responsavel' in achado)) return achado
  return { dados: { ...lido.dados, responsavel_dizimista_id: achado.responsavel } }
}

export async function inscreverDizimista(formulario: FormData): Promise<ResultadoCadastro> {
  await exigirPapel(...ESCREVEM_CADASTRO)
  if (!(formulario instanceof FormData)) return INVALIDO
  const lido = await ler(formulario)
  if (!('dados' in lido)) return lido

  const supabase = await criarClienteServidor()
  const { data, error } = await supabase.rpc('inscrever_dizimista', { p_dados: lido.dados })
  if (error) return traduzir(error)

  revalidatePath('/dizimo', 'layout')
  return { id: data[0]!.id }
}

export async function atualizarDizimista(
  id: string,
  formulario: FormData,
): Promise<ResultadoCadastro> {
  await exigirPapel(...ESCREVEM_CADASTRO)
  if (!ehUuid(id) || !(formulario instanceof FormData)) return INVALIDO
  const lido = await ler(formulario, id)
  if (!('dados' in lido)) return lido

  const supabase = await criarClienteServidor()
  const { error } = await supabase.rpc('atualizar_dizimista', { p_id: id, p_dados: lido.dados })
  if (error) return traduzir(error)

  revalidatePath('/dizimo', 'layout')
  return { id }
}

/** Só o que foi preenchido e ainda falta. `vazio`: nada a gravar. */
async function gravarOQueFalta(
  pessoa: CadastroACompletar,
  formulario: FormData,
): Promise<ResultadoCompletar & { vazio?: boolean }> {
  const lido = lerCompletar(formulario, pessoa, hojeNaParoquia())
  if ('erros' in lido) return lido
  const { dados, codigoResponsavel, mantidos } = lido
  if (codigoResponsavel !== null) {
    const achado = await acharResponsavel(codigoResponsavel, pessoa.id)
    if (!('responsavel' in achado)) return achado
    dados.responsavel_dizimista_id = achado.responsavel
  }

  if (Object.keys(dados).length > 0) {
    const supabase = await criarClienteServidor()
    const { error } = await supabase.rpc('atualizar_dizimista', {
      p_id: pessoa.id,
      p_dados: dados,
    })
    if (error) return traduzir(error)
  } else if (mantidos.length === 0) {
    return { vazio: true }
  }
  revalidatePath('/dizimo', 'layout')
  return mantidos.length > 0 ? { mantidos } : {}
}

/** DIZ-003-R05: grava e vai ao próximo da lista. */
export async function completarCadastro(
  id: string,
  filtro: string | null,
  formulario: FormData,
): Promise<ResultadoCompletar> {
  await exigirPapel(...ESCREVEM_CADASTRO)
  if (!ehUuid(id) || !(formulario instanceof FormData)) return INVALIDO
  const falta = lerFalta(filtro)
  const ativos = await buscarAtivos()
  const pessoa = ativos.find((p) => p.id === id)
  if (!pessoa) return { erro: 'Este cadastro não está mais ativo. Use "Pular" para seguir.' }

  const { vazio, ...resultado } = await gravarOQueFalta(pessoa, formulario)
  if (vazio) return { erro: 'Nada foi preenchido. Para seguir sem gravar, use "Pular".' }
  // Com `mantidos`, fica na tela: seguir em silêncio esconderia que o valor não entrou.
  if (Object.keys(resultado).length > 0) return resultado
  redirect(enderecoDoProximo(proximoACompletar(ativos, id, falta), falta))
}

/** DIZ-003-R06: a sugestão da mesa. Quem pode é quem opera lotes. */
export async function completarNaMesa(
  id: string,
  formulario: FormData,
): Promise<ResultadoSugestao> {
  const papeis = await exigirPapel(...OPERAM_LOTES)
  await exigirOperacaoDeLotes(papeis)
  if (!ehUuid(id) || !(formulario instanceof FormData)) return INVALIDO
  const pessoa = await buscarAtivo(id)
  if (!pessoa) return { erro: 'Este cadastro não está mais ativo.' }

  const { vazio, mantidos, ...resultado } = await gravarOQueFalta(pessoa, formulario)
  if (vazio) return { erro: 'Preencha antes de salvar, ou siga sem responder.' }
  if (mantidos) {
    return { feito: 'Outra pessoa da equipe já tinha completado. Ficou o que ela gravou.' }
  }
  return Object.keys(resultado).length > 0 ? resultado : { feito: 'Informação salva no cadastro.' }
}

/** "Já conferi": tira o aviso que a importação deixou. */
export async function conferirPendencia(id: string, pendencia: string): Promise<ResultadoCadastro> {
  await exigirPapel(...ESCREVEM_CADASTRO)
  if (!ehUuid(id) || !Object.hasOwn(PENDENCIAS, pendencia) || !PENDENCIAS[pendencia]!.seConfere) {
    return INVALIDO
  }
  const supabase = await criarClienteServidor()
  const { error } = await supabase.rpc('atualizar_dizimista', {
    p_id: id,
    p_dados: { pendencias_resolvidas: [pendencia] },
  })
  if (error) return traduzir(error)

  revalidatePath('/dizimo', 'layout')
  return { id }
}

export async function mudarSituacao(
  id: string,
  ativo: boolean,
  motivo: string,
): Promise<ResultadoCadastro> {
  await exigirPapel(...ESCREVEM_CADASTRO)
  if (!ehUuid(id) || typeof ativo !== 'boolean' || typeof motivo !== 'string') return INVALIDO
  if (!ativo && !motivo.trim()) return { erro: 'Escreva o motivo.' }

  const supabase = await criarClienteServidor()
  const { error } = await supabase.rpc('mudar_situacao_dizimista', {
    p_id: id,
    p_ativo: ativo,
    p_motivo: motivo.trim().slice(0, 300),
  })
  if (error) return traduzir(error)

  revalidatePath('/dizimo', 'layout')
  return { id }
}
