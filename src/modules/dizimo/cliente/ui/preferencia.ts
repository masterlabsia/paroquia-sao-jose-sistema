const UM_ANO = 365 * 24 * 60 * 60

/** Cookie, e não `localStorage`: o servidor já desenha a tela com a escolha. */
export function guardarPreferencia(nome: string, valor: string) {
  document.cookie = `${nome}=${valor}; path=/; max-age=${UM_ANO}; samesite=lax`
}
