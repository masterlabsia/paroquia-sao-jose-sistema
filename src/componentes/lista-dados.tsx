import type { ReactNode } from 'react'

export interface ListaDadosProps {
  itens: readonly { rotulo: string; valor: ReactNode }[]
}

/** Ficha: rótulo acima do valor. Ausência é dita por extenso, nunca com traço. */
export function ListaDados({ itens }: ListaDadosProps) {
  return (
    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
      {itens.map(({ rotulo, valor }) => (
        <div key={rotulo} className="min-w-0">
          <dt className="text-micro text-tinta-fraca">{rotulo}</dt>
          <dd className="mt-1 text-corpo break-words text-tinta">
            {valor || <span className="text-tinta-sutil">Não informado</span>}
          </dd>
        </div>
      ))}
    </dl>
  )
}
