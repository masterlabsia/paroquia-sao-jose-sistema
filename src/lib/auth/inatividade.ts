// Isomórfico: o cálculo é puro, e tanto o proxy (servidor) quanto o aviso de
// 27 minutos (cliente) precisam dele. Testado sem banco e sem servidor.

export const COOKIE_ATIVIDADE = 'psj_atividade'

/**
 * Vai em requisição que a tela faz sozinha, como a mesa do dízimo a cada 5
 * segundos. Sem ele, um computador esquecido aberto nunca expiraria.
 */
export const CABECALHO_AUTOMATICO = 'x-psj-automatico'

/**
 * O carimbo é gravado em dois lugares (login e proxy) e tem de ser o mesmo.
 *
 * `maxAge` de 400 dias, a validade do cookie de sessão do Supabase: sem ele o
 * carimbo sumia ao fechar o navegador, a sessão não, e sem carimbo não há o que
 * expirar.
 */
export const OPCOES_CARIMBO = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
  maxAge: 400 * 24 * 60 * 60,
} as const

/** 30 minutos. O Supabase não tem expiração por inatividade (plano §3.5). */
export const LIMITE_INATIVIDADE_MS = 30 * 60 * 1000

/** Aviso na faixa branca do design system, 3 minutos antes de expirar. */
export const AVISO_INATIVIDADE_MS = 27 * 60 * 1000

export function expirouPorInatividade(ultimaAtividadeMs: number, agoraMs: number): boolean {
  return agoraMs - ultimaAtividadeMs >= LIMITE_INATIVIDADE_MS
}

export function deveAvisarInatividade(ultimaAtividadeMs: number, agoraMs: number): boolean {
  const decorrido = agoraMs - ultimaAtividadeMs
  return decorrido >= AVISO_INATIVIDADE_MS && decorrido < LIMITE_INATIVIDADE_MS
}

export function msAteExpirar(ultimaAtividadeMs: number, agoraMs: number): number {
  return Math.max(0, LIMITE_INATIVIDADE_MS - (agoraMs - ultimaAtividadeMs))
}

/**
 * O carimbo é atualizado em TODA navegação, mas só a entrada em módulo sensível
 * é bloqueada. Carimbar apenas nas rotas sensíveis expulsaria injustamente quem
 * trabalhou 40 minutos em Membros e só então abriu Financeiro.
 */
export function lerCarimbo(valor: string | undefined | null): number | null {
  if (!valor) return null
  const ms = Number.parseInt(valor, 10)
  return Number.isFinite(ms) ? ms : null
}
