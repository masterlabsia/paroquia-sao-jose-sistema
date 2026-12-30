'use client'

import { useRouter } from 'next/navigation'

import { Botao } from '@/componentes/botao'
import { Cartao } from '@/componentes/cartao'
import { LinkBotao } from '@/componentes/link-botao'

import type { Lote } from '../../dominio/mesa'
import type { PapelImpressao, PedidoRecibo, ResultadoRecibo } from '../../dominio/recibo'
import { CopiarExtrato } from './copiar-extrato'
import { EscolhaPapel } from './escolha-papel'
import { useRecibo } from './use-recibo'

export interface RecibosDoLoteProps {
  lote: Lote
  papel: PapelImpressao
  /** Pároco e administração veem extrato, e não a entrega do dinheiro. */
  podeEntregar: boolean
  /** O texto que se cola no grupo. */
  extrato: string
  /** O recibo de entrega, se já saiu. */
  entrega: { id: string; numero: number } | null
  aoEmitir: (pedido: PedidoRecibo) => Promise<ResultadoRecibo>
}

export function RecibosDoLote({
  lote,
  papel,
  podeEntregar,
  extrato,
  entrega,
  aoEmitir,
}: RecibosDoLoteProps) {
  const roteador = useRouter()
  const { emitir, pendente, saida } = useRecibo()
  const levaDinheiro = podeEntregar && lote.situacao !== 'aberto' && !!lote.contado.dinheiro

  return (
    <Cartao className="flex flex-col gap-4">
      <h2 className="text-subtitulo text-tinta">Recibos</h2>
      {levaDinheiro ? (
        <div className="flex flex-col gap-3">
          <p className="text-apoio text-tinta-fraca">
            {entrega
              ? `O recibo de entrega já saiu, com o nº ${entrega.numero}.`
              : 'Leve o recibo de entrega com o dinheiro, para a Sacristia assinar.'}
          </p>
          {entrega ? (
            <LinkBotao variante="secundario" href={`/dizimo/recibos/${entrega.id}`}>
              Ver recibo de entrega
            </LinkBotao>
          ) : (
            <Botao
              disabled={pendente}
              onClick={() =>
                emitir(
                  () => aoEmitir({ modelo: 'entrega_especie', lote: lote.id }),
                  () => roteador.refresh(),
                )
              }
            >
              Imprimir recibo de entrega
            </Botao>
          )}
        </div>
      ) : null}
      <Botao
        variante="secundario"
        disabled={pendente}
        onClick={() => emitir(() => aoEmitir({ modelo: 'extrato_lote', lote: lote.id }))}
      >
        Imprimir extrato do lote
      </Botao>
      <CopiarExtrato texto={extrato} />
      {saida}
      <EscolhaPapel papel={papel} />
    </Cartao>
  )
}
