'use client'

import { useState } from 'react'

import { Botao } from '@/componentes/botao'
import { Cartao } from '@/componentes/cartao'
import { Pilula } from '@/componentes/pilula'
import { Valor } from '@/componentes/valor'

import { formatarData } from '../../dominio/data'
import { ROTULO_FORMA } from '../../dominio/lote'
import {
  nomeDosMeses,
  type ContribuicaoAgrupada,
  type PedidoRecibo,
  type ResultadoRecibo,
} from '../../dominio/recibo'
import { useRecibo } from './use-recibo'

const VISIVEIS = 12

export interface ContribuicoesDaPessoaProps {
  contribuicoes: ContribuicaoAgrupada[]
  /** O recibo do dizimista é só da Pastoral. */
  emite: boolean
  aoEmitir: (pedido: PedidoRecibo) => Promise<ResultadoRecibo>
}

export function ContribuicoesDaPessoa({
  contribuicoes,
  emite,
  aoEmitir,
}: ContribuicoesDaPessoaProps) {
  const [todas, setTodas] = useState(false)
  const { emitir, pendente, saida } = useRecibo()

  return (
    <Cartao className="p-0">
      <div className="flex flex-col gap-3 px-5 py-4">
        <h2 className="text-subtitulo text-tinta">Contribuições</h2>
        {contribuicoes.length === 0 ? (
          <p className="text-apoio text-tinta-fraca">
            Nenhuma ainda. As registradas na mesa aparecem aqui.
          </p>
        ) : null}
        {saida}
      </div>
      <ul>
        {(todas ? contribuicoes : contribuicoes.slice(0, VISIVEIS)).map((c) => (
          <li
            key={`${c.envio} ${c.estornada}`}
            className="flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-linha px-5 py-2"
          >
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 text-corpo text-tinta">
                {nomeDosMeses(c.meses)}
                {c.estornada ? <Pilula>Estornado</Pilula> : null}
              </p>
              <p className="text-micro text-tinta-fraca">
                {ROTULO_FORMA[c.forma]}, em {formatarData(c.data)}
              </p>
            </div>
            <div className="flex items-center gap-2 text-corpo">
              <Valor className={c.estornada ? 'line-through' : undefined}>{c.total}</Valor>
              {emite && !c.estornada ? (
                <Botao
                  variante="discreto"
                  disabled={pendente}
                  aria-label={`Recibo de ${nomeDosMeses(c.meses)}`}
                  onClick={() =>
                    emitir(() => aoEmitir({ modelo: 'devolucao', envio: c.envio, cupom: false }))
                  }
                >
                  Recibo
                </Botao>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
      {!todas && contribuicoes.length > VISIVEIS ? (
        <div className="border-t border-linha px-5 py-3">
          <Botao variante="secundario" onClick={() => setTodas(true)}>
            Ver as {contribuicoes.length - VISIVEIS} mais antigas
          </Botao>
        </div>
      ) : null}
    </Cartao>
  )
}
