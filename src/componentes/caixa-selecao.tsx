import type { ComponentProps, ReactNode } from 'react'
import { useId } from 'react'

import { cn } from '@/lib/utils'

export interface CaixaSelecaoProps extends Omit<ComponentProps<'input'>, 'type'> {
  rotulo: string
  descricao?: ReactNode
  /** Pílula ou nota à direita. Diz por que a caixa está bloqueada. */
  complemento?: ReactNode
}

/** A linha inteira é o rótulo: a área de clique é ela, não o quadradinho. */
export function CaixaSelecao({
  rotulo,
  descricao,
  complemento,
  disabled,
  className,
  ...props
}: CaixaSelecaoProps) {
  const id = useId()
  return (
    <label
      htmlFor={id}
      className={cn(
        'flex min-h-11 items-start gap-3 px-5 py-3 transition-colors',
        disabled ? 'cursor-not-allowed' : 'cursor-pointer hover:bg-papel',
        className,
      )}
    >
      <input
        id={id}
        type="checkbox"
        disabled={disabled}
        aria-labelledby={`${id}-rotulo`}
        aria-describedby={`${id}-descricao`}
        className="mt-0.5 size-5 shrink-0 accent-azul"
        {...props}
      />
      <span className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:justify-between sm:gap-4">
        <span>
          <span id={`${id}-rotulo`} className="block text-corpo font-medium text-tinta">
            {rotulo}
          </span>
          <span id={`${id}-descricao`} className="block text-apoio text-tinta-fraca">
            {descricao}
          </span>
        </span>
        {complemento ? <span className="shrink-0">{complemento}</span> : null}
      </span>
    </label>
  )
}
