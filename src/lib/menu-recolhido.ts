// Isomórfico, como o tema: em cookie, o servidor já entrega a largura certa e a
// página não pula ao carregar.

export const COOKIE_MENU = 'psj_menu'

export function lerMenuRecolhido(valor: string | undefined): boolean {
  return valor === 'recolhido'
}

/** Só no navegador. É preferência de tela, então não precisa de ida ao servidor. */
export function guardarMenuRecolhido(recolhido: boolean) {
  const seguro = window.location.protocol === 'https:' ? '; secure' : ''
  const valor = recolhido ? 'recolhido' : 'aberto'
  document.cookie = `${COOKIE_MENU}=${valor}; path=/; max-age=31536000; samesite=lax${seguro}`
}
