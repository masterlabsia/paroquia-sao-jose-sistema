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
import { lerValor, numeroBr, reais } from '@/lib/dinheiro'

import { diferencas, ROTULO_FORMA, totaisPorForma } from '../../dominio/lote'
import {
  MINIMO_MOTIVO,
  type Lote,
  type LoteComRegistros,
  type PedidoFechamento,
  type ResultadoMesa,
} from '../../dominio/mesa'

export interface FecharLoteProps extends LoteComRegistros {
  /** Pedir a conferência usa o mesmo formulário: contar e justificar. */
  modo: 'pedir' | 'fechar'
  /** Os outros já aprovaram o contado: fechar só confirma. */
  conferido: boolean
  aoCancelar: () => void
  aoEnviar: (pedido: PedidoFechamento) => Promise<ResultadoMesa>
  aoConcluir: () => Promise<void>
}

/** Quem conta de novo parte do que já informou. */
const contadoDe = ({ contado }: Lote) => ({
  dinheiro: contado.dinheiro == null ? '' : numeroBr(contado.dinheiro),
  debito: contado.debito == null ? '' : numeroBr(contado.debito),
  credito: contado.credito == null ? '' : numeroBr(contado.credito),
})

export function FecharLote({
  lote,
  registros,
  modo,
  conferido,
  aoCancelar,
  aoEnviar,
  aoConcluir,
}: FecharLoteProps) {
  const [contado, setContado] = useState(() => contadoDe(lote))
  const [justificativa, setJustificativa] = useState(lote.justificativa ?? '')
  const [resultado, setResultado] = useState<ResultadoMesa>({})
  const [pendente, iniciar] = useTransition()

  const pedindo = modo === 'pedir'
  const jaContado = !pedindo && conferido
  const soPix = lote.origem === 'pix_direto'
  const totais = totaisPorForma(registros)
  // Ao vivo: se o outro computador registrar algo agora, a diferença muda aqui.
  const faltas = diferencas(totais, {
    dinheiro: lerValor(contado.dinheiro),
    debito: lerValor(contado.debito),
    credito: lerValor(contado.credito),
  })

  const campo = (forma: keyof typeof contado) => ({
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
              const feito = await aoEnviar({
                lote: lote.id,
                ...(jaContado ? { dinheiro: '', debito: '', credito: '' } : contado),
                justificativa: jaContado ? '' : justificativa,
              }).catch((): ResultadoMesa => ({
                erro: 'Sem resposta do servidor. Confira a internet e tente de novo.',
              }))
              await aoConcluir()
              setResultado(feito)
              if (!feito.erro && !feito.erros) aoCancelar()
            })
          }}
        >
          <DialogHeader>
            <DialogTitle>{pedindo ? 'Pedir conferência' : 'Fechar lote'}</DialogTitle>
            <DialogDescription>
              {pedindo
                ? 'Quem trabalhou no lote confere os registros e o dinheiro contado. Se algo mudar depois, todos conferem de novo.'
                : 'Depois de fechado, o lote não reabre e não recebe contribuição nova. Corrigir um erro passa a pedir a aprovação de outra pessoa.'}
            </DialogDescription>
          </DialogHeader>

          {soPix ? (
            <p className="text-corpo text-tinta">
              São {reais(totais.pix)} em PIX. Não há dinheiro a contar.
            </p>
          ) : jaContado ? (
            <p className="text-corpo text-tinta">
              Dinheiro contado: {reais(lote.contado.dinheiro ?? 0)}. Quem trabalhou no lote já
              conferiu.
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
              {jaContado ? (
                <p className="text-apoio text-tinta">Justificativa: {lote.justificativa}</p>
              ) : (
                <Campo
                  rotulo="Justificativa"
                  ajuda={`Pelo menos ${MINIMO_MOTIVO} letras. Exemplo: faltou uma nota de dez.`}
                  autoComplete="off"
                  maxLength={500}
                  value={justificativa}
                  onChange={(evento) => setJustificativa(evento.target.value)}
                />
              )}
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
              {pendente
                ? 'Salvando…'
                : pedindo
                  ? 'Pedir conferência'
                  : faltas.length > 0
                    ? 'Fechar com diferença'
                    : 'Fechar lote'}
            </Botao>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
