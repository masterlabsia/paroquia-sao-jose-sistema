import type { ComponentProps } from 'react'
import Link from 'next/link'

import { cn } from '@/lib/utils'

type Variante = 'primario' | 'secundario'

const VARIANTES: Record<Variante, string> = {
  primario: 'bg-azul text-azul-sobre hover:bg-azul-escuro',
  secundario: 'border border-linha-forte bg-superficie text-tinta hover:bg-realce',
}

export interface LinkBotaoProps extends ComponentProps<typeof Link> {
  variante?: Variante
}

/** Aparência de `Botao` para o que navega. Quem executa algo é `Botao`. */
export function LinkBotao({ variante = 'primario', className, ...props }: LinkBotaoProps) {
  return (
    <Link
      className={cn(
        'inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-campo px-4',
        'text-rotulo transition-colors',
        VARIANTES[variante],
        className,
      )}
      {...props}
    />
  )
}
