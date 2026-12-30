'use client'

import { useRouter } from 'next/navigation'

import { Botao } from '@/componentes/botao'
import { dataHora } from '@/lib/hoje'

import type { Periodo } from '../../dominio/periodo'
import type {
  ExtratoEmitido,
  PapelImpressao,
  PedidoRecibo,
  ResultadoRecibo,
} from '../../dominio/recibo'
import { CopiarExtrato } from './copiar-extrato'
import { EscolhaPapel } from './escolha-papel'
import { LinkDaLinha } from './link-da-linha'
import { useRecibo } from './use-recibo'

export interface AcoesDoExtratoProps {
  periodo: Periodo
  /** O que se cola no grupo. */
  texto: string
  papel: PapelImpressao
  emitidos: readonly ExtratoEmitido[]
  aoEmitir: (pedido: PedidoRecibo) => Promise<ResultadoRecibo>
}

/** Cada impressão é um recibo novo, com número próprio (DIZ-002-R04). */
export function AcoesDoExtrato({
  periodo: { inicio, fim },
  texto,
  papel,
  emitidos,
  aoEmitir,
}: AcoesDoExtratoProps) {
  const roteador = useRouter()
  const { emitir, pendente, saida } = useRecibo()
  return (
    <div className="flex flex-col gap-4 border-t border-linha pt-4">
      <div className="flex flex-wrap items-start gap-3">
        <Botao
          disabled={pendente}
          onClick={() =>
            emitir(
              () => aoEmitir({ modelo: 'extrato_periodo', inicio, fim }),
              // O banco soma na hora: a tela pode estar atrás do que foi para o papel.
              () => roteador.refresh(),
            )
          }
        >
          {pendente ? 'Emitindo…' : 'Imprimir extrato'}
        </Botao>
        {/* Só esta parte recomeça ao trocar de período. O quadro da impressão continua, senão
            sair logo depois de imprimir cancelaria o papel de um recibo já numerado. */}
        <CopiarExtrato key={`${inicio} ${fim}`} texto={texto} />
      </div>
      {saida}
      {emitidos.length > 0 ? (
        <section aria-labelledby="extratos-impressos">
          <h4 id="extratos-impressos" className="text-rotulo text-tinta">
            Últimos extratos impressos
          </h4>
          <ul>
            {emitidos.map(({ id, numero, em, por }) => (
              <li key={id} className="flex flex-wrap items-center gap-x-3 text-apoio">
                <LinkDaLinha href={`/dizimo/recibos/${id}`}>Extrato nº {numero}</LinkDaLinha>
                <span className="text-tinta-fraca">
                  {por}, em {dataHora(em)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <div className="max-w-72">
        <EscolhaPapel papel={papel} />
      </div>
    </div>
  )
}
