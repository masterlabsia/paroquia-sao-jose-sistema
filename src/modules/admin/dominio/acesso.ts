// Regra 1: puro, sem import. Os papéis entram como `string` porque o enum vive
// em `lib/`; quem valida o valor é a server action.

export interface VinculoPapel {
  id: string
  papel: string
  status: 'solicitado' | 'aprovado'
  solicitadoPor: string
  solicitadoEm: string
  motivo: string | null
  /** Só quando a administração aprovou no lugar do pároco. */
  autorizacao: Autorizacao | null
}

/** O que a administração declarou sobre a autorização do pároco. */
export interface Autorizacao {
  /** `aaaa-mm-dd` */
  data: string
  como: string
  registradaPor: string
}

export interface UsuarioComAcesso {
  id: string
  nome: string
  email: string
  vinculos: VinculoPapel[]
}

export interface ResultadoAcao {
  erro?: string
}

/** Quem está usando a tela. Uma conta pode acumular os dois. */
export interface Operador {
  id: string
  pede: boolean
  aprova: boolean
}

export type Situacao = 'sem' | 'aguardando' | 'aprovado'

export function situacaoDoPapel(vinculos: readonly VinculoPapel[], papel: string): Situacao {
  const vinculo = vinculos.find((v) => v.papel === papel)
  if (!vinculo) return 'sem'
  return vinculo.status === 'aprovado' ? 'aprovado' : 'aguardando'
}

/**
 * PRD §6.1.6: administração pede, pároco aprova e retira. Espelha as policies de
 * `usuario_papel` para a tela não oferecer o que o banco vai recusar.
 */
export function podeAlterar(situacao: Situacao, operador: Operador): boolean {
  if (situacao === 'sem') return operador.pede
  if (situacao === 'aprovado') return operador.aprova
  return false
}

/** Quem pediu não aprova, mesmo acumulando os dois papéis. */
export function podeDecidir(vinculo: VinculoPapel, operador: Operador): boolean {
  return vinculo.status === 'solicitado' && operador.aprova && vinculo.solicitadoPor !== operador.id
}

/**
 * A administração aprova no lugar do pároco, documentando que ele autorizou.
 * Ficam de fora o papel de pároco e a própria conta: esses, só ele.
 */
export function podeRegistrarAutorizacao(
  usuarioId: string,
  papel: string,
  operador: Operador,
): boolean {
  return operador.pede && usuarioId !== operador.id && papel !== 'paroco'
}

/** Papéis aprovados depois de aplicar as caixas que mudaram. */
export function papeisDepois(
  vinculos: readonly VinculoPapel[],
  alterados: ReadonlySet<string>,
): string[] {
  const aprovados = vinculos.filter((v) => v.status === 'aprovado').map((v) => v.papel)
  const novos = [...alterados].filter((papel) => !aprovados.includes(papel))
  return [...aprovados.filter((papel) => !alterados.has(papel)), ...novos]
}

export const MINIMO_JUSTIFICATIVA = 10

export function justificativaValida(texto: string): boolean {
  return texto.trim().length >= MINIMO_JUSTIFICATIVA
}

/** `hoje` e `data` em `aaaa-mm-dd`: a ordem do texto é a ordem das datas. */
export function dataAutorizacaoValida(data: string, hoje: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || data > hoje) return false
  const lida = new Date(`${data}T00:00:00Z`)
  return !Number.isNaN(lida.getTime()) && lida.toISOString().startsWith(data)
}
