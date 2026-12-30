import 'server-only'

import { criarClienteServidor } from '@/lib/supabase/server'

import { contatoDe, type Aniversariante } from '../../dominio/aniversario'

// Caminho A: a RLS decide o que cada papel recebe.

const PAGINA = 1000

/** Dizimistas ativos que nasceram nestes meses. */
export async function buscarAniversariantes(meses: number[]): Promise<Aniversariante[]> {
  const supabase = await criarClienteServidor()
  const pagina = (inicio: number) =>
    supabase
      .from('pessoa')
      .select(
        'nome, telefone, preferencia_contato, observacao_contato, nascimento_dia, nascimento_mes, ' +
          'dizimista!inner(id, codigo, mirim, responsavel_nome)',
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
      responsavelNome: d.responsavel_nome,
    }),
    observacaoContato: p.observacao_contato,
  }))
}

/** Quem tem mês de nascimento tem dia: o banco exige os dois juntos. */
interface Linha {
  nome: string
  telefone: string | null
  preferencia_contato: string | null
  observacao_contato: string | null
  nascimento_dia: number
  nascimento_mes: number
  dizimista: { id: string; codigo: number; mirim: boolean; responsavel_nome: string | null }
}
