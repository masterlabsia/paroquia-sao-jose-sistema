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
import { lerValor, reais } from '@/lib/dinheiro'

import { diferencas, ROTULO_FORMA, totaisPorForma } from '../../dominio/lote'
import {
  MINIMO_MOTIVO,
  type EstadoDoLote,
  type PedidoFechamento,
  type ResultadoMesa,
} from '../../dominio/mesa'

export interface FecharLoteProps extends Pick<EstadoDoLote, 'lote' | 'registros'> {
  aoCancelar: () => void
  aoFecharLote: (pedido: PedidoFechamento) => Promise<ResultadoMesa>
  aoConcluir: () => Promise<void>
}

const VAZIO = { dinheiro: '', debito: '', credito: '' }

export function FecharLote({
  lote,
  registros,
  aoCancelar,
  aoFecharLote,
  aoConcluir,
}: FecharLoteProps) {
  const [contado, setContado] = useState(VAZIO)
  const [justificativa, setJustificativa] = useState('')
  const [resultado, setResultado] = useState<ResultadoMesa>({})
  const [pendente, iniciar] = useTransition()

  const soPix = lote.origem === 'pix_direto'
  const totais = totaisPorForma(registros)
  // Ao vivo: se o outro computador registrar algo agora, a diferença muda aqui.
  const faltas = diferencas(totais, {
    dinheiro: lerValor(contado.dinheiro),
    debito: lerValor(contado.debito),
    credito: lerValor(contado.credito),
  })

  const campo = (forma: keyof typeof VAZIO) => ({
    inputMode: 'decimal' as const,
    autoComplete: 'off',
    maxLength: 15,
    value: contado[forma],
    erro: resultado.erros?.[forma],
    onChange: (evento: { target: { value: string } }) =>
      setContado((antes) => ({ ...antes, [forma]: evento.target.value })),
  })

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && aoCancelar()}>
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto"
        onEscapeKeyDown={(evento) => evento.preventDefault()}
        onInteractOutside={(evento) => evento.preventDefault()}
      >
        <form
          noValidate
          className="flex flex-col gap-5"
          onSubmit={(evento) => {
            evento.preventDefault()
            iniciar(async () => {
              const feito = await aoFecharLote({ lote: lote.id, ...contado, justificativa }).catch(
                (): ResultadoMesa => ({
                  erro: 'Sem resposta do servidor. Confira a internet e tente de novo.',
                }),
              )
              await aoConcluir()
              setResultado(feito)
              if (!feito.erro && !feito.erros) aoCancelar()
            })
          }}
        >
          <DialogHeader>
            <DialogTitle>Fechar lote</DialogTitle>
            <DialogDescription>
              Depois de fechado, o lote não reabre e não recebe contribuição nova. Um erro ainda
              pode ser corrigido.
            </DialogDescription>
          </DialogHeader>

          {soPix ? (
            <p className="text-corpo text-tinta">
              São {reais(totais.pix)} em PIX. Não há dinheiro a contar.
            </p>
          ) : (
            <>
              <Campo
                rotulo="Dinheiro contado"
                ajuda="Conte as notas e moedas. Se não houve, escreva 0."
                {...campo('dinheiro')}
              />
              <div className="grid gap-5 sm:grid-cols-2">
                <Campo rotulo="Débito na máquina" opcional {...campo('debito')} />
                <Campo rotulo="Crédito na máquina" opcional {...campo('credito')} />
              </div>
            </>
          )}

          {faltas.length > 0 ? (
            <>
              <Aviso tom="atencao" role="status">
                <p className="font-medium">Não bateu:</p>
                <ul>
                  {faltas.map(({ forma, diferenca }) => (
                    <li key={forma}>
                      {ROTULO_FORMA[forma]}: {diferenca < 0 ? 'faltam' : 'sobram'}{' '}
                      {reais(Math.abs(diferenca))}. O registrado é {reais(totais[forma])}.
                    </li>
                  ))}
                </ul>
              </Aviso>
              <Campo
                rotulo="Justificativa"
                ajuda={`Pelo menos ${MINIMO_MOTIVO} letras. Exemplo: faltou uma nota de dez.`}
                autoComplete="off"
                maxLength={500}
                value={justificativa}
                onChange={(evento) => setJustificativa(evento.target.value)}
              />
            </>
          ) : null}

          {resultado.erro ? (
            <Aviso tom="erro" role="alert">
              {resultado.erro}
            </Aviso>
          ) : null}
          <DialogFooter>
            <Botao variante="discreto" onClick={aoCancelar}>
              Cancelar
            </Botao>
            <Botao type="submit" disabled={pendente}>
              {pendente ? 'Fechando…' : faltas.length > 0 ? 'Fechar com diferença' : 'Fechar lote'}
            </Botao>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
