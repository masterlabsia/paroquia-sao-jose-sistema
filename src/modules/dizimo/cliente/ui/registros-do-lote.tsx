'use client'

import { useState } from 'react'

import { Botao } from '@/componentes/botao'
import { Cartao } from '@/componentes/cartao'
import { Pilula } from '@/componentes/pilula'
import { Valor } from '@/componentes/valor'
import { dataHora } from '@/lib/hoje'

import { nomeDaCompetencia } from '../../dominio/competencia'
import { formatarData } from '../../dominio/data'
import { ROTULO_FORMA } from '../../dominio/lote'
import type { Lote, Registro } from '../../dominio/mesa'
import type { Correcao } from './corrigir-registro'

export interface RegistrosDoLoteProps {
  lote: Lote
  registros: Registro[]
  opera: boolean
  /** Contribuições com pedido de correção em espera. */
  emEspera: ReadonlySet<string>
  aoMexer: (registro: Registro, modo: Correcao) => void
  aoPedirRecibo: (registro: Registro) => void
}

const VISIVEIS = 20

export function RegistrosDoLote({
  lote,
  registros,
  opera,
  emEspera,
  aoMexer,
  aoPedirRecibo,
}: RegistrosDoLoteProps) {
  const [todos, setTodos] = useState(false)
  if (registros.length === 0) {
    return (
      <Cartao>
        <h2 className="text-subtitulo text-tinta">Contribuições deste lote</h2>
        <p className="mt-2 text-apoio text-tinta-fraca">
          Nenhuma ainda. As registradas em qualquer um dos computadores aparecem aqui.
        </p>
      </Cartao>
    )
  }
  const validas = registros.filter((r) => r.estornadoEm === null).length

  return (
    <Cartao className="overflow-x-auto p-0">
      <h2 className="px-4 py-4 text-subtitulo text-tinta">Contribuições deste lote</h2>
      <table className="w-full text-left">
        <thead className="bg-rebaixo text-micro text-tinta-fraca">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">
              Dizimista
            </th>
            <th scope="col" className="px-4 py-3 text-right font-medium">
              Valor
            </th>
            {opera ? (
              <th scope="col" className="w-px px-4 py-3 font-medium">
                <span className="sr-only">Ações</span>
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {(todos ? registros : registros.slice(0, VISIVEIS)).map((r) => (
            <tr key={r.id} className="border-t border-linha align-top">
              <th scope="row" className="px-4 py-3 font-normal">
                <span className="flex flex-wrap items-center gap-2 text-corpo text-tinta">
                  <span className="font-mono text-micro tabular-nums">{r.dizimista.codigo}</span>
                  <span className="font-medium">{r.dizimista.nome}</span>
                  {r.estornadoEm ? <Pilula>Estornado</Pilula> : null}
                </span>
                <span className="mt-1 block text-micro text-tinta-fraca">
                  {ROTULO_FORMA[r.forma]} · {nomeDaCompetencia(r.competencia)}
                  {r.dataPagamento === lote.data
                    ? null
                    : ` · contribuiu em ${formatarData(r.dataPagamento)}`}
                </span>
                <span className="block text-micro text-tinta-fraca">
                  {r.corrige ? 'Corrigido' : 'Registrado'} por {r.quem} em {dataHora(r.em)}
                </span>
                {emEspera.has(r.id) ? (
                  <span className="block text-micro text-ambar">Correção esperando aprovação</span>
                ) : null}
                {r.estornadoEm ? (
                  <span className="block text-micro text-tinta-fraca">
                    Estornado por {r.estornadoPor} em {dataHora(r.estornadoEm)}: {r.motivoEstorno}
                  </span>
                ) : null}
              </th>
              <td className="px-4 py-3 text-right text-corpo">
                <Valor className={r.estornadoEm ? 'line-through' : undefined}>{r.valor}</Valor>
              </td>
              {opera ? (
                <td className="px-2 py-1">
                  {r.estornadoEm ? null : (
                    <span className="flex justify-end max-sm:flex-col">
                      <Botao
                        variante="discreto"
                        className="px-3"
                        aria-label={`Recibo da contribuição de ${r.dizimista.nome}`}
                        onClick={() => aoPedirRecibo(r)}
                      >
                        Recibo
                      </Botao>
                      {emEspera.has(r.id) ? null : (
                        <>
                          <Botao
                            variante="discreto"
                            className="px-3"
                            aria-label={`Corrigir a contribuição de ${r.dizimista.nome}`}
                            onClick={() => aoMexer(r, 'corrigir')}
                          >
                            Corrigir
                          </Botao>
                          <Botao
                            variante="discreto"
                            className="px-3"
                            aria-label={`Estornar a contribuição de ${r.dizimista.nome}`}
                            onClick={() => aoMexer(r, 'estornar')}
                          >
                            Estornar
                          </Botao>
                        </>
                      )}
                    </span>
                  )}
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-linha px-4 py-3">
        <p className="text-micro text-tinta-fraca">
          {validas} {validas === 1 ? 'contribuição' : 'contribuições'}
          {registros.length > validas ? ` e ${registros.length - validas} estornadas` : ''}
        </p>
        {!todos && registros.length > VISIVEIS ? (
          <Botao variante="secundario" onClick={() => setTodos(true)}>
            Ver todas
          </Botao>
        ) : null}
      </div>
    </Cartao>
  )
}
