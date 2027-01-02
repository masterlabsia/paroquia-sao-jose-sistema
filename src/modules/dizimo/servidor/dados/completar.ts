import 'server-only'

import { criarClienteServidor } from '@/lib/supabase/server'

import type { CadastroACompletar } from '../../dominio/completar'

// Caminho A: a RLS decide o que cada papel recebe.

const PAGINA = 1000

/**
 * Todos os ativos, em ordem de nome. Quem diz o que falta é `dominio/completar`, a
 * mesma regra da mesa: no banco ela existiria duas vezes.
 */
export async function buscarAtivos(): Promise<CadastroACompletar[]> {
  const supabase = await criarClienteServidor()
  const pagina = (inicio: number) =>
    supabase
      .from('pessoa')
      .select(
        'nome, telefone, nascimento_dia, nascimento_mes, dizimista!inner' +
          '(id, codigo, mirim, responsavel_nome, responsavel_dizimista_id, pendencias)',
      )
      .eq('dizimista.status', 'ativo')
      .order('nome_busca')
      .order('id')
      .range(inicio, inicio + PAGINA - 1)
      .overrideTypes<Linha[], { merge: false }>()

  const todas: Linha[] = []
  for (;;) {
    const { data, error } = await pagina(todas.length)
    if (error) throw new Error(`Não foi possível carregar os cadastros: ${error.message}`)
    todas.push(...data)
    if (data.length < PAGINA) break
  }
  return todas.map(({ dizimista: d, ...p }) => ({
    id: d.id,
    codigo: d.codigo,
    nome: p.nome,
    telefone: p.telefone,
    // O banco exige o dia e o mês juntos.
    aniversario: p.nascimento_dia ? { dia: p.nascimento_dia, mes: p.nascimento_mes! } : null,
    mirim: d.mirim,
    temResponsavel: d.responsavel_nome !== null || d.responsavel_dizimista_id !== null,
    pendencias: d.pendencias,
  }))
}

interface Linha {
  nome: string
  telefone: string | null
  nascimento_dia: number | null
  nascimento_mes: number | null
  dizimista: {
    id: string
    codigo: number
    mirim: boolean
    responsavel_nome: string | null
    responsavel_dizimista_id: string | null
    pendencias: string[]
  }
}
