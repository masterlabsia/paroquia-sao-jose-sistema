// Isomórfico e puro: a tela avisa antes, a server action confere de novo.

export const MINIMO_SENHA = 10
/** O bcrypt ignora o que passa de 72 bytes, e o Supabase recusa. */
const MAXIMO_BYTES = 72

/** A frase do erro, ou `null` se a senha nova serve. */
export function problemaDaSenha(atual: string, nova: string, repetida: string): string | null {
  if (nova.trim().length < MINIMO_SENHA) {
    return `A senha nova precisa ter pelo menos ${MINIMO_SENHA} caracteres.`
  }
  if (new TextEncoder().encode(nova).length > MAXIMO_BYTES) {
    return 'A senha nova é longa demais. Use até 72 caracteres, menos se tiver acentos.'
  }
  if (nova !== repetida) return 'As duas senhas novas não são iguais. Digite de novo.'
  if (nova === atual) return 'A senha nova precisa ser diferente da atual.'
  return null
}
