import type { ReactNode } from 'react'

import { Aviso } from '@/componentes/aviso'
import { Cartao } from '@/componentes/cartao'
import { Valor } from '@/componentes/valor'

import { FORMAS, ROTULO_FORMA } from '../../dominio/lote'
import { fraseDeAbertos, type TotaisDoPeriodo as Totais } from '../../dominio/periodo'

export interface TotaisDoPeriodoProps {
  totais: Totais
  /** O que se faz com o total. */
  children?: ReactNode
}

export function TotaisDoPeriodo({
  totais: { total, formas, contribuicoes, abertos },
  children,
}: TotaisDoPeriodoProps) {
  return (
    <Cartao aria-label="Total do período">
      <h3 className="text-rotulo text-tinta-fraca">
        {contribuicoes === 1 ? '1 contribuição' : `${contribuicoes} contribuições`}
      </h3>
      <p className="mt-1 text-heroi text-tinta">
        <Valor>{total}</Valor>
      </p>
      <dl className="mt-4 grid gap-x-8 sm:grid-cols-2 xl:grid-cols-4">
        {FORMAS.map((forma) => (
          <div
            key={forma}
            className="flex items-baseline justify-between gap-4 border-t border-linha py-2 text-corpo"
          >
            <dt className="text-tinta">{ROTULO_FORMA[forma]}</dt>
            <dd>
              <Valor>{formas[forma]}</Valor>
            </dd>
          </div>
        ))}
      </dl>
      {abertos > 0 ? (
        <Aviso tom="atencao" className="mt-3">
          {fraseDeAbertos(abertos)}.
        </Aviso>
      ) : null}
      {children ? <div className="mt-4">{children}</div> : null}
    </Cartao>
  )
}
