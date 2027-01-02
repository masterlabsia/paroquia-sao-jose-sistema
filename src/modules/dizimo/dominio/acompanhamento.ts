import { competenciaDe, somarMeses } from './competencia'
import type { Contato } from './contato'
import type { DataIso } from './data'

const MESES_SEM_CONTRIBUIR = 3

/**
 * Três meses COMPLETOS seguidos sem contribuir. Sinal pastoral, não cobrança.
 *
 * O mês atual não conta, porque ainda não acabou. E só conta mês em que o
 * sistema já valia e a pessoa já estava inscrita: sem isso, a base importada
 * inteira apareceria no primeiro dia.
 */
export function precisaDeAcompanhamento(entrada: {
  competencias: readonly DataIso[]
  inscritoEm: DataIso
  inicioDoUso: DataIso
  hoje: DataIso
}): boolean {
  const { competencias, inscritoEm, inicioDoUso, hoje } = entrada
  const primeira = somarMeses(competenciaDe(hoje), -MESES_SEM_CONTRIBUIR)
  // Inscrição no meio do mês: o primeiro mês completo é o seguinte.
  const contaDesde = [inscritoEm, inicioDoUso]
    .map((d) => (d === competenciaDe(d) ? d : somarMeses(competenciaDe(d), 1)))
    .reduce((a, b) => (a > b ? a : b))
  if (contaDesde > primeira) return false
  return !competencias.some((c) => c >= primeira)
}

export interface PessoaAtiva {
  id: string
  codigo: number
  nome: string
  contato: Contato
  observacaoContato: string | null
  inscritoEm: DataIso
  /** A competência mais recente que vale. `null`: nenhuma. */
  ultima: DataIso | null
}

/** O mês em que alguém pode aparecer pela primeira vez. Antes, a lista é sempre vazia. */
export const primeiraLista = (inicioDoUso: DataIso): DataIso =>
  somarMeses(inicioDoUso, MESES_SEM_CONTRIBUIR)

/** Em ordem de nome, e nunca de quem está há mais tempo: é cuidado (DIZ-003-R03). */
export const quemAcompanhar = (
  pessoas: readonly PessoaAtiva[],
  inicioDoUso: DataIso,
  hoje: DataIso,
): PessoaAtiva[] =>
  pessoas
    .filter(({ inscritoEm, ultima }) =>
      precisaDeAcompanhamento({
        // Basta a mais recente: se ela não alcança os três meses, nenhuma alcança.
        competencias: ultima ? [ultima] : [],
        inscritoEm,
        inicioDoUso,
        hoje,
      }),
    )
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR') || a.codigo - b.codigo)
