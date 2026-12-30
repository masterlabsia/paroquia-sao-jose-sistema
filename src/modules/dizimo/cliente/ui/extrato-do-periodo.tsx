'use client'

import { Botao } from '@/componentes/botao'

import type { Periodo } from '../../dominio/periodo'
import type { PapelImpressao, PedidoRecibo, ResultadoRecibo } from '../../dominio/recibo'
import { CopiarExtrato } from './copiar-extrato'
import { EscolhaPapel } from './escolha-papel'
import { useRecibo } from './use-recibo'

export interface ExtratoDoPeriodoProps {
  periodo: Periodo
  /** O que se cola no grupo. */
  texto: string
  papel: PapelImpressao
  aoEmitir: (pedido: PedidoRecibo) => Promise<ResultadoRecibo>
}

/** Cada impressão é um recibo novo, com número próprio (DIZ-002-R04). */
export function ExtratoDoPeriodo({
  periodo: { inicio, fim },
  texto,
  papel,
  aoEmitir,
}: ExtratoDoPeriodoProps) {
  const { emitir, pendente, saida } = useRecibo()
  return (
    <div className="flex flex-col gap-4 border-t border-linha pt-4">
      <div className="flex flex-wrap items-start gap-3">
        <Botao
          disabled={pendente}
          onClick={() => emitir(() => aoEmitir({ modelo: 'extrato_periodo', inicio, fim }))}
        >
          {pendente ? 'Emitindo…' : 'Imprimir extrato'}
        </Botao>
        <CopiarExtrato texto={texto} />
      </div>
      {saida}
      <div className="max-w-72">
        <EscolhaPapel papel={papel} />
      </div>
    </div>
  )
}
