import type { Dizimista } from './cadastro'

/** O telefone que se pode mostrar, ou por que não há um. */
export type Contato =
  | { telefone: string; /** Em mirim, de quem é. */ responsavel: string | null }
  | { telefone: null; aviso: string }

export function contatoDe(pessoa: {
  telefone: string | null
  preferenciaContato: Dizimista['preferenciaContato']
  mirim: boolean
  responsavelNome: string | null
}): Contato {
  const { telefone, preferenciaContato, mirim, responsavelNome } = pessoa
  if (preferenciaContato === 'nenhum') {
    return { telefone: null, aviso: 'Prefere não receber contato' }
  }
  if (!telefone) return { telefone: null, aviso: 'Sem telefone' }
  if (!mirim) return { telefone, responsavel: null }
  return {
    telefone,
    responsavel: responsavelNome ? `Responsável: ${responsavelNome}` : 'Telefone do responsável',
  }
}
