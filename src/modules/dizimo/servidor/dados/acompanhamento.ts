import 'server-only'

import { criarClienteServidor } from '@/lib/supabase/server'

import type { PessoaAtiva } from '../../dominio/acompanhamento'
import type { Dizimista } from '../../dominio/cadastro'
import { contatoDe } from '../../dominio/contato'
import type { DataIso } from '../../dominio/data'

// Caminho A. Quem confere o papel é a função do banco (0026).

const PAGINA = 1000

export async function buscarInicioDoUso(): Promise<DataIso | null> {
  const supabase = await criarClienteServidor()
  const { data, error } = await supabase
    .from('paroquia')
    .select('dizimo_inicio_do_uso')
    .limit(1)
    .maybeSingle()
  if (error) throw new Error(`Não foi possível ler o início do uso: ${error.message}`)
  return data?.dizimo_inicio_do_uso ?? null
}

export async function buscarAtivosComUltima(): Promise<PessoaAtiva[]> {
  const supabase = await criarClienteServidor()
  const pessoas: PessoaAtiva[] = []
  for (;;) {
    const { data, error } = await supabase
      .rpc('ultima_contribuicao_dos_ativos')
      .order('codigo')
      .range(pessoas.length, pessoas.length + PAGINA - 1)
    if (error) throw new Error(`Não foi possível carregar o acompanhamento: ${error.message}`)
    for (const d of data) {
      pessoas.push({
        id: d.id,
        codigo: d.codigo,
        nome: d.nome,
        contato: contatoDe({
          telefone: d.telefone,
          preferenciaContato: d.preferencia_contato as Dizimista['preferenciaContato'],
          mirim: d.mirim,
          responsavelNome: d.responsavel_nome,
        }),
        observacaoContato: d.observacao_contato,
        inscritoEm: d.inscrito_em,
        ultima: d.ultima_competencia,
      })
    }
    if (data.length < PAGINA) return pessoas
  }
}
