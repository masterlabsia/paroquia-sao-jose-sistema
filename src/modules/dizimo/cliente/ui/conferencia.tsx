'use client'

import { useState, useTransition } from 'react'

import { Aviso } from '@/componentes/aviso'
import { Botao } from '@/componentes/botao'
import { Cartao } from '@/componentes/cartao'
import { hojeNaParoquia, horaNaParoquia, dataHora } from '@/lib/hoje'

import { faltaAprovar, juntar, type PedidoAprovacao } from '../../dominio/conferencia'
import { horaCurta, type EstadoDoLote, type ResultadoMesa } from '../../dominio/mesa'

export interface ConferenciaProps {
  estado: EstadoDoLote
  aoAprovar: (pedido: PedidoAprovacao) => Promise<ResultadoMesa>
  /** Só para quem pode indicar outra pessoa. */
  aoIndicar?: () => void
  aoConcluir: () => Promise<void>
}

function quando(em: string) {
  const instante = new Date(em)
  return hojeNaParoquia(instante) === hojeNaParoquia()
    ? `às ${horaCurta(horaNaParoquia(instante))}`
    : `em ${dataHora(em)}`
}

/** Quem já aprovou, quem falta e, para quem falta, o botão (DIZ-004-R02 e R03). */
export function Conferencia({ estado, aoAprovar, aoIndicar, aoConcluir }: ConferenciaProps) {
  const { lote, aprovacoes, mudou, fecha, quemFecha } = estado
  const [erro, setErro] = useState<string>()
  const [pendente, iniciar] = useTransition()
  const falta = faltaAprovar(aprovacoes)
  const aprovei = aprovacoes.some((a) => a.eu && a.em !== null)
  const minha = aprovacoes.some((a) => a.eu && a.em === null)

  return (
    <Cartao aria-label="Conferência do lote" className="flex flex-col items-start gap-3">
      <h2 className="text-subtitulo text-tinta">Conferência do lote</h2>
      {mudou && falta && !aprovei ? (
        <Aviso tom="atencao" role="status">
          O lote mudou: é preciso conferir de novo.
        </Aviso>
      ) : null}
      <div className="text-corpo text-tinta">
        {aprovacoes.map((a) =>
          a.em ? (
            <p key={a.id}>
              Aprovado por {a.quem} {quando(a.em)}
            </p>
          ) : null,
        )}
        <p className="font-medium">
          {falta ?? (fecha ? 'Todos aprovaram. Já dá para fechar.' : 'Todos aprovaram.')}
        </p>
        {aprovacoes
          .filter((a) => a.noLugarDe.length > 0)
          .map((a) => (
            <p key={a.id} className="text-apoio text-tinta-fraca">
              {a.quem} confere no lugar de {juntar(a.noLugarDe)}.
            </p>
          ))}
      </div>
      {minha ? (
        <>
          <p className="text-apoio text-tinta-fraca">
            Confira nesta tela as contribuições, os totais e o dinheiro contado. Se achar um erro,
            não aprove: corrija o registro ou fale com {quemFecha.nome}.
          </p>
          <Botao
            variante="secundario"
            disabled={pendente}
            onClick={() =>
              iniciar(async () => {
                const feito = await aoAprovar({ lote: lote.id, versao: lote.versao }).catch(
                  (): ResultadoMesa => ({
                    erro: 'Sem resposta do servidor. Confira a internet e tente de novo.',
                  }),
                )
                setErro(feito.erro)
                await aoConcluir()
              })
            }
          >
            {pendente ? 'Salvando…' : 'Conferi e aprovo'}
          </Botao>
        </>
      ) : null}
      {falta && aoIndicar ? (
        <Botao variante="discreto" onClick={aoIndicar}>
          Indicar outra pessoa
        </Botao>
      ) : null}
      {erro ? (
        <Aviso tom="erro" role="alert">
          {erro}
        </Aviso>
      ) : null}
    </Cartao>
  )
}
