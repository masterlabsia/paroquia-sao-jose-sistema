import type { Dizimista } from './cadastro'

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

const DO_TELEFONE = ['ddd_presumido', 'telefone_invalido', 'sem_telefone']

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

export function enderecoDeCompletar({ falta, pagina }: { falta: Falta | null; pagina?: number }) {
  const busca = new URLSearchParams({
    ...(falta && { falta }),
    ...(pagina && pagina > 1 && { pagina: String(pagina) }),
  }).toString()
  return `/dizimo/completar${busca && `?${busca}`}`
}
