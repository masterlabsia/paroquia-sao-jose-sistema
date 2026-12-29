import type { ReactNode } from 'react'

export interface CabecalhoPaginaProps {
  titulo: string
  /** Uma linha dizendo o que a tela mostra. */
  descricao?: ReactNode
  /** A ação primária da tela. Uma só. */
  acao?: ReactNode
}

export function CabecalhoPagina({ titulo, descricao, acao }: CabecalhoPaginaProps) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <h1 className="text-titulo text-tinta">{titulo}</h1>
        {descricao ? (
          <p className="mt-1 max-w-[64ch] text-apoio text-tinta-fraca">{descricao}</p>
        ) : null}
      </div>
      {acao}
    </header>
  )
}
