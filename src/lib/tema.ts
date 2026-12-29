// Isomórfico. O claro é o padrão e não segue o sistema operacional: quem usa
// computador compartilhado da secretaria não escolheu a preferência dele.

export type Tema = 'claro' | 'escuro'

/** Cookie, não localStorage: o servidor já entrega a classe e a tela não pisca. */
export const COOKIE_TEMA = 'psj_tema'

export function lerTema(valor: string | undefined): Tema {
  return valor === 'escuro' ? 'escuro' : 'claro'
}
