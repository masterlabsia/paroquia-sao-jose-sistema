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

import { PENDENCIAS, type ResultadoCadastro } from '../../dominio/cadastro'

const SEM_RESPOSTA: ResultadoCadastro = {
  erro: 'Sem resposta do servidor. Confira a internet e tente de novo.',
}

function useAcao() {
  const [erro, setErro] = useState<string>()
  const [pendente, iniciar] = useTransition()
  const executar = (acao: () => Promise<ResultadoCadastro>, aoDarCerto?: () => void) =>
    iniciar(async () => {
      const resultado = await acao().catch(() => SEM_RESPOSTA)
      setErro(resultado.erro)
      if (!resultado.erro) aoDarCerto?.()
    })
  return { erro, pendente, executar, limpar: () => setErro(undefined) }
}

export interface PendenciasProps {
  id: string
  pendencias: string[]
  escreve: boolean
  aoConferir: (id: string, pendencia: string) => Promise<ResultadoCadastro>
}

/** O que a importação deixou a conferir. */
export function Pendencias({ id, pendencias, escreve, aoConferir }: PendenciasProps) {
  const { erro, pendente, executar } = useAcao()
  const conhecidas = pendencias.filter((p) => PENDENCIAS[p])
  if (conhecidas.length === 0) return null

  return (
    <Aviso tom="atencao">
      <h2 className="font-medium">A conferir neste cadastro</h2>
      <ul>
        {conhecidas.map((pendencia) => (
          <li
            key={pendencia}
            className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1"
          >
            {PENDENCIAS[pendencia]!.texto}
            {escreve && PENDENCIAS[pendencia]!.seConfere ? (
              <Botao
                variante="secundario"
                disabled={pendente}
                onClick={() => executar(() => aoConferir(id, pendencia))}
              >
                Já conferi
              </Botao>
            ) : null}
          </li>
        ))}
      </ul>
      {erro ? (
        <p role="alert" className="mt-2 font-medium">
          {erro}
        </p>
      ) : null}
    </Aviso>
  )
}

export interface MudarSituacaoProps {
  id: string
  nome: string
  ativo: boolean
  aoMudar: (id: string, ativo: boolean, motivo: string) => Promise<ResultadoCadastro>
}

/** Dizimista não se exclui: fica inativo, com o motivo, e pode voltar. */
export function MudarSituacao({ id, nome, ativo, aoMudar }: MudarSituacaoProps) {
  const { erro, pendente, executar, limpar } = useAcao()
  const [aberto, setAberto] = useState(false)
  const [motivo, setMotivo] = useState('')

  if (!ativo) {
    return (
      <div className="flex flex-col items-start gap-3">
        <Botao
          variante="secundario"
          disabled={pendente}
          onClick={() => executar(() => aoMudar(id, true, ''))}
        >
          {pendente ? 'Reativando…' : 'Reativar dizimista'}
        </Botao>
        {erro ? (
          <Aviso tom="erro" role="alert">
            {erro}
          </Aviso>
        ) : null}
      </div>
    )
  }

  return (
    <>
      <Botao
        variante="perigo"
        className="self-start"
        onClick={() => {
          limpar()
          setAberto(true)
        }}
      >
        Marcar como inativo…
      </Botao>
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent>
          <form
            className="flex flex-col gap-5"
            onSubmit={(evento) => {
              evento.preventDefault()
              executar(
                () => aoMudar(id, false, motivo),
                () => {
                  setAberto(false)
                  setMotivo('')
                },
              )
            }}
          >
            <DialogHeader>
              <DialogTitle>Marcar {nome} como inativo</DialogTitle>
              <DialogDescription>
                O cadastro e o código continuam guardados, e dá para reativar depois.
              </DialogDescription>
            </DialogHeader>
            <Campo
              rotulo="Motivo"
              ajuda="Exemplo: mudou de paróquia."
              value={motivo}
              maxLength={300}
              required
              autoComplete="off"
              onChange={(evento) => setMotivo(evento.target.value)}
            />
            {erro ? (
              <Aviso tom="erro" role="alert">
                {erro}
              </Aviso>
            ) : null}
            <DialogFooter>
              <Botao variante="discreto" onClick={() => setAberto(false)}>
                Cancelar
              </Botao>
              <Botao type="submit" variante="perigo" disabled={pendente || !motivo.trim()}>
                {pendente ? 'Salvando…' : 'Marcar como inativo'}
              </Botao>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
