import 'server-only'

import type { Json } from '@/lib/db/tipos-supabase'
import { criarClienteServidor } from '@/lib/supabase/server'
import { palavrasDeBusca } from '@/modules/pessoas/dominio/nome'

import type { Dizimista, Endereco, ItemDizimista } from '../../dominio/cadastro'
import type { RegistroHistorico } from '../../dominio/historico'

// Caminho A em tudo: a RLS decide o que cada papel recebe.

export const TAMANHO_PAGINA = 50

const COLUNAS_ITEM =
  'nome, telefone, endereco, nascimento_dia, nascimento_mes, dizimista!inner(id, codigo, status)'

interface LinhaItem {
  nome: string
  telefone: string | null
  endereco: Json
  nascimento_dia: number | null
  nascimento_mes: number | null
  dizimista: { id: string; codigo: number; status: 'ativo' | 'inativo' }
}

const paraItem = (linha: LinhaItem): ItemDizimista => ({
  id: linha.dizimista.id,
  codigo: linha.dizimista.codigo,
  nome: linha.nome,
  telefone: linha.telefone,
  bairro: (linha.endereco as Endereco).bairro ?? null,
  aniversario:
    linha.nascimento_dia && linha.nascimento_mes
      ? { dia: linha.nascimento_dia, mes: linha.nascimento_mes }
      : null,
  ativo: linha.dizimista.status === 'ativo',
})

/** M09. Só números é código, e código é exato: "315" não traz o 3150. */
export async function buscarPagina(
  termo: string,
  inicio: number,
): Promise<{ itens: ItemDizimista[]; total: number }> {
  const supabase = await criarClienteServidor()
  let consulta = supabase.from('pessoa').select(COLUNAS_ITEM, { count: 'exact' })

  const limpo = termo.trim()
  if (/^\d+$/.test(limpo)) {
    if (limpo.length > 9) return { itens: [], total: 0 }
    consulta = consulta.eq('dizimista.codigo', Number(limpo))
  } else if (limpo) {
    const palavras = palavrasDeBusca(limpo)
    if (palavras.length === 0) return { itens: [], total: 0 }
    for (const palavra of palavras) consulta = consulta.like('nome_busca', `%${palavra}%`)
  }

  const { data, count, error } = await consulta
    .order('nome_busca')
    .order('id')
    .range(inicio, inicio + TAMANHO_PAGINA - 1)
  // Pediu além do fim: a lista encolheu entre um clique e outro.
  if (error?.code === 'PGRST103') return { itens: [], total: inicio }
  // Lista vazia por erro pareceria "ninguém com este nome", e nasceria um repetido.
  if (error) throw new Error(`Não foi possível buscar dizimistas: ${error.message}`)
  return { itens: data.map(paraItem), total: count ?? data.length }
}

export async function buscarPorNomeOuTelefone(nome: string, telefone: string | null) {
  const supabase = await criarClienteServidor()
  const palavras = palavrasDeBusca(nome)
  const base = () => supabase.from('pessoa').select(COLUNAS_ITEM).order('nome_busca').limit(5)

  // Um nome só ("Maria") traria metade da paróquia.
  let porNome = palavras.length >= 2 ? base() : null
  for (const palavra of palavras) porNome = porNome?.like('nome_busca', `%${palavra}%`) ?? null

  const [nomes, telefones] = await Promise.all([
    porNome,
    telefone ? base().eq('telefone', telefone) : null,
  ])
  const erro = nomes?.error ?? telefones?.error
  if (erro) throw new Error(`Não foi possível conferir repetidos: ${erro.message}`)
  return {
    nomes: (nomes?.data ?? []).map(paraItem),
    telefones: (telefones?.data ?? []).map(paraItem),
  }
}

export async function buscarIdPorCodigo(codigo: number): Promise<string | null> {
  const supabase = await criarClienteServidor()
  const { data, error } = await supabase
    .from('dizimista')
    .select('id')
    .eq('codigo', codigo)
    .maybeSingle()
  if (error) throw new Error(`Não foi possível buscar o código: ${error.message}`)
  return data?.id ?? null
}

export async function buscarDizimista(id: string): Promise<Dizimista | null> {
  const supabase = await criarClienteServidor()
  const [ficha, equipe] = await Promise.all([
    supabase.from('dizimista').select('*, pessoa!inner(*)').eq('id', id).maybeSingle(),
    supabase.rpc('nomes_da_equipe'),
  ])
  const erro = ficha.error ?? equipe.error
  if (erro) throw new Error(`Não foi possível abrir o cadastro: ${erro.message}`)
  if (!ficha.data) return null

  const { pessoa, ...d } = ficha.data
  let codigoResponsavel: number | null = null
  if (d.responsavel_dizimista_id) {
    const { data, error } = await supabase
      .from('dizimista')
      .select('codigo')
      .eq('id', d.responsavel_dizimista_id)
      .single()
    if (error) throw new Error(`Não foi possível abrir o responsável: ${error.message}`)
    codigoResponsavel = data.codigo
  }
  const nomeDe = (conta: string | null) =>
    conta ? (equipe.data?.find((p) => p.id === conta)?.nome ?? 'Sem nome') : null

  return {
    ...paraItem({ ...pessoa, dizimista: d }),
    nomePreferido: pessoa.nome_preferido,
    telefoneWhatsapp: pessoa.telefone_whatsapp,
    telefoneSecundario: pessoa.telefone_secundario,
    email: pessoa.email,
    preferenciaContato: pessoa.preferencia_contato as Dizimista['preferenciaContato'],
    observacaoContato: pessoa.observacao_contato,
    endereco: pessoa.endereco as Endereco,
    nascimentoAno: pessoa.nascimento_ano,
    casamentoEm: pessoa.casamento_em,
    missaHabitual: d.missa_habitual,
    pastorais: d.pastorais,
    dizimistaDesde: d.dizimista_desde,
    mirim: d.mirim,
    responsavel: {
      nome: d.responsavel_nome,
      parentesco: d.responsavel_parentesco,
      codigo: codigoResponsavel,
    },
    pendencias: d.pendencias,
    motivoInativacao: d.motivo_inativacao,
    avisoEm: pessoa.aviso_em,
    avisoPor: nomeDe(pessoa.aviso_por),
    inscritoEm: d.criado_em,
    inscritoPor: nomeDe(d.criado_por),
  }
}

export async function buscarHistorico(id: string): Promise<RegistroHistorico[]> {
  const supabase = await criarClienteServidor()
  const { data, error } = await supabase.rpc('historico_do_registro', {
    p_entidade: 'dizimista',
    p_id: id,
  })
  if (error) throw new Error(`Não foi possível abrir o histórico: ${error.message}`)
  return data.map((l) => ({
    ocorridoEm: l.ocorrido_em,
    quem: l.quem,
    acao: l.acao,
    entidade: l.entidade,
    campos: l.campos,
    detalhe: l.detalhe,
  }))
}
