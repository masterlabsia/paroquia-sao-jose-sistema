'use client'

import { useState, useTransition } from 'react'

import { Aviso } from '@/componentes/aviso'
import { Botao } from '@/componentes/botao'

import type { EventoHistorico } from '../../dominio/historico'
import { Historico } from './ficha-dizimista'

export function HistoricoDoLote({
  id,
  aoVer,
}: {
  id: string
  aoVer: (id: string) => Promise<EventoHistorico[]>
}) {
  const [eventos, setEventos] = useState<EventoHistorico[]>()
  const [falhou, setFalhou] = useState(false)
  const [pendente, iniciar] = useTransition()

  return (
    <div className="flex flex-col items-start gap-3">
      <Botao
        variante="secundario"
        disabled={pendente}
        onClick={() =>
          iniciar(async () => {
            const achados = await aoVer(id).catch(() => null)
            setFalhou(achados === null)
            if (achados) setEventos(achados)
          })
        }
      >
        {pendente ? 'Carregando…' : eventos ? 'Atualizar histórico' : 'Ver histórico do lote'}
      </Botao>
      {falhou ? (
        <Aviso tom="erro" role="alert">
          O histórico não abriu. Confira a internet e tente de novo.
        </Aviso>
      ) : null}
      {eventos ? (
        <div className="w-full">
          <Historico eventos={eventos} />
        </div>
      ) : null}
    </div>
  )
}
