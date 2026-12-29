import type { ButtonHTMLAttributes } from 'react'

import { cn } from '@/lib/utils'

// De mão, não do shadcn: o design system é específico demais para valer a briga
// contra os defaults, que trazem sombra e raio próprios (plano §4).

type Variante = 'primario' | 'secundario' | 'discreto' | 'perigo'

const VARIANTES: Record<Variante, string> = {
  primario: 'bg-azul text-azul-sobre hover:bg-azul-escuro',
  secundario: 'border border-linha-forte bg-superficie text-tinta hover:bg-realce',
  discreto: 'text-tinta-fraca hover:bg-realce hover:text-tinta',
  perigo: 'border border-vermelho text-vermelho hover:bg-vermelho-fraco',
}

export interface BotaoProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: Variante
}

export function Botao({ variante = 'primario', type = 'button', className, ...props }: BotaoProps) {
  return (
    <button
      type={type}
      // Nunca só-ícone: todo botão carrega texto.
      className={cn(
        'inline-flex min-h-11 items-center justify-center gap-2 rounded-campo px-4',
        'text-rotulo transition-colors',
        'disabled:cursor-not-allowed disabled:opacity-50',
        VARIANTES[variante],
        className,
      )}
      {...props}
    />
  )
}
