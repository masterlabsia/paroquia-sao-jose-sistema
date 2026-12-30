import 'server-only'

import type { Json, Tables } from '@/lib/db/tipos-supabase'
import { criarClienteServidor } from '@/lib/supabase/server'

import type { DataIso } from '../../dominio/data'
import type {
  ConteudoRecibo,
  ContribuicaoDaPessoa,
  ExtratoEmitido,
  Recibo,
} from '../../dominio/recibo'

// Caminho A em tudo: a RLS decide que recibo cada papel enxerga.

type Guardado = { [campo: string]: Json | undefined }

function lerConteudo(linha: Tables<'recibo'>, registradoPor: string): ConteudoRecibo {
  const c = linha.conteudo as Guardado
  const horario = typeof c.horario === 'string' ? c.horario.slice(0, 5) : null
  // Quem escreve `conteudo` é só `emitir_recibo`, por modelo (0008).
  switch (linha.modelo) {
    case 'devolucao':
      return { ...c, modelo: linha.modelo, registradoPor } as unknown as ConteudoRecibo
    case 'entrega_especie':
      return { ...c, modelo: linha.modelo, horario } as unknown as ConteudoRecibo
    case 'extrato_lote':
      return {
        ...c,
        modelo: linha.modelo,
        horario,
        contado: {
          dinheiro: c.contado_dinheiro,
          debito: c.contado_debito,
          credito: c.contado_credito,
        },
      } as unknown as ConteudoRecibo
    case 'extrato_periodo':
      return {
        ...c,
        modelo: linha.modelo,
        lotesAbertos: c.lotes_abertos,
      } as unknown as ConteudoRecibo
  }
}

export async function buscarRecibo(id: string): Promise<Recibo | null> {
  const supabase = await criarClienteServidor()
  const { data: linha, error } = await supabase.from('recibo').select().eq('id', id).maybeSingle()
  if (error) throw new Error(`Não foi possível abrir o recibo: ${error.message}`)
  if (!linha) return null

  const [equipe, original, contribuicoes] = await Promise.all([
    supabase.rpc('nomes_da_equipe'),
    linha.via_de
      ? supabase.from('recibo').select('numero, emitido_em').eq('id', linha.via_de).single()
      : null,
    linha.envio_id
      ? supabase
          .from('contribuicao')
          .select('lancado_por, estornado_em')
          .eq('envio_id', linha.envio_id)
      : null,
  ])
  const erro = equipe.error ?? original?.error ?? contribuicoes?.error
  if (erro) throw new Error(`Não foi possível abrir o recibo: ${erro.message}`)

  const nomeDe = (conta: string | undefined) =>
    equipe.data!.find((p) => p.id === conta)?.nome ?? 'Sem nome'
  const c = linha.conteudo as Guardado
  const texto = (valor: Json | undefined) => (typeof valor === 'string' ? valor : null)
  return {
    id: linha.id,
    numero: linha.numero,
    lote: linha.lote_id,
    paroquia: texto(c.paroquia) ?? '',
    cabecalho: texto(c.cabecalho),
    mensagem: texto(c.mensagem),
    emitidoPor: texto(c.emitido_por) ?? 'Sem nome',
    emitidoEm: original?.data?.emitido_em ?? linha.emitido_em,
    via: original?.data
      ? { original: original.data.numero, por: nomeDe(linha.emitido_por), em: linha.emitido_em }
      : null,
    cancelado: contribuicoes?.data?.some((x) => x.estornado_em !== null) ?? false,
    conteudo: lerConteudo(linha, nomeDe(contribuicoes?.data?.[0]?.lancado_por)),
  }
}

/** O original, se já saiu. Só devolução e entrega têm um único. */
export async function buscarOriginal(
  origem: { modelo: 'devolucao'; envio: string } | { modelo: 'entrega_especie'; lote: string },
): Promise<{ id: string; numero: number } | null> {
  const supabase = await criarClienteServidor()
  const base = supabase
    .from('recibo')
    .select('id, numero')
    .eq('modelo', origem.modelo)
    .is('via_de', null)
  const { data, error } = await (
    origem.modelo === 'devolucao'
      ? base.eq('envio_id', origem.envio)
      : base.eq('lote_id', origem.lote)
  ).maybeSingle()
  if (error) throw new Error(`Não foi possível procurar o recibo: ${error.message}`)
  return data
}

/** Os originais deste período exato, do mais novo para o mais antigo. */
export async function buscarExtratosEmitidos({
  inicio,
  fim,
}: {
  inicio: DataIso
  fim: DataIso
}): Promise<ExtratoEmitido[]> {
  const supabase = await criarClienteServidor()
  const { data, error } = await supabase
    .from('recibo')
    .select('id, numero, emitido_em, por:conteudo->>emitido_por')
    .eq('modelo', 'extrato_periodo')
    .eq('periodo_inicio', inicio)
    .eq('periodo_fim', fim)
    .is('via_de', null)
    .order('numero', { ascending: false })
    .limit(10)
  if (error) throw new Error(`Não foi possível carregar os extratos: ${error.message}`)
  return data.map((r) => ({
    id: r.id,
    numero: r.numero,
    em: r.emitido_em,
    por: r.por ?? 'Sem nome',
  }))
}

const LIMITE = 200

/** As mais recentes. */
export async function buscarContribuicoesDaPessoa(id: string): Promise<ContribuicaoDaPessoa[]> {
  const supabase = await criarClienteServidor()
  const { data, error } = await supabase
    .from('contribuicao')
    .select('envio_id, competencia, valor, forma, data_pagamento, estornado_em')
    .eq('dizimista_id', id)
    .order('lancado_em', { ascending: false })
    .order('envio_id')
    .order('competencia')
    .limit(LIMITE)
  if (error) throw new Error(`Não foi possível carregar as contribuições: ${error.message}`)
  // No limite, o último envio pode ter vindo pela metade, e a soma sairia errada.
  const cortado = data.length === LIMITE ? data.at(-1)!.envio_id : null
  return data
    .filter((c) => c.envio_id !== cortado)
    .map((c) => ({
      envio: c.envio_id,
      competencia: c.competencia,
      valor: c.valor,
      forma: c.forma,
      data: c.data_pagamento,
      estornada: c.estornado_em !== null,
    }))
}
