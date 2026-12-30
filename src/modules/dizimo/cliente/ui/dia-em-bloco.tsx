import { cn } from '@/lib/utils'

type Tom = 'comum' | 'hoje' | 'vazio'

const TONS: Record<Tom, string> = {
  comum: 'bg-realce',
  hoje: 'bg-tinta text-superficie',
  // Tracejado: a missa aconteceu, o lote não existe.
  vazio: 'border border-dashed border-linha-forte',
}

export interface DiaEmBlocoProps {
  dia: number
  /** Três letras: o dia da semana ou o mês. */
  legenda: string
  /** A data como se lê, para quem não vê o bloco. */
  data: string
  tom?: Tom
}

export function DiaEmBloco({ dia, legenda, data, tom = 'comum' }: DiaEmBlocoProps) {
  return (
    <span
      className={cn(
        'relative flex size-12 shrink-0 flex-col items-center justify-center rounded-cartao',
        TONS[tom],
      )}
    >
      <span className="sr-only">{data}</span>
      <span aria-hidden="true" className="text-seccao leading-tight tabular-nums">
        {String(dia).padStart(2, '0')}
      </span>
      <span aria-hidden="true" className="text-micro leading-tight font-normal">
        {legenda}
      </span>
    </span>
  )
}
