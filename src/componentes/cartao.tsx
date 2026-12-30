import type { ComponentProps } from 'react'

import { cn } from '@/lib/utils'

type Variante = 'cartao' | 'bloco' | 'primeiro'

// Bloco é a parte de uma tela de entrada, com o espaço por conta de quem usa.
// "Primeiro" é o que a pessoa deve olhar antes: um só por tela.
const VARIANTES: Record<Variante, string> = {
  cartao: 'rounded-cartao border-linha p-5 shadow-cartao',
  bloco: 'rounded-bloco border-linha-bloco shadow-cartao',
  primeiro: 'rounded-bloco border-linha-bloco shadow-bloco',
}

export interface CartaoProps extends ComponentProps<'section'> {
  variante?: Variante
}

// Cartão não entra em cartão: dentro dele, separe com régua.
export function Cartao({ variante = 'cartao', className, ...props }: CartaoProps) {
  return (
    <section className={cn('border bg-superficie', VARIANTES[variante], className)} {...props} />
  )
}
