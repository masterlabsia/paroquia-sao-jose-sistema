import type { ComponentProps } from 'react'

import { cn } from '@/lib/utils'

type Tom = 'neutro' | 'certo' | 'atencao' | 'erro'

const TONS: Record<Tom, string> = {
  neutro: 'bg-rebaixo text-tinta',
  certo: 'bg-verde-fraco text-verde',
  atencao: 'bg-ambar-fraco text-ambar',
  erro: 'bg-vermelho-fraco text-vermelho',
}

export interface AvisoProps extends ComponentProps<'div'> {
  tom?: Tom
}

/** Faixa de contexto: fica no conteúdo. A que some sozinha é a `Faixa`. */
export function Aviso({ tom = 'neutro', className, ...props }: AvisoProps) {
  return (
    <div className={cn('rounded-campo px-4 py-3 text-apoio', TONS[tom], className)} {...props} />
  )
}
