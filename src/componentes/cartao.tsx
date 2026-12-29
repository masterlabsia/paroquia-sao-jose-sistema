import type { ComponentProps } from 'react'

import { cn } from '@/lib/utils'

// Cartão não entra em cartão: dentro dele, separe com régua.
export function Cartao({ className, ...props }: ComponentProps<'section'>) {
  return (
    <section
      className={cn(
        'rounded-cartao border border-linha bg-superficie p-5 shadow-cartao',
        className,
      )}
      {...props}
    />
  )
}
