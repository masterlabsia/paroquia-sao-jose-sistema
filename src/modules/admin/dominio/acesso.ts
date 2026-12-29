// Regra 1: puro, sem import. Os papéis entram como `string` porque o enum vive
// em `lib/`; quem valida o valor é a server action.

export interface VinculoPapel {
  id: string
  papel: string
  status: 'solicitado' | 'aprovado'
  solicitadoPor: string
  solicitadoEm: string
  motivo: string | null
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
