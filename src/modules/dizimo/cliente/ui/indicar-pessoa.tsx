'use client'

import { useState, useTransition } from 'react'

import { Aviso } from '@/componentes/aviso'
import { Botao } from '@/componentes/botao'
import { Campo, CampoSelecao } from '@/componentes/campo'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/componentes/ui/dialog'

import {
  paraConferir,
  paraFechar,
  type Indicavel,
  type PedidoIndicacao,
  type PedidoPassagem,
} from '../../dominio/conferencia'
import { MINIMO_MOTIVO, type EstadoDoLote, type ResultadoMesa } from '../../dominio/mesa'

export interface IndicarPessoaProps {
  para: 'conferir' | 'fechar'
  estado: EstadoDoLote
  indicaveis: readonly Indicavel[]
  aoFechar: () => void
  aoIndicar: (pedido: PedidoIndicacao) => Promise<ResultadoMesa>
  aoPassar: (pedido: PedidoPassagem) => Promise<ResultadoMesa>
  aoConcluir: () => Promise<void>
}

const TEXTOS = {
  conferir: {
    titulo: 'Indicar outra pessoa para conferir',
    descricao:
      'Quem for indicado confere e aprova com o próprio login. O motivo fica no histórico.',
    campo: 'Quem vai conferir',
    enviar: 'Indicar pessoa',
    exemplo: 'passou mal e foi embora',
  },
  fechar: {
    titulo: 'Passar o fechamento',
    descricao:
      'Quem for indicado conta o dinheiro, pede a conferência e fecha. Quem fechava, se trabalhou no lote, passa a precisar aprovar.',
    campo: 'Quem vai fechar',
    enviar: 'Passar o fechamento',
    exemplo: 'perdeu o acesso ao sistema',
  },
}

/** DIZ-004-R05 e R06. O banco confere de novo quem indica e quem pode ser indicado. */
export function IndicarPessoa({
  para,
  estado,
  indicaveis,
  aoFechar,
  aoIndicar,
  aoPassar,
  aoConcluir,
}: IndicarPessoaProps) {
  const faltam = estado.aprovacoes.filter((a) => a.em === null)
  const [noLugarDe, setNoLugarDe] = useState(faltam.length === 1 ? faltam[0]!.id : '')
  const [indicado, setIndicado] = useState('')
  const [motivo, setMotivo] = useState('')
  const [resultado, setResultado] = useState<ResultadoMesa>({})
  const [pendente, iniciar] = useTransition()
  const textos = TEXTOS[para]
  const opcoes =
    para === 'fechar'
      ? paraFechar(indicaveis, estado.quemFecha.id)
      : paraConferir(indicaveis, estado.quemFecha.id, noLugarDe)

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && aoFechar()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <form
          noValidate
          className="flex flex-col gap-5"
          onSubmit={(evento) => {
            evento.preventDefault()
            iniciar(async () => {
              const pedido = { lote: estado.lote.id, indicado, motivo }
              const envio =
                para === 'conferir' ? aoIndicar({ ...pedido, noLugarDe }) : aoPassar(pedido)
              const feito = await envio.catch((): ResultadoMesa => ({
                erro: 'Sem resposta do servidor. Confira a internet e tente de novo.',
              }))
              await aoConcluir()
              setResultado(feito)
              if (!feito.erro && !feito.erros) aoFechar()
            })
          }}
        >
          <DialogHeader>
            <DialogTitle>{textos.titulo}</DialogTitle>
            <DialogDescription>{textos.descricao}</DialogDescription>
          </DialogHeader>
          {para === 'conferir' ? (
            <CampoSelecao
              rotulo="No lugar de"
              vazio="Escolha"
              opcoes={faltam.map((a) => ({ valor: a.id, texto: a.quem }))}
              value={noLugarDe}
              erro={resultado.erros?.no_lugar_de}
              onChange={(evento) => setNoLugarDe(evento.target.value)}
            />
          ) : null}
          <CampoSelecao
            rotulo={textos.campo}
            vazio="Escolha"
            opcoes={opcoes.map((p) => ({ valor: p.id, texto: p.nome }))}
            value={indicado}
            erro={resultado.erros?.indicado}
            onChange={(evento) => setIndicado(evento.target.value)}
          />
          <Campo
            rotulo="Motivo"
            ajuda={`Pelo menos ${MINIMO_MOTIVO} letras. Exemplo: ${textos.exemplo}.`}
            autoComplete="off"
            maxLength={500}
            value={motivo}
            erro={resultado.erros?.motivo}
            onChange={(evento) => setMotivo(evento.target.value)}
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
              {pendente ? 'Salvando…' : textos.enviar}
            </Botao>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
