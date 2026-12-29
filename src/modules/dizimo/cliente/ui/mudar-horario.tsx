'use client'

import { useState, useTransition } from 'react'

import { Aviso } from '@/componentes/aviso'
import { Botao } from '@/componentes/botao'
import { Campo } from '@/componentes/campo'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/componentes/ui/dialog'

import type { Lote, ResultadoMesa } from '../../dominio/mesa'

/** Lote aberto na missa errada: sem isto, ela ficaria ocupada para sempre. */
export function MudarHorario({
  lote,
  aoFechar,
  aoMudar,
  aoConcluir,
}: {
  lote: Lote
  aoFechar: () => void
  aoMudar: (lote: string, horario: string) => Promise<ResultadoMesa>
  aoConcluir: () => void
}) {
  const [horario, setHorario] = useState(lote.horario ?? '')
  const [resultado, setResultado] = useState<ResultadoMesa>({})
  const [pendente, iniciar] = useTransition()
  return (
    <Dialog open onOpenChange={(aberto) => !aberto && aoFechar()}>
      <DialogContent>
        <form
          noValidate
          className="flex flex-col gap-5"
          onSubmit={(evento) => {
            evento.preventDefault()
            iniciar(async () => {
              const feito = await aoMudar(lote.id, horario).catch((): ResultadoMesa => ({
                erro: 'Sem resposta do servidor. Confira a internet e tente de novo.',
              }))
              setResultado(feito)
              if (feito.erro || feito.erros) return
              aoConcluir()
              aoFechar()
            })
          }}
        >
          <DialogHeader>
            <DialogTitle>Mudar o horário da missa</DialogTitle>
            <DialogDescription>
              O que já foi registrado continua no lote. A data não muda.
            </DialogDescription>
          </DialogHeader>
          <Campo
            rotulo="Horário"
            type="time"
            value={horario}
            erro={resultado.erros?.horario}
            onChange={(evento) => setHorario(evento.target.value)}
            className="max-w-48"
          />
          {resultado.erro ? (
            <Aviso tom="erro" role="alert">
              {resultado.erro}
            </Aviso>
          ) : null}
          <DialogFooter>
            <Botao variante="discreto" onClick={aoFechar}>
              Cancelar
            </Botao>
            <Botao type="submit" disabled={pendente}>
              {pendente ? 'Salvando…' : 'Mudar horário'}
            </Botao>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
