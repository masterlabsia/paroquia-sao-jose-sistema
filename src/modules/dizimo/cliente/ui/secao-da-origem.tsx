import type { ReactNode } from 'react'

import { ROTULO_ORIGEM, type OrigemLote } from '../../dominio/mesa'

/** Uma das três partes do fim de semana (DIZ-002-R02). */
export function SecaoDaOrigem({ origem, children }: { origem: OrigemLote; children: ReactNode }) {
  return (
    <section aria-labelledby={`lotes-${origem}`} className="flex flex-col gap-3">
      <h3 id={`lotes-${origem}`} className="text-subtitulo text-tinta">
        {ROTULO_ORIGEM[origem]}
      </h3>
      {children}
    </section>
  )
}
