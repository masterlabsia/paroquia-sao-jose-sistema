'use client'

import { useRef, useState, useTransition } from 'react'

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
import { numeroBr, reais } from '@/lib/dinheiro'

import { nomeDaCompetencia } from '../../dominio/competencia'
import { ROTULO_FORMA } from '../../dominio/lote'
import {
  MINIMO_MOTIVO,
  type PedidoCorrecao,
  type Registro,
  type ResultadoMesa,
} from '../../dominio/mesa'
import { BuscaDizimista, type BuscarDizimistas } from './busca-dizimista'
import { CamposContribuicao } from './campos-contribuicao'

export type Correcao = 'corrigir' | 'estornar'

export interface CorrigirRegistroProps {
  registro: Registro
  modo: Correcao
  mesBase: string
  soPix: boolean
  /** Lote fechado: vira pedido, e outra pessoa aprova (DIZ-004-R10). */
  pede: boolean
  aoFechar: () => void
  aoEstornar: (id: string, motivo: string) => Promise<ResultadoMesa>
  aoCorrigir: (pedido: PedidoCorrecao) => Promise<ResultadoMesa>
  aoBuscar: BuscarDizimistas
  aoConcluir: () => void
}

/**
 * Nada se apaga. Estornar desfaz; corrigir estorna e registra o certo no lugar,
 * numa operação só.
 */
export function CorrigirRegistro({
  registro: r,
  modo,
  mesBase,
  soPix,
  pede,
  aoFechar,
  aoEstornar,
  aoCorrigir,
  aoBuscar,
  aoConcluir,
}: CorrigirRegistroProps) {
  const corrigindo = modo === 'corrigir'
  const [pessoa, setPessoa] = useState<Registro['dizimista'] | null>(r.dizimista)
  const [dados, setDados] = useState({
    valor: numeroBr(r.valor),
    forma: r.forma as string,
    competencia: r.competencia,
  })
  const [motivo, setMotivo] = useState('')
  const [resultado, setResultado] = useState<ResultadoMesa>({})
  const [pendente, iniciar] = useTransition()
  const envio = useRef<string>(undefined)

  function salvar() {
    envio.current ??= crypto.randomUUID()
    const pedido = {
      contribuicao: r.id,
      motivo,
      dizimista: pessoa?.id ?? '',
      ...dados,
      envio: envio.current,
    }
    iniciar(async () => {
      const feito = await (corrigindo ? aoCorrigir(pedido) : aoEstornar(r.id, motivo)).catch(
        (): ResultadoMesa => ({
          erro: 'Sem resposta do servidor. Feche e confira na lista antes de tentar de novo.',
        }),
      )
      setResultado(feito)
      aoConcluir()
      if (!feito.erro && !feito.erros) aoFechar()
    })
  }

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && aoFechar()}>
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
            salvar()
          }}
        >
          <DialogHeader>
            <DialogTitle>
              {pede
                ? corrigindo
                  ? 'Pedir correção'
                  : 'Pedir estorno'
                : corrigindo
                  ? 'Corrigir contribuição'
                  : 'Estornar contribuição'}
            </DialogTitle>
            <DialogDescription>
              {r.dizimista.codigo} · {r.dizimista.nome}, {reais(r.valor)}, {ROTULO_FORMA[r.forma]},{' '}
              {nomeDaCompetencia(r.competencia)}.{' '}
              {pede
                ? 'O lote já fechou: nada muda até outra pessoa aprovar.'
                : corrigindo
                  ? 'O registro atual é estornado, e o certo entra no lugar.'
                  : 'O registro continua na lista, marcado como estornado, e sai da soma. Não dá para desfazer.'}
            </DialogDescription>
          </DialogHeader>

          {corrigindo ? (
            <>
              {pessoa ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-campo bg-rebaixo px-4 py-2">
                  <p className="text-corpo text-tinta">
                    {pessoa.codigo} · {pessoa.nome}
                  </p>
                  <Botao variante="discreto" onClick={() => setPessoa(null)}>
                    Era outra pessoa
                  </Botao>
                </div>
              ) : (
                <BuscaDizimista
                  aoBuscar={aoBuscar}
                  aoEscolher={setPessoa}
                  erro={resultado.erros?.dizimista}
                />
              )}
              <div className="grid gap-5 sm:grid-cols-2">
                <CamposContribuicao
                  dados={dados}
                  aoMudar={setDados}
                  erros={resultado.erros}
                  mesBase={mesBase}
                  soPix={soPix}
                />
              </div>
            </>
          ) : null}

          <Campo
            rotulo="Motivo"
            ajuda={`Pelo menos ${MINIMO_MOTIVO} letras. Exemplo: valor digitado errado.`}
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
            <Botao
              type="submit"
              variante={corrigindo || pede ? 'primario' : 'perigo'}
              disabled={pendente}
            >
              {pendente
                ? 'Salvando…'
                : pede
                  ? 'Enviar pedido'
                  : corrigindo
                    ? 'Salvar correção'
                    : 'Estornar contribuição'}
            </Botao>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
