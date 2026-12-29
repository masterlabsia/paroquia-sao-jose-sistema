'use client'

import { useState } from 'react'

import { Aviso } from '@/componentes/aviso'
import { Botao } from '@/componentes/botao'

import type { ResultadoRecibo } from '../../dominio/recibo'
import { useRecibo } from './use-recibo'

export function SegundaVia({
  id,
  aoEmitir,
}: {
  id: string
  aoEmitir: (id: string) => Promise<ResultadoRecibo>
}) {
  const { emitir, pendente, saida } = useRecibo()
  const [feita, setFeita] = useState(false)
  return (
    <div className="flex flex-col items-start gap-3">
      <Botao
        disabled={pendente}
        onClick={() => {
          setFeita(false)
          emitir(
            () => aoEmitir(id),
            () => setFeita(true),
          )
        }}
      >
        {pendente ? 'Preparando…' : 'Imprimir 2ª via'}
      </Botao>
      {feita ? (
        <Aviso tom="certo" role="status">
          2ª via registrada e enviada para impressão.
        </Aviso>
      ) : null}
      {saida}
    </div>
  )
}
