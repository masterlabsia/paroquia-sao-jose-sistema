import 'server-only'

import { criarClienteServidor } from '@/lib/supabase/server'

import type { Aniversariante } from '../../dominio/aniversario'
import type { Dizimista } from '../../dominio/cadastro'
import type { CartaoDoAno, CartaoDoMes, FiltrosDoMes, SituacaoCartao } from '../../dominio/cartao'
import { contatoDe } from '../../dominio/contato'
import { anoDe, mesDe, type DataIso } from '../../dominio/data'
import { lerCartao } from './cartoes'

// Caminho A: a RLS decide o que cada papel recebe.

const PAGINA = 1000

/** Dizimistas ativos que nasceram nestes meses, com os cartões de cada um. */
export async function buscarAniversariantes(
  meses: number[],
): Promise<(Aniversariante & { cartoes: CartaoDoAno[] })[]> {
  const supabase = await criarClienteServidor()
  const pagina = (inicio: number) =>
    supabase
      .from('pessoa')
      .select(
        'nome, telefone, preferencia_contato, observacao_contato, nascimento_dia, nascimento_mes, ' +
          'dizimista!inner(id, codigo, mirim, responsavel_nome, ' +
          'responsavel:responsavel_dizimista_id(pessoa(nome)), ' +
          'cartao_aniversario(ano, assinado_em, entregue_em))',
      )
      .eq('dizimista.status', 'ativo')
      .in('nascimento_mes', meses)
      .order('nome_busca')
      .order('id')
      .range(inicio, inicio + PAGINA - 1)
      .overrideTypes<Linha[], { merge: false }>()

  const todas: Linha[] = []
  for (;;) {
    const { data, error } = await pagina(todas.length)
    if (error) throw new Error(`Não foi possível carregar os aniversários: ${error.message}`)
    todas.push(...data)
    if (data.length < PAGINA) break
  }
  return todas.map(({ dizimista: d, ...p }) => ({
    id: d.id,
    codigo: d.codigo,
    nome: p.nome,
    aniversario: { dia: p.nascimento_dia, mes: p.nascimento_mes },
    contato: contatoDe({
      telefone: p.telefone,
      preferenciaContato: p.preferencia_contato,
      mirim: d.mirim,
      // Pode ter sido informado só pelo código de dizimista dele.
      responsavelNome: d.responsavel_nome ?? d.responsavel?.pessoa.nome ?? null,
    }),
    observacaoContato: p.observacao_contato,
    cartoes: d.cartao_aniversario.map(lerCartao),
  }))
}

/** Os filtros rodam no banco. `total` é o do mês; com a lista vazia, zero. */
export async function buscarCartoesDoMes(
  inicio: DataIso,
  { situacao, contribuiu }: FiltrosDoMes,
): Promise<{ pessoas: CartaoDoMes[]; total: number }> {
  const supabase = await criarClienteServidor()
  const pessoas: CartaoDoMes[] = []
  let total = 0
  for (;;) {
    const { data, error } = await supabase
      .rpc('aniversariantes_do_mes', {
        p_ano: anoDe(inicio),
        p_mes: mesDe(inicio),
        p_situacao: situacao ?? undefined,
        p_contribuiu: contribuiu,
      })
      .order('codigo')
      .range(pessoas.length, pessoas.length + PAGINA - 1)
    if (error) throw new Error(`Não foi possível carregar a lista do mês: ${error.message}`)
    for (const { dia, total: doMes, situacao: s, ...pessoa } of data) {
      total = doMes
      pessoas.push({
        ...pessoa,
        aniversario: { dia, mes: mesDe(inicio) },
        situacao: s as SituacaoCartao,
      })
    }
    if (data.length < PAGINA) return { pessoas, total }
  }
}

/** Quem tem mês de nascimento tem dia: o banco exige os dois juntos. */
interface Linha {
  nome: string
  telefone: string | null
  preferencia_contato: Dizimista['preferenciaContato']
  observacao_contato: string | null
  nascimento_dia: number
  nascimento_mes: number
  dizimista: {
    id: string
    codigo: number
    mirim: boolean
    responsavel_nome: string | null
    responsavel: { pessoa: { nome: string } } | null
    cartao_aniversario: Parameters<typeof lerCartao>[0][]
  }
}
