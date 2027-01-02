import 'server-only'

import { criarClienteServidor } from '@/lib/supabase/server'

import type { CadastroACompletar } from '../../dominio/completar'

// Caminho A: a RLS decide o que cada papel recebe.

const PAGINA = 1000

const consultaDeAtivos = (supabase: Awaited<ReturnType<typeof criarClienteServidor>>) =>
  supabase
    .from('pessoa')
    .select(
      'nome, telefone, nascimento_dia, nascimento_mes, dizimista!inner' +
        '(id, codigo, mirim, responsavel_nome, responsavel_dizimista_id, pendencias)',
    )
    .eq('dizimista.status', 'ativo')

const paraCadastro = ({ dizimista: d, ...p }: Linha): CadastroACompletar => ({
  id: d.id,
  codigo: d.codigo,
  nome: p.nome,
  telefone: p.telefone,
  // O banco exige o dia e o mês juntos.
  aniversario: p.nascimento_dia ? { dia: p.nascimento_dia, mes: p.nascimento_mes! } : null,
  mirim: d.mirim,
  temResponsavel: d.responsavel_nome !== null || d.responsavel_dizimista_id !== null,
  pendencias: d.pendencias,
})

/** `null`: não existe ou está inativo. */
export async function buscarAtivo(id: string): Promise<CadastroACompletar | null> {
  const { data, error } = await consultaDeAtivos(await criarClienteServidor())
    .eq('dizimista.id', id)
    .overrideTypes<Linha[], { merge: false }>()
  if (error) throw new Error(`Não foi possível carregar o cadastro: ${error.message}`)
  return data[0] ? paraCadastro(data[0]) : null
}

/**
 * Todos os ativos, em ordem de nome. Quem diz o que falta é `dominio/completar`, a
 * mesma regra da mesa: no banco ela existiria duas vezes.
 */
export async function buscarAtivos(): Promise<CadastroACompletar[]> {
  const supabase = await criarClienteServidor()
  const pagina = (inicio: number) =>
    consultaDeAtivos(supabase)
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
  return todas.map(paraCadastro)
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
