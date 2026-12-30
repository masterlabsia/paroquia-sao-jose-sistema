import { numeroBr } from '@/lib/dinheiro'
import { cn } from '@/lib/utils'

export interface ValorProps {
  children: number
  className?: string
}

/** Dinheiro: "R$" em cinza, duas casas. Negativo com sinal e vermelho. */
export function Valor({ children: valor, className }: ValorProps) {
  return (
    <span className={cn('whitespace-nowrap tabular-nums', valor < 0 && 'text-vermelho', className)}>
      {valor < 0 ? '-' : ''}
      <span className={valor < 0 ? undefined : 'font-normal text-tinta-fraca'}>R$</span>{' '}
      {numeroBr(Math.abs(valor))}
    </span>
  )
}
