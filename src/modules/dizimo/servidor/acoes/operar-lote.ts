'use server'

import { revalidatePath } from 'next/cache'

import { exigirPapel } from '@/lib/auth/guards'
import { lerValor } from '@/lib/dinheiro'
import type { TablesInsert } from '@/lib/db/tipos-supabase'
import { hojeNaParoquia } from '@/lib/hoje'
import { criarClienteServidor } from '@/lib/supabase/server'
import { ehUuid } from '@/lib/uuid'

import { somarMeses } from '../../dominio/competencia'
import type { PedidoAprovacao, PedidoIndicacao, PedidoPassagem } from '../../dominio/conferencia'
import type { DecisaoCorrecao } from '../../dominio/correcao'
import { ehDataIso, type DataIso } from '../../dominio/data'
import { resumirHistorico, type EventoHistorico } from '../../dominio/historico'
import { FORMAS, type Forma } from '../../dominio/lote'
import {
  MAXIMO_MESES,
  MINIMO_MOTIVO,
  ORIGENS,
  type OrigemLote,
  type PedidoCorrecao,
  type PedidoFechamento,
  type PedidoRegistro,
  type ResultadoMesa,
} from '../../dominio/mesa'
import { exigirLeituraDeLotes, exigirOperacaoDeLotes } from '../acesso-lotes'
import {
  buscarHistoricoDoLote,
  buscarLoteDaMissa,
  buscarRepetida,
  buscarResumos,
} from '../dados/lotes'
import {
  CONFEREM_LOTES,
  DECIDEM_CORRECAO,
  LEEM_LOTES,
  OPERAM_LOTES,
  PASSAM_FECHAMENTO,
} from '../papeis'

// Os argumentos vêm do navegador: o tipo do TypeScript não vale nada aqui.
// A autoria (`aberto_por`, `lancado_por`) falta de propósito nos inserts: o banco
// carimba a da sessão e recusa quem tentar enviá-la.
const INVALIDO: ResultadoMesa = { erro: 'Pedido inválido. Recarregue a página e tente de novo.' }

const texto = (valor: unknown, limite = 500) =>
  typeof valor === 'string' ? valor.trim().slice(0, limite) : ''
const ehCompetencia = (valor: unknown): valor is DataIso =>
  ehDataIso(valor) && valor.endsWith('-01')
const ehForma = (valor: unknown): valor is Forma => FORMAS.includes(valor as Forma)
const ehObjeto = (valor: unknown): valor is object => typeof valor === 'object' && valor !== null

function traduzir(erro: { code?: string }): ResultadoMesa {
  switch (erro.code) {
    case 'PS002':
      return {
        erro: 'O contado não bate com o que está registrado agora. Confira a diferença e escreva a justificativa.',
      }
    case 'PS003':
      return { erro: 'Este lote já foi fechado, talvez no outro computador. Nada foi gravado.' }
    case 'PS004':
      return { erro: 'Este registro já foi estornado, talvez no outro computador.' }
    case 'PS009':
      return { erro: 'O fechamento deste lote é de outra pessoa. Nada foi gravado.' }
    case 'PS010':
      return { erro: 'Falta a aprovação de quem trabalhou no lote. Nada foi gravado.' }
    case 'PS011':
      return { erro: 'Não há conferência a fazer neste lote agora. Recarregue a página.' }
    case 'PS012':
      return { erro: 'Quem fecha o lote não pode aprovar.' }
    case 'PS013':
      return { erro: 'O lote mudou agora há pouco. Confira de novo antes de aprovar.' }
    case 'PS014':
      return { erro: 'Esta pessoa não pode ser indicada. Escolha outra.' }
    case 'PS015':
      return { erro: 'Não falta mais a aprovação desta pessoa. Nada foi gravado.' }
    case 'PS016':
      return { erro: 'Este lote já foi fechado. Recarregue a página e peça a correção.' }
    case 'PS017':
      return { erro: 'Este registro já tem um pedido esperando aprovação. Veja no alto da tela.' }
    case 'PS018':
      return { erro: 'Quem pediu a correção não pode decidir.' }
    case 'PS019':
      return { erro: 'Outra pessoa já decidiu este pedido.' }
    case 'PS020':
      return { erro: 'Este lote está aberto. Recarregue a página e corrija direto.' }
    case 'P0002':
      return { erro: 'Não encontrei este registro. Recarregue a página.' }
    case '42501':
      return { erro: 'Seu acesso não permite fazer isto neste lote.' }
    default:
      // A mensagem do Postgres pode citar a linha recusada: só o código vai ao log.
      console.error('operar-lote:', erro.code)
      return { erro: 'Não foi possível salvar. Tente de novo em alguns instantes.' }
  }
}

export async function abrirLote(pedido: {
  origem: string
  data: string
  horario: string
  recebidoPor: string
  /** Já viu que o dia tem lote da Secretaria, e quer outro. */
  confirmado: boolean
}): Promise<ResultadoMesa> {
  const papeis = await exigirPapel(...OPERAM_LOTES)
  const { pastoral } = await exigirOperacaoDeLotes(papeis)
  if (!ehObjeto(pedido) || !ORIGENS.includes(pedido.origem as OrigemLote)) return INVALIDO
  const origem = pedido.origem as OrigemLote
  if (!pastoral && origem !== 'secretaria') return INVALIDO

  if (!ehDataIso(pedido.data)) return { erros: { data: 'Escolha a data.' } }
  if (pedido.data > hojeNaParoquia()) return { erros: { data: 'Esta data ainda não chegou.' } }
  const horario = origem === 'missa' ? texto(pedido.horario) : null
  if (horario !== null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(horario)) {
    return { erros: { horario: 'Escolha o horário da missa.' } }
  }

  // Aviso, e não trava: com a chave ligada, duas pessoas da Secretaria podem ter,
  // cada uma, o próprio lote no mesmo dia.
  if (origem === 'secretaria' && pedido.confirmado !== true) {
    const doDia = await buscarResumos({ inicio: pedido.data, fim: pedido.data })
    const existentes = doDia.filter((l) => l.origem === 'secretaria')
    if (existentes.length > 0) return { existentes }
  }

  const supabase = await criarClienteServidor()
  const { data, error } = await supabase
    .from('lote_lancamento')
    .insert({
      origem,
      data: pedido.data,
      horario,
      recebido_por: origem === 'secretaria' ? texto(pedido.recebidoPor, 150) || null : null,
    } as TablesInsert<'lote_lancamento'>)
    .select('id')
    .single()

  if (error?.code === '23505') {
    // O outro computador abriu antes. É o mesmo lote: entra nele.
    const id = await buscarLoteDaMissa(pedido.data, horario!)
    return id ? { id } : INVALIDO
  }
  if (error) return traduzir(error)
  revalidatePath('/dizimo', 'layout')
  return { id: data.id }
}

export async function mudarHorario(lote: string, horario: string): Promise<ResultadoMesa> {
  const papeis = await exigirPapel(...OPERAM_LOTES)
  await exigirOperacaoDeLotes(papeis)
  if (!ehUuid(lote)) return INVALIDO
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(texto(horario))) {
    return { erros: { horario: 'Escolha o horário da missa.' } }
  }
  const supabase = await criarClienteServidor()
  const { data, error } = await supabase
    .from('lote_lancamento')
    .update({ horario })
    .eq('id', lote)
    .eq('origem', 'missa')
    .select('id')
  if (error?.code === '23505') {
    return { erros: { horario: 'Já existe um lote desta missa. Registre nele.' } }
  }
  if (error) return traduzir(error)
  if (data.length === 0) return traduzir({ code: 'P0002' })
  revalidatePath('/dizimo', 'layout')
  return { id: lote }
}

export async function registrarContribuicao(pedido: PedidoRegistro): Promise<ResultadoMesa> {
  const papeis = await exigirPapel(...OPERAM_LOTES)
  await exigirOperacaoDeLotes(papeis)
  if (!ehObjeto(pedido) || !ehUuid(pedido.lote) || !ehUuid(pedido.envio)) return INVALIDO

  const { dizimista, forma, competencia, data, meses } = pedido
  const valor = lerValor(texto(pedido.valor))
  const erros: ResultadoMesa['erros'] = {}
  if (!ehUuid(dizimista)) erros.dizimista = 'Escolha a pessoa na lista.'
  if (!valor) erros.valor = 'Escreva o valor. Exemplo: 50,00.'
  if (!ehForma(forma)) erros.forma = 'Escolha a forma.'
  if (!ehCompetencia(competencia)) erros.competencia = 'Escolha o mês.'
  if (!Number.isInteger(meses) || meses < 1 || meses > MAXIMO_MESES)
    erros.meses = 'Escolha quantos.'
  if (!ehDataIso(data)) erros.data = 'Escolha a data.'
  else if (data > hojeNaParoquia()) erros.data = 'Esta data ainda não chegou.'
  if (Object.keys(erros).length > 0 || !valor || !ehForma(forma)) return { erros }

  if (pedido.confirmado !== true) {
    const repetida = await buscarRepetida({ dizimista, valor, forma, data, envio: pedido.envio })
    if (repetida) return { repetida }
  }

  const supabase = await criarClienteServidor()
  // Um comando só: ou entram todos os meses, ou nenhum.
  const { error } = await supabase.from('contribuicao').insert(
    Array.from(
      { length: meses },
      (_, i) =>
        ({
          lote_id: pedido.lote,
          dizimista_id: dizimista,
          competencia: somarMeses(competencia, i),
          valor,
          forma,
          data_pagamento: data,
          envio_id: pedido.envio,
        }) as TablesInsert<'contribuicao'>,
    ),
  )
  if (error?.code === '23505') {
    // Reenvio: a primeira tentativa gravou e a resposta se perdeu.
    const { count } = await supabase
      .from('contribuicao')
      .select('id', { count: 'exact', head: true })
      .eq('envio_id', pedido.envio)
      .eq('lote_id', pedido.lote)
      .eq('dizimista_id', dizimista)
      .eq('valor', valor)
      .eq('forma', forma)
    return count === meses
      ? {}
      : {
          envioUsado: true,
          erro: 'A tentativa anterior foi gravada, com outros dados. Confira na lista antes de registrar de novo.',
        }
  }
  return error ? traduzir(error) : {}
}

function lerMotivo(valor: unknown) {
  const motivo = texto(valor)
  return motivo.length >= MINIMO_MOTIVO ? motivo : null
}
const MOTIVO_CURTO = `Escreva o motivo com pelo menos ${MINIMO_MOTIVO} letras.`

export async function estornarContribuicao(id: string, motivo: string): Promise<ResultadoMesa> {
  const papeis = await exigirPapel(...OPERAM_LOTES)
  await exigirOperacaoDeLotes(papeis)
  if (!ehUuid(id)) return INVALIDO
  const lido = lerMotivo(motivo)
  if (!lido) return { erros: { motivo: MOTIVO_CURTO } }

  const supabase = await criarClienteServidor()
  const { data, error } = await supabase
    .from('contribuicao')
    .update({ motivo_estorno: lido })
    .eq('id', id)
    .select('id')
  if (error) return traduzir(error)
  return data.length === 0 ? traduzir({ code: 'P0002' }) : {}
}

/** Os argumentos da correção, direta ou pedida, ou o que há de errado neles. */
function lerCorrecao(pedido: PedidoCorrecao) {
  const { dizimista, forma, competencia } = pedido
  const valor = lerValor(texto(pedido.valor))
  const motivo = lerMotivo(pedido.motivo)
  const erros: ResultadoMesa['erros'] = {}
  if (!ehUuid(dizimista)) erros.dizimista = 'Escolha a pessoa na lista.'
  if (!valor) erros.valor = 'Escreva o valor. Exemplo: 50,00.'
  if (!ehForma(forma)) erros.forma = 'Escolha a forma.'
  if (!ehCompetencia(competencia)) erros.competencia = 'Escolha o mês.'
  if (!motivo) erros.motivo = MOTIVO_CURTO
  if (Object.keys(erros).length > 0 || !valor || !motivo || !ehForma(forma)) return { erros }
  return {
    argumentos: {
      p_contribuicao: pedido.contribuicao,
      p_motivo: motivo,
      p_envio: pedido.envio,
      p_dizimista: dizimista,
      p_competencia: competencia,
      p_valor: valor,
      p_forma: forma,
    },
  }
}

/** Estorno e novo registro numa transação só. Em lote aberto. */
export async function corrigirContribuicao(pedido: PedidoCorrecao): Promise<ResultadoMesa> {
  const papeis = await exigirPapel(...OPERAM_LOTES)
  await exigirOperacaoDeLotes(papeis)
  if (!ehObjeto(pedido) || !ehUuid(pedido.contribuicao) || !ehUuid(pedido.envio)) return INVALIDO
  const { erros, argumentos } = lerCorrecao(pedido)
  if (erros) return { erros }
  const supabase = await criarClienteServidor()
  const { error } = await supabase.rpc('corrigir_contribuicao', argumentos)
  return error ? traduzir(error) : {}
}

/** DIZ-004-R10: em lote fechado, a contribuição só muda quando outra pessoa aprova. */
export async function pedirCorrecao(pedido: PedidoCorrecao): Promise<ResultadoMesa> {
  const papeis = await exigirPapel(...OPERAM_LOTES)
  await exigirOperacaoDeLotes(papeis)
  if (!ehObjeto(pedido) || !ehUuid(pedido.contribuicao) || !ehUuid(pedido.envio)) return INVALIDO
  const { erros, argumentos } = lerCorrecao(pedido)
  if (erros) return { erros }
  const supabase = await criarClienteServidor()
  const { error } = await supabase.rpc('pedir_correcao', argumentos)
  return error ? traduzir(error) : {}
}

export async function pedirEstorno(id: string, motivo: string): Promise<ResultadoMesa> {
  const papeis = await exigirPapel(...OPERAM_LOTES)
  await exigirOperacaoDeLotes(papeis)
  if (!ehUuid(id)) return INVALIDO
  const lido = lerMotivo(motivo)
  if (!lido) return { erros: { motivo: MOTIVO_CURTO } }
  const supabase = await criarClienteServidor()
  const { error } = await supabase.rpc('pedir_correcao', { p_contribuicao: id, p_motivo: lido })
  return error ? traduzir(error) : {}
}

export async function decidirCorrecao(decisao: DecisaoCorrecao): Promise<ResultadoMesa> {
  await exigirPapel(...DECIDEM_CORRECAO)
  if (!ehObjeto(decisao) || !ehUuid(decisao.id) || typeof decisao.aprova !== 'boolean') {
    return INVALIDO
  }
  const motivo = decisao.aprova ? undefined : lerMotivo(decisao.motivo)
  if (motivo === null) return { erros: { motivo: MOTIVO_CURTO } }
  const supabase = await criarClienteServidor()
  const { error } = await supabase.rpc('decidir_correcao', {
    p_pedido: decisao.id,
    p_aprova: decisao.aprova,
    p_motivo: motivo,
  })
  if (error) return traduzir(error)
  revalidatePath('/dizimo', 'layout')
  return {}
}

/** Os três valores e a justificativa, ou o que há de errado neles. */
function lerContado(pedido: PedidoFechamento) {
  const erros: ResultadoMesa['erros'] = {}
  const contado: Partial<Record<'dinheiro' | 'debito' | 'credito', number>> = {}
  for (const forma of ['dinheiro', 'debito', 'credito'] as const) {
    const escrito = texto(pedido[forma])
    // Vazio é "não informado", e só o cartão pode. Quem exige o dinheiro é o banco,
    // que sabe se o lote é de PIX.
    if (!escrito) continue
    const valor = lerValor(escrito)
    if (valor === null) erros[forma] = 'Escreva o valor. Exemplo: 350,00.'
    else contado[forma] = valor
  }
  if (Object.keys(erros).length > 0) return { erros }
  return {
    argumentos: {
      p_lote: pedido.lote,
      p_dinheiro: contado.dinheiro,
      p_debito: contado.debito,
      p_credito: contado.credito,
      p_justificativa: texto(pedido.justificativa) || undefined,
    },
  }
}

function concluirFechamento(erro: { code?: string } | null): ResultadoMesa {
  if (erro?.code === '23514') {
    return { erros: { dinheiro: 'Escreva o dinheiro contado. Se não houve, escreva 0.' } }
  }
  if (erro) return traduzir(erro)
  revalidatePath('/dizimo', 'layout')
  return {}
}

/** DIZ-004-R02. Pedir de novo com outro valor derruba as aprovações. */
export async function pedirConferencia(pedido: PedidoFechamento): Promise<ResultadoMesa> {
  const papeis = await exigirPapel(...OPERAM_LOTES)
  await exigirOperacaoDeLotes(papeis)
  if (!ehObjeto(pedido) || !ehUuid(pedido.lote)) return INVALIDO
  const { erros, argumentos } = lerContado(pedido)
  if (erros) return { erros }
  const supabase = await criarClienteServidor()
  const { error } = await supabase.rpc('pedir_conferencia', argumentos)
  return concluirFechamento(error)
}

/** Depois da conferência, os valores vão vazios: vale o que foi aprovado. */
export async function fecharLote(pedido: PedidoFechamento): Promise<ResultadoMesa> {
  const papeis = await exigirPapel(...OPERAM_LOTES)
  await exigirOperacaoDeLotes(papeis)
  if (!ehObjeto(pedido) || !ehUuid(pedido.lote)) return INVALIDO
  const { erros, argumentos } = lerContado(pedido)
  if (erros) return { erros }
  const supabase = await criarClienteServidor()
  const { error } = await supabase.rpc('fechar_lote', argumentos)
  return concluirFechamento(error)
}

export async function aprovarLote(pedido: PedidoAprovacao): Promise<ResultadoMesa> {
  const papeis = await exigirPapel(...CONFEREM_LOTES)
  await exigirLeituraDeLotes(papeis)
  if (!ehObjeto(pedido) || !ehUuid(pedido.lote) || !Number.isInteger(pedido.versao)) return INVALIDO
  const supabase = await criarClienteServidor()
  const { error } = await supabase.rpc('aprovar_lote', {
    p_lote: pedido.lote,
    p_versao: pedido.versao,
  })
  if (error?.code === 'PS002') {
    return {
      erro: 'O contado não bate com o registrado, e falta a justificativa. Avise quem fecha o lote.',
    }
  }
  return error ? traduzir(error) : {}
}

/** O que as duas indicações têm em comum, ou o que há de errado nele. */
function lerIndicacao(pedido: PedidoPassagem) {
  const erros: ResultadoMesa['erros'] = {}
  const motivo = lerMotivo(pedido.motivo)
  if (!ehUuid(pedido.indicado)) erros.indicado = 'Escolha a pessoa.'
  if (!motivo) erros.motivo = MOTIVO_CURTO
  return {
    erros,
    comum: { p_lote: pedido.lote, p_indicado: pedido.indicado, p_motivo: motivo ?? '' },
  }
}

/** DIZ-004-R05. Quem fecha também indica: isso, só o banco sabe. */
export async function indicarConferente(pedido: PedidoIndicacao): Promise<ResultadoMesa> {
  const papeis = await exigirPapel(...CONFEREM_LOTES)
  await exigirLeituraDeLotes(papeis)
  if (!ehObjeto(pedido) || !ehUuid(pedido.lote)) return INVALIDO
  const { erros, comum } = lerIndicacao(pedido)
  if (!ehUuid(pedido.noLugarDe)) erros.no_lugar_de = 'Escolha a pessoa.'
  if (Object.keys(erros).length > 0) return { erros }

  const supabase = await criarClienteServidor()
  const { error } = await supabase.rpc('indicar_conferente', {
    ...comum,
    p_no_lugar_de: pedido.noLugarDe,
  })
  return error ? traduzir(error) : {}
}

/** DIZ-004-R06. */
export async function passarFechamento(pedido: PedidoPassagem): Promise<ResultadoMesa> {
  await exigirPapel(...PASSAM_FECHAMENTO)
  if (!ehObjeto(pedido) || !ehUuid(pedido.lote)) return INVALIDO
  const { erros, comum } = lerIndicacao(pedido)
  if (Object.keys(erros).length > 0) return { erros }

  const supabase = await criarClienteServidor()
  const { error } = await supabase.rpc('passar_fechamento', comum)
  return error ? traduzir(error) : {}
}

/** Sob demanda: numa missa cheia são centenas de linhas que quase ninguém abre. */
export async function verHistoricoDoLote(id: string): Promise<EventoHistorico[]> {
  const papeis = await exigirPapel(...LEEM_LOTES)
  await exigirLeituraDeLotes(papeis)
  return ehUuid(id) ? resumirHistorico(await buscarHistoricoDoLote(id)) : []
}
