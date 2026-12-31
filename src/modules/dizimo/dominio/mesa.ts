import type { Aprovacao, QuemFecha } from './conferencia'
import type { CorrecaoEmEspera } from './correcao'
import type { DataIso } from './data'
import { DIAS_DA_SEMANA, diaDaSemana, formatarData } from './data'
import type { Contado, Forma } from './lote'

export const ORIGENS = ['missa', 'secretaria', 'pix_direto'] as const
export type OrigemLote = (typeof ORIGENS)[number]
export type SituacaoLote = 'aberto' | 'fechado' | 'divergente'

/** No plural, para agrupar os lotes de um período (DIZ-002-R02). */
export const ROTULO_ORIGEM: Record<OrigemLote, string> = {
  missa: 'Missas',
  secretaria: 'Secretaria',
  pix_direto: 'PIX direto',
}

export const SEM_CONFERENCIA = 'Sem segunda conferência'

const ROTULO_SITUACAO: Record<SituacaoLote, string> = {
  aberto: 'Aberto',
  fechado: 'Fechado',
  divergente: 'Divergente',
}

/** A palavra da pílula. */
export const situacaoDoLote = ({
  situacao,
  emConferencia,
}: Pick<Lote, 'situacao' | 'emConferencia'>) =>
  emConferencia ? 'Em conferência' : ROTULO_SITUACAO[situacao]

interface Identidade {
  origem: OrigemLote
  data: DataIso
  /** `hh:mm`. Só em lote de missa. */
  horario: string | null
}

export interface ResumoLote extends Identidade {
  id: string
  situacao: SituacaoLote
  contribuicoes: number
  total: number
  formas: Record<Forma, number>
  /** Quantas contribuições em cada forma. */
  quantas: Record<Forma, number>
  emConferencia: boolean
  semConferencia: boolean
}

export interface Lote extends Identidade {
  id: string
  situacao: SituacaoLote
  recebidoPor: string | null
  abertoPor: string
  abertoEm: string
  fechadoPor: string | null
  fechadoEm: string | null
  contado: Contado
  justificativa: string | null
  /** Só quem fechou trabalhou nele (DIZ-004-R08). */
  semConferencia: boolean
  /** Aberto, com a conferência pedida. Ainda recebe contribuição (DIZ-004-R02). */
  emConferencia: boolean
  versao: number
}

export interface Registro {
  id: string
  dizimista: { id: string; codigo: number; nome: string }
  competencia: DataIso
  valor: number
  forma: Forma
  dataPagamento: DataIso
  quem: string
  em: string
  estornadoEm: string | null
  estornadoPor: string | null
  motivoEstorno: string | null
  /** Esta entrou no lugar de uma estornada. */
  corrige: boolean
  /** O mesmo em todos os meses registrados de uma vez. */
  envio: string
}

export interface LoteComRegistros {
  lote: Lote
  /** Do mais novo para o mais antigo. */
  registros: Registro[]
}

export interface EstadoDoLote extends LoteComRegistros {
  /** Quem está vendo é quem abriu. */
  abriu: boolean
  /** Quem está vendo é quem fecha (DIZ-004-R01). */
  fecha: boolean
  quemFecha: QuemFecha
  /** Quem precisa aprovar. Vazio: só quem fecha trabalhou no lote. */
  aprovacoes: readonly Aprovacao[]
  /** O dinheiro mudou depois do pedido de conferência (DIZ-004-R07). */
  mudou: boolean
  /** Só em lote fechado (DIZ-004-R10). */
  correcoes: readonly CorrecaoEmEspera[]
}

export interface DadosPix {
  chaves: string[]
  whatsapp: string | null
}

export type CampoMesa =
  | 'dizimista'
  | 'valor'
  | 'forma'
  | 'competencia'
  | 'meses'
  | 'data'
  | 'motivo'
  | 'origem'
  | 'horario'
  | 'recebido_por'
  | 'dinheiro'
  | 'debito'
  | 'credito'
  | 'justificativa'
  | 'no_lugar_de'
  | 'indicado'

export interface ResultadoMesa {
  id?: string
  erro?: string
  erros?: Partial<Record<CampoMesa, string>>
  /** N04: já há um igual neste dia. Só grava se a pessoa confirmar. */
  repetida?: { quem: string; em: string }
  /** Já há lote da Secretaria neste dia. Só abre outro se a pessoa confirmar (DIZ-002-R08). */
  existentes?: ResumoLote[]
  /** O número de envio já é de outro registro: a tela precisa de um novo. */
  envioUsado?: boolean
}

export interface PedidoRegistro {
  lote: string
  dizimista: string
  valor: string
  forma: string
  competencia: string
  meses: number
  data: string
  envio: string
  confirmado: boolean
}

export interface PedidoCorrecao {
  contribuicao: string
  motivo: string
  dizimista: string
  valor: string
  forma: string
  competencia: string
  envio: string
}

export interface PedidoFechamento {
  lote: string
  dinheiro: string
  debito: string
  credito: string
  justificativa: string
}

/** O mínimo do banco para motivo de estorno e justificativa de diferença. */
export const MINIMO_MOTIVO = 10
export const MAXIMO_MESES = 12

/** "09:00" → "9h"; "18:30" → "18h30". */
export function horaCurta(horario: string): string {
  const [hora, minuto] = horario.split(':')
  return `${Number(hora)}h${minuto === '00' ? '' : minuto}`
}

export function nomeDoLote({ origem, data, horario }: Identidade): string {
  if (origem === 'secretaria') return 'Recebido na Secretaria'
  if (origem === 'pix_direto') return 'PIX direto'
  return `Missa de ${DIAS_DA_SEMANA[diaDaSemana(data)]}, ${horaCurta(horario ?? '00:00')}`
}

export const diaDoLote = ({ data }: Identidade) =>
  `${DIAS_DA_SEMANA[diaDaSemana(data)]}, ${formatarData(data)}`

/** Estornada não conta. */
export const quantasValem = (registros: readonly Registro[]) =>
  registros.filter((r) => r.estornadoEm === null).length

/** Quantas contribuições cada pessoa registrou (M26). Estornada não conta. */
export function quemRegistrou(registros: readonly Registro[]): { quem: string; total: number }[] {
  const contagem = new Map<string, number>()
  for (const { quem, estornadoEm } of registros) {
    if (estornadoEm === null) contagem.set(quem, (contagem.get(quem) ?? 0) + 1)
  }
  return [...contagem].map(([quem, total]) => ({ quem, total })).sort((a, b) => b.total - a.total)
}

/** O dinheiro contado não muda depois; o registrado, sim. */
export function corrigidoDepoisDeFechar({ lote, registros }: LoteComRegistros): boolean {
  const fim = lote.fechadoEm && Date.parse(lote.fechadoEm)
  if (!fim) return false
  return registros.some(
    (r) => Date.parse(r.em) > fim || (r.estornadoEm !== null && Date.parse(r.estornadoEm) > fim),
  )
}
