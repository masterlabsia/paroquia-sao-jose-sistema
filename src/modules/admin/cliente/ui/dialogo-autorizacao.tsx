'use client'

import { useState, useTransition } from 'react'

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
import { hojeNaParoquia } from '@/lib/hoje'

import {
  MINIMO_JUSTIFICATIVA,
  dataAutorizacaoValida,
  justificativaValida,
  type ResultadoAcao,
} from '../../dominio/acesso'

export type AoAprovarComAutorizacao = (
  usuarioId: string,
  papeis: string[],
  data: string,
  como: string,
) => Promise<ResultadoAcao>

export interface DialogoAutorizacaoProps {
  usuario: { id: string; nome: string }
  papeis: readonly string[]
  /** Os papéis por extenso, como a tela os mostra. */
  nomes: string
  aoAprovar: AoAprovarComAutorizacao
  aoConcluir: () => void
  aoFechar: () => void
}

/** Monte só enquanto estiver aberto: cada abertura começa em branco. */
export function DialogoAutorizacao({
  usuario,
  papeis,
  nomes,
  aoAprovar,
  aoConcluir,
  aoFechar,
}: DialogoAutorizacaoProps) {
  const hoje = hojeNaParoquia()
  const [data, setData] = useState('')
  const [como, setComo] = useState('')
  const [erro, setErro] = useState<string>()
  const [pendente, iniciar] = useTransition()

  return (
    <Dialog open onOpenChange={(aberto) => (aberto || pendente ? undefined : aoFechar())}>
      <DialogContent
        onEscapeKeyDown={(evento) => evento.preventDefault()}
        onInteractOutside={(evento) => evento.preventDefault()}
      >
        <form
          className="flex flex-col gap-5"
          onSubmit={(evento) => {
            evento.preventDefault()
            setErro(undefined)
            iniciar(async () => {
              const resultado = await aoAprovar(usuario.id, [...papeis], data, como)
              if (resultado.erro) setErro(resultado.erro)
              else aoConcluir()
            })
          }}
        >
          <DialogHeader>
            <DialogTitle>Aprovar acesso de {usuario.nome}</DialogTitle>
            <DialogDescription>
              Passa a ser: {nomes}. Registre a autorização do pároco. Ela fica no histórico com o
              seu nome e não pode ser alterada depois.
            </DialogDescription>
          </DialogHeader>
          <Campo
            rotulo="Dia em que o pároco autorizou"
            type="date"
            mono
            required
            max={hoje}
            value={data}
            onChange={(evento) => setData(evento.target.value)}
          />
          <Campo
            rotulo="Como ele autorizou"
            ajuda={`Por exemplo: por telefone, depois da missa das 8h. Pelo menos ${MINIMO_JUSTIFICATIVA} letras.`}
            required
            maxLength={500}
            autoComplete="off"
            value={como}
            onChange={(evento) => setComo(evento.target.value)}
          />
          {erro ? (
            <p
              role="alert"
              className="rounded-campo bg-vermelho-fraco px-4 py-3 text-apoio text-vermelho"
            >
              {erro}
            </p>
          ) : null}
          <DialogFooter>
            <Botao variante="discreto" disabled={pendente} onClick={aoFechar}>
              Cancelar
            </Botao>
            <Botao
              type="submit"
              disabled={
                pendente || !dataAutorizacaoValida(data, hoje) || !justificativaValida(como)
              }
            >
              {pendente ? 'Aprovando acesso…' : 'Aprovar acesso'}
            </Botao>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
