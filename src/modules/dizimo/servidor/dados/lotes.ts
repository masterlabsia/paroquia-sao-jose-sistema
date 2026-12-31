import 'server-only'

import { criarClienteServidor } from '@/lib/supabase/server'

import type { Indicavel } from '../../dominio/conferencia'
import type { DataIso } from '../../dominio/data'
import type { Forma } from '../../dominio/lote'
import type { DadosPix, EstadoDoLote, Registro, ResumoLote } from '../../dominio/mesa'

// Caminho A em tudo: a RLS decide o que cada papel recebe.

/** `09:00:00`, do Postgres → `09:00`. */
const hora = (valor: string | null) => valor?.slice(0, 5) ?? null

/** Sem período: os abertos, de qualquer data. */
export async function buscarResumos(periodo?: {
  inicio: DataIso
  fim: DataIso
}): Promise<ResumoLote[]> {
  const supabase = await criarClienteServidor()
  const { data, error } = await supabase.rpc(
    'resumo_dos_lotes',
    periodo ? { p_inicio: periodo.inicio, p_fim: periodo.fim } : {},
  )
  if (error) throw new Error(`Não foi possível carregar os lotes: ${error.message}`)
  return data.map((l) => ({
    id: l.id,
    origem: l.origem,
    data: l.data,
    contribuicoes: l.contribuicoes,
    total: l.total,
    formas: { dinheiro: l.dinheiro, debito: l.debito, credito: l.credito, pix: l.pix },
    quantas: {
      dinheiro: l.quantas_dinheiro,
      debito: l.quantas_debito,
      credito: l.quantas_credito,
      pix: l.quantas_pix,
    },
    semConferencia: l.sem_conferencia,
    emConferencia: l.em_conferencia,
    horario: hora(l.horario),
    situacao: l.status,
  }))
}

const PAGINA = 1000

async function buscarContribuicoes(lote: string) {
  const supabase = await criarClienteServidor()
  const pagina = (inicio: number) =>
    supabase
      .from('contribuicao')
      .select('*, dizimista(codigo, pessoa(nome))')
      .eq('lote_id', lote)
      .order('lancado_em', { ascending: false })
      .order('competencia', { ascending: false })
      .order('id')
      .range(inicio, inicio + PAGINA - 1)

  const todas = []
  for (;;) {
    const { data, error } = await pagina(todas.length)
    if (error) throw new Error(`Não foi possível carregar as contribuições: ${error.message}`)
    todas.push(...data)
    if (data.length < PAGINA) return todas
  }
}

/** A Tesouraria não lê `dizimista`: para ela, código e nome vêm da função própria. */
async function nomesPeloBasico(ids: string[]) {
  const nomes = new Map<string, { codigo: number; nome: string }>()
  const supabase = await criarClienteServidor()
  // Aos poucos: a lista de ids vai no endereço, que tem tamanho máximo.
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await supabase.rpc('dizimistas_basico').in('id', ids.slice(i, i + 100))
    if (error) throw new Error(`Não foi possível carregar os nomes: ${error.message}`)
    for (const { id, codigo, nome } of data) nomes.set(id, { codigo, nome })
  }
  return nomes
}

/** `eu`: a conta de quem está vendo. */
export async function buscarEstado(id: string, eu: string): Promise<EstadoDoLote | null> {
  const supabase = await criarClienteServidor()
  // O lote primeiro, sozinho. Junto com o resto, a tela poderia mostrar registros
  // velhos com a versão nova, e alguém aprovaria o que não viu. Nesta ordem, uma
  // mudança no meio deixa a versão velha, e o banco recusa a aprovação.
  const consulta = await supabase.from('lote_lancamento').select().eq('id', id).maybeSingle()
  const [equipe, fecha, aprovam, conferentes, passagem, cairam, pedidos, linhas] =
    await Promise.all([
      supabase.rpc('nomes_da_equipe'),
      supabase.rpc('quem_fecha_o_lote', { p_lote: id }),
      supabase.rpc('quem_aprova_o_lote', { p_lote: id }),
      supabase.rpc('conferentes_do_lote', { p_lote: id }),
      supabase
        .from('lote_indicacao')
        .select('indicado_por')
        .eq('lote_id', id)
        .is('no_lugar_de', null)
        .order('indicado_em', { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from('lote_aprovacao')
        .select('id')
        .eq('lote_id', id)
        .not('caiu_em', 'is', null)
        .limit(1),
      supabase
        .from('correcao_pedida')
        .select('*, dizimista(codigo, pessoa(nome))')
        .eq('lote_id', id)
        .is('aprovada', null)
        .order('pedido_em'),
      buscarContribuicoes(id),
    ])
  const erro =
    consulta.error ??
    equipe.error ??
    fecha.error ??
    aprovam.error ??
    conferentes.error ??
    passagem.error ??
    cairam.error ??
    pedidos.error
  if (erro) throw new Error(`Não foi possível abrir o lote: ${erro.message}`)
  const l = consulta.data
  if (!l) return null

  const semNome = [
    ...new Set(
      [...linhas, ...pedidos.data!]
        .filter((c) => !c.dizimista)
        .flatMap((c) => c.dizimista_id ?? []),
    ),
  ]
  const basico = semNome.length > 0 ? await nomesPeloBasico(semNome) : new Map()
  const nomes = new Map(equipe.data!.map((p) => [p.id, p.nome]))
  const nomeDe = (conta: string) => nomes.get(conta) ?? 'Sem nome'

  const pessoaDe = (
    id: string,
    lido: { codigo: number; pessoa: { nome: string } | null } | null,
  ) => ({
    id,
    ...(lido?.pessoa
      ? { codigo: lido.codigo, nome: lido.pessoa.nome }
      : (basico.get(id) ?? { codigo: 0, nome: 'Sem acesso ao nome' })),
  })
  const quemFecha = fecha.data!

  return {
    abriu: l.aberto_por === eu,
    fecha: quemFecha === eu,
    quemFecha: {
      id: quemFecha,
      nome: nomeDe(quemFecha),
      // Devolvido a quem abriu: volta a ser como se nunca tivesse passado.
      indicadoPor:
        passagem.data && quemFecha !== l.aberto_por ? nomeDe(passagem.data.indicado_por) : null,
    },
    aprovacoes: aprovam
      .data!.map((a) => ({
        id: a.pessoa,
        quem: nomeDe(a.pessoa),
        noLugarDe: conferentes
          .data!.filter((c) => c.confere === a.pessoa && c.trabalhou !== a.pessoa)
          .map((c) => nomeDe(c.trabalhou)),
        em: a.aprovado_em,
        eu: a.pessoa === eu,
      }))
      .sort((a, b) => a.quem.localeCompare(b.quem, 'pt-BR')),
    mudou: cairam.data!.length > 0 || mudouDesde(l.conferencia_pedida_em, linhas),
    lote: {
      id: l.id,
      origem: l.origem,
      data: l.data,
      horario: hora(l.horario),
      situacao: l.status,
      recebidoPor: l.recebido_por,
      abertoPor: nomeDe(l.aberto_por),
      abertoEm: l.aberto_em,
      fechadoPor: l.fechado_por && nomeDe(l.fechado_por),
      fechadoEm: l.fechado_em,
      contado: {
        dinheiro: l.contado_dinheiro,
        debito: l.contado_debito,
        credito: l.contado_credito,
      },
      justificativa: l.justificativa,
      semConferencia: l.sem_conferencia,
      emConferencia: l.status === 'aberto' && l.conferencia_pedida_em !== null,
      versao: l.versao,
    },
    correcoes: pedidos.data!.map((p) => ({
      id: p.id,
      contribuicao: p.contribuicao_id,
      quem: nomeDe(p.pedido_por),
      em: p.pedido_em,
      eu: p.pedido_por === eu,
      motivo: p.motivo,
      // O banco garante: ou vêm todos, ou nenhum.
      novo:
        p.dizimista_id && p.competencia && p.valor && p.forma
          ? {
              dizimista: pessoaDe(p.dizimista_id, p.dizimista),
              competencia: p.competencia,
              valor: p.valor,
              forma: p.forma,
            }
          : null,
    })),
    registros: linhas.map((c): Registro => {
      return {
        id: c.id,
        dizimista: pessoaDe(c.dizimista_id, c.dizimista),
        competencia: c.competencia,
        valor: c.valor,
        forma: c.forma,
        dataPagamento: c.data_pagamento,
        quem: nomeDe(c.lancado_por),
        em: c.lancado_em,
        estornadoEm: c.estornado_em,
        estornadoPor: c.estornado_por && nomeDe(c.estornado_por),
        motivoEstorno: c.motivo_estorno,
        corrige: c.substitui_id !== null,
        envio: c.envio_id,
      }
    }),
  }
}

export async function buscarIndicaveis(): Promise<Indicavel[]> {
  const supabase = await criarClienteServidor()
  const { data, error } = await supabase.rpc('quem_pode_ser_indicado')
  if (error) throw new Error(`Não foi possível carregar quem pode ser indicado: ${error.message}`)
  return data.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}

const mudouDesde = (
  pedido: string | null,
  linhas: { lancado_em: string; estornado_em: string | null }[],
) =>
  pedido !== null &&
  linhas.some((c) =>
    [c.lancado_em, c.estornado_em].some((em) => em !== null && Date.parse(em) > Date.parse(pedido)),
  )

export async function buscarLoteDaMissa(data: DataIso, horario: string): Promise<string | null> {
  const supabase = await criarClienteServidor()
  const { data: lote, error } = await supabase
    .from('lote_lancamento')
    .select('id')
    .eq('origem', 'missa')
    .eq('data', data)
    .eq('horario', horario)
    .maybeSingle()
  if (error) throw new Error(`Não foi possível procurar o lote: ${error.message}`)
  return lote?.id ?? null
}

/** N04: outra igual no mesmo dia. O próprio envio não conta: pode ser reenvio. */
export async function buscarRepetida(pedido: {
  dizimista: string
  valor: number
  forma: Forma
  data: DataIso
  envio: string
}): Promise<{ quem: string; em: string } | null> {
  const supabase = await criarClienteServidor()
  const [igual, equipe] = await Promise.all([
    supabase
      .from('contribuicao')
      .select('lancado_por, lancado_em')
      .eq('dizimista_id', pedido.dizimista)
      .eq('valor', pedido.valor)
      .eq('forma', pedido.forma)
      .eq('data_pagamento', pedido.data)
      .is('estornado_em', null)
      .neq('envio_id', pedido.envio)
      .order('lancado_em', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase.rpc('nomes_da_equipe'),
  ])
  const erro = igual.error ?? equipe.error
  if (erro) throw new Error(`Não foi possível conferir repetidas: ${erro.message}`)
  if (!igual.data) return null
  return {
    quem: equipe.data!.find((p) => p.id === igual.data!.lancado_por)?.nome ?? 'Sem nome',
    em: igual.data.lancado_em,
  }
}

export async function buscarHistoricoDoLote(id: string) {
  const supabase = await criarClienteServidor()
  const { data, error } = await supabase.rpc('historico_do_registro', {
    p_entidade: 'lote_lancamento',
    p_id: id,
  })
  if (error) throw new Error(`Não foi possível abrir o histórico: ${error.message}`)
  return data.map(({ ocorrido_em, ...l }) => ({ ocorridoEm: ocorrido_em, ...l }))
}

/** M21. Trocar a chave é editar a paróquia, sem versão nova do sistema. */
export async function buscarDadosPix(): Promise<DadosPix> {
  const supabase = await criarClienteServidor()
  const { data, error } = await supabase.from('paroquia').select('contato').limit(1).maybeSingle()
  if (error) throw new Error(`Não foi possível carregar os dados da paróquia: ${error.message}`)
  const contato = (data?.contato ?? {}) as { pix?: unknown; whatsapp?: unknown }
  return {
    chaves: Array.isArray(contato.pix) ? contato.pix.filter((c) => typeof c === 'string') : [],
    whatsapp: typeof contato.whatsapp === 'string' ? contato.whatsapp : null,
  }
}
