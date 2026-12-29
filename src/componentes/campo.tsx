import type { InputHTMLAttributes } from 'react'
import { useId } from 'react'

import { cn } from '@/lib/utils'

export interface CampoProps extends InputHTMLAttributes<HTMLInputElement> {
  rotulo: string
  erro?: string
  /** Coordenada, CPF, valor, data, hora e código vão em mono. */
  mono?: boolean
}

export function Campo({ rotulo, erro, mono, className, id, ...props }: CampoProps) {
  const gerado = useId()
  const idCampo = id ?? gerado
  const idErro = `${idCampo}-erro`

  return (
    <div className="flex flex-col gap-2">
      {/* Rótulo SEMPRE visível e associado. Placeholder-como-rótulo é proibição
          literal do design system — e some no momento em que o usuário digita,
          que é justamente quando ele precisa conferir o que era o campo. */}
      <label htmlFor={idCampo} className="text-rotulo text-tinta">
        {rotulo}
      </label>
      <input
        id={idCampo}
        aria-invalid={erro ? true : undefined}
        aria-describedby={erro ? idErro : undefined}
        className={cn(
          'min-h-11 rounded-campo border bg-superficie px-3 text-corpo text-tinta',
          'transition-colors placeholder:text-tinta-sutil',
          erro ? 'border-vermelho' : 'border-linha-forte',
          mono && 'font-mono tabular-nums',
          className,
        )}
        {...props}
      />
      {erro ? (
        // Status nunca só por cor: vem com texto.
        <p id={idErro} role="alert" className="text-micro text-vermelho">
          {erro}
        </p>
      ) : null}
    </div>
  )
}
