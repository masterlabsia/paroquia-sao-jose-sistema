import type { ReactNode } from 'react'

import { Cartao } from '@/componentes/cartao'

export interface EstadoVazioProps {
  /** O que é esta tela ou o que aconteceu. "Nenhum registro" não serve. */
  titulo: string
  children: ReactNode
  /** A primeira ação possível. */
  acao?: ReactNode
}

export function EstadoVazio({ titulo, children, acao }: EstadoVazioProps) {
  return (
    <Cartao className="flex flex-col items-center px-6 py-12 text-center">
      <h2 className="text-seccao text-tinta">{titulo}</h2>
      <p className="mt-2 max-w-[56ch] text-apoio text-tinta-fraca">{children}</p>
      {acao ? <div className="mt-5">{acao}</div> : null}
    </Cartao>
  )
}
