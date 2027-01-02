import type { Dizimista, ResultadoCadastro } from './cadastro'
import type { CartaoAEntregar } from './cartao'

/** Na ordem em que se pergunta (DIZ-003-R04 e R06). */
export const FALTAS = ['aniversario', 'telefone', 'responsavel', 'repetido'] as const
export type Falta = (typeof FALTAS)[number]

export const ROTULO_FALTA: Record<Falta, string> = {
  aniversario: 'Falta o aniversário',
  telefone: 'Falta ou confere o telefone',
  responsavel: 'Falta o responsável',
  repetido: 'Possível cadastro repetido',
}

export interface DadosQueFaltam extends Pick<
  Dizimista,
  'aniversario' | 'telefone' | 'mirim' | 'pendencias'
> {
  /** Tem o nome do responsável, ou está ligado ao código dele. */
  temResponsavel: boolean
}

export interface CadastroACompletar extends DadosQueFaltam {
  id: string
  codigo: number
  nome: string
}

/** Os avisos da importação que são sobre o telefone. */
export const DO_TELEFONE = ['ddd_presumido', 'telefone_invalido', 'sem_telefone']

/** Só o que o sistema usa: com e-mail e endereço, quase todos estariam na lista. */
export function oQueFalta(pessoa: DadosQueFaltam): Falta[] {
  const { aniversario, telefone, mirim, temResponsavel, pendencias } = pessoa
  const falta: Record<Falta, boolean> = {
    aniversario: aniversario === null,
    telefone: telefone === null || pendencias.some((p) => DO_TELEFONE.includes(p)),
    responsavel: mirim && !temResponsavel,
    repetido: pendencias.includes('possivel_repetido'),
  }
  return FALTAS.filter((qual) => falta[qual])
}

/** "Falta o aniversário. Telefone a conferir." */
export const fraseDoQueFalta = (pessoa: DadosQueFaltam) =>
  oQueFalta(pessoa)
    .map((falta) =>
      falta !== 'telefone'
        ? ROTULO_FALTA[falta]
        : pessoa.telefone === null
          ? 'Falta o telefone'
          : 'Telefone a conferir',
    )
    .join('. ')
    .concat('.')

export const lerFalta = (valor: unknown): Falta | null =>
  FALTAS.find((falta) => falta === valor) ?? null

/** Deu certo e sem `mantidos`: a resposta é a ida ao próximo. */
export interface ResultadoCompletar extends ResultadoCadastro {
  /** Não gravado, porque outra pessoa da equipe completou antes. */
  mantidos?: Falta[]
}

/** O que a mesa pergunta (DIZ-003-R06). O repetido não: precisa de calma. */
export interface SugestaoDaMesa {
  falta: Exclude<Falta, 'repetido'>
  /** O número a conferir. `null`: não há número. */
  telefone: string | null
}

/** Uma só, a primeira na ordem de `FALTAS`. */
export function sugestaoDaMesa(pessoa: DadosQueFaltam): SugestaoDaMesa | null {
  const falta = oQueFalta(pessoa).find((qual) => qual !== 'repetido')
  return falta ? { falta, telefone: falta === 'telefone' ? pessoa.telefone : null } : null
}

/** Um aviso por vez ao escolher a pessoa. O cartão vem antes (DIZ-001-R08). */
export type AvisoDaMesa = { cartao: CartaoAEntregar } | { sugestao: SugestaoDaMesa } | null

export interface ResultadoSugestao extends ResultadoCadastro {
  /** O que dizer quando deu certo. */
  feito?: string
}

const POR_PAGINA = 50

/** A contagem de cada falta é a da lista inteira, e não a do filtro. */
export function listarACompletar<P extends DadosQueFaltam>(
  pessoas: readonly P[],
  { falta, pagina }: { falta: Falta | null; pagina: unknown },
) {
  const comFalta = pessoas.filter((p) => oQueFalta(p).length > 0)
  const contagem = Object.fromEntries(
    FALTAS.map((qual) => [qual, comFalta.filter((p) => oQueFalta(p).includes(qual)).length]),
  ) as Record<Falta, number>
  const filtradas = falta ? comFalta.filter((p) => oQueFalta(p).includes(falta)) : comFalta
  const paginas = Math.max(1, Math.ceil(filtradas.length / POR_PAGINA))
  const pedida = Number(pagina)
  // A lista encolhe enquanto a equipe trabalha: além do fim, vale a última página.
  const atual = Number.isInteger(pedida) ? Math.min(Math.max(pedida, 1), paginas) : 1
  return {
    pessoas: filtradas.slice((atual - 1) * POR_PAGINA, atual * POR_PAGINA),
    total: comFalta.length,
    achadas: filtradas.length,
    contagem,
    pagina: atual,
    paginas,
  }
}

/**
 * Quem vem depois na lista, com o mesmo filtro. `pessoas` é a lista inteira, e não só
 * quem tem falta: a pessoa atual pode ter acabado de sair. `null`: era a última.
 */
export function proximoACompletar(
  pessoas: readonly CadastroACompletar[],
  id: string,
  falta: Falta | null,
): string | null {
  const atual = pessoas.findIndex((p) => p.id === id)
  if (atual < 0) return null
  const proximo = pessoas.slice(atual + 1).find((p) => {
    const faltas = oQueFalta(p)
    return falta ? faltas.includes(falta) : faltas.length > 0
  })
  return proximo?.id ?? null
}

export interface EnderecoDeCompletar {
  falta: Falta | null
  pagina?: number
  /** O cadastro aberto. Sem ele, é a lista. */
  id?: string
  /** Passou do último: a lista avisa. */
  fim?: boolean
}

/** O próximo cadastro ou, depois do último, a lista com o aviso de fim. */
export const enderecoDoProximo = (proximo: string | null, falta: Falta | null) =>
  enderecoDeCompletar(proximo ? { falta, id: proximo } : { falta, fim: true })

export function enderecoDeCompletar({ falta, pagina, id, fim }: EnderecoDeCompletar) {
  const busca = new URLSearchParams({
    ...(falta && { falta }),
    ...(pagina && pagina > 1 && { pagina: String(pagina) }),
    ...(fim && { fim: '1' }),
  }).toString()
  return `/dizimo/completar${id ? `/${id}` : ''}${busca && `?${busca}`}`
}
