// Isomórfico e puro. Testado sem servidor.

// Origem que não existe: serve só para resolver o caminho e ver se ele escapa.
const ORIGEM = 'http://interno.invalid'

/**
 * Caminho interno para onde ir depois do login, ou `/`.
 *
 * Quem decide é o mesmo parser de URL do navegador, não `startsWith`: ele lê
 * `/\exemplo.com` como `//exemplo.com` e ignora tab e quebra de linha no meio.
 * Checagem de prefixo deixava passar, e o login virava redirecionamento aberto,
 * usado em phishing com o domínio legítimo na barra.
 */
export function destinoInterno(valor: unknown): string {
  if (typeof valor !== 'string' || !valor.startsWith('/')) return '/'
  try {
    const url = new URL(valor, ORIGEM)
    if (url.origin !== ORIGEM) return '/'
    const caminho = `${url.pathname}${url.search}${url.hash}`
    // `/.//exemplo.com` resolve para dentro, mas o caminho resultante é
    // `//exemplo.com`: devolvê-lo reabriria o mesmo buraco.
    return caminho.startsWith('//') ? '/' : caminho
  } catch {
    return '/'
  }
}
