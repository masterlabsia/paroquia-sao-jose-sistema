export const DDD_DA_PAROQUIA = '21'

export type LeituraTelefone =
  | { situacao: 'ok' | 'ddd_presumido'; telefone: string }
  | { situacao: 'telefone_invalido' | 'sem_telefone'; telefone: null }

/**
 * Lê o telefone como as pessoas escrevem. Sem DDD, assume o da paróquia e avisa
 * que assumiu. Celular tem 9 dígitos e começa com 9; fixo tem 8 e começa de 2 a 5.
 */
export function lerTelefone(texto: string | null | undefined): LeituraTelefone {
  const digitos = (texto ?? '').replace(/\D/g, '')
  if (!digitos) return { situacao: 'sem_telefone', telefone: null }

  const local = (n: string) => /^9\d{8}$/.test(n) || /^[2-5]\d{7}$/.test(n)
  if (local(digitos)) {
    return { situacao: 'ddd_presumido', telefone: DDD_DA_PAROQUIA + digitos }
  }
  if (/^[1-9]{2}/.test(digitos) && local(digitos.slice(2))) {
    return { situacao: 'ok', telefone: digitos }
  }
  return { situacao: 'telefone_invalido', telefone: null }
}

export function formatarTelefone(telefone: string): string {
  const meio = telefone.length - 4
  return `(${telefone.slice(0, 2)}) ${telefone.slice(2, meio)}-${telefone.slice(meio)}`
}
