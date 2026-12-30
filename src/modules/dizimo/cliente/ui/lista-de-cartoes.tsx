'use client'

import { useCallback, useState, useTransition, type ReactNode } from 'react'

import { Aviso } from '@/componentes/aviso'
import { Botao } from '@/componentes/botao'
import { Cartao } from '@/componentes/cartao'
import { Faixa } from '@/componentes/faixa'
import { Capsula, Pilula } from '@/componentes/pilula'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/componentes/ui/dialog'

import {
  passoADesfazer,
  PRAZO_DE_ASSINAR,
  SITUACOES_CARTAO,
  VOLTA_PARA,
  type CartaoDoMes,
  type PassoDoCartao,
  type ResultadoCartao,
} from '../../dominio/cartao'
import { diaEMes } from '../../dominio/data'
import { LinkDaLinha } from './link-da-linha'

export interface ListaDeCartoesProps {
  ano: number
  pessoas: CartaoDoMes[]
  /** Quantos fazem aniversário no mês, antes dos filtros. */
  total: number
  filtrando: boolean
  mostraContribuicao: boolean
  /** Assina e desfaz: só a Pastoral. */
  prepara: boolean
  /** Está no prazo de assinar os cartões deste mês. */
  noPrazo: boolean
  aoAssinar: (ano: number, dizimistas: string[]) => Promise<ResultadoCartao>
  aoDesfazer: (ano: number, dizimista: string, passo: PassoDoCartao) => Promise<ResultadoCartao>
  /** O que mostrar sem ninguém. Vem de fora, e a confirmação continua à vista. */
  vazio: ReactNode
}

type Pedido = { ids: string[] } | { pessoa: CartaoDoMes; passo: PassoDoCartao }

const NOME_DO_PASSO: Record<PassoDoCartao, string> = {
  assinado: 'assinatura',
  entregue: 'entrega',
}
const contribuicao = (p: CartaoDoMes) => (p.contribuiu ? 'Contribuiu' : 'Ainda não contribuiu')
const marcar = (n: number) =>
  n === 1 ? 'Marcar 1 cartão como assinado' : `Marcar ${n} cartões como assinados`

export function ListaDeCartoes({
  ano,
  pessoas,
  total,
  filtrando,
  mostraContribuicao,
  prepara,
  noPrazo,
  aoAssinar,
  aoDesfazer,
  vazio,
}: ListaDeCartoesProps) {
  const [selecao, setSelecao] = useState<ReadonlySet<string>>(new Set())
  const [pedido, setPedido] = useState<Pedido | null>(null)
  const [resultado, setResultado] = useState<ResultadoCartao>({})
  const [pendente, iniciar] = useTransition()

  const fecharFaixa = useCallback(() => setResultado({}), [])

  const faltam = pessoas.filter((p) => p.situacao === 'a_preparar').map((p) => p.id)
  // Só vale quem ainda falta: outra pessoa pode ter marcado neste meio tempo.
  const escolhidos = new Set(faltam.filter((id) => selecao.has(id)))
  const marca = prepara && noPrazo

  function alternar(id: string) {
    const nova = new Set(escolhidos)
    if (!nova.delete(id)) nova.add(id)
    setSelecao(nova)
  }
  function abrir(novo: Pedido) {
    setResultado({})
    setPedido(novo)
  }
  function confirmar(pedido: Pedido) {
    iniciar(async () => {
      const resposta = await (
        'ids' in pedido
          ? aoAssinar(ano, pedido.ids)
          : aoDesfazer(ano, pedido.pessoa.id, pedido.passo)
      ).catch(() => ({ erro: 'Sem resposta do servidor. Confira a internet e tente de novo.' }))
      setResultado(resposta)
      if (resposta.erro) return
      setPedido(null)
      setSelecao(new Set())
    })
  }

  return (
    <div className="flex flex-col gap-4">
      {marca && faltam.length > 0 ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Botao onClick={() => abrir({ ids: escolhidos.size > 0 ? [...escolhidos] : faltam })}>
            {escolhidos.size > 0
              ? marcar(escolhidos.size)
              : `Marcar todos como assinados (${faltam.length})`}
          </Botao>
          <p className="text-apoio text-tinta-fraca">
            Para marcar só alguns, escolha as pessoas na lista.
          </p>
        </div>
      ) : null}
      {prepara && !noPrazo && faltam.length > 0 ? (
        <p className="text-apoio text-tinta-fraca">
          Dá para marcar como assinado {PRAZO_DE_ASSINAR}.
        </p>
      ) : null}
      {pessoas.length === 0 ? (
        vazio
      ) : (
        <Cartao className="overflow-x-auto p-0">
          <table className="w-full text-left">
            <thead className="bg-rebaixo text-micro text-tinta-fraca">
              <tr>
                <th scope="col" className="w-px px-4 py-3 font-medium">
                  Código
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Nome
                </th>
                <th scope="col" className="px-4 py-3 font-medium max-md:hidden">
                  Dia
                </th>
                {mostraContribuicao ? (
                  <th scope="col" className="px-4 py-3 font-medium max-md:hidden">
                    Últimos três meses
                  </th>
                ) : null}
                <th scope="col" className="px-4 py-3 font-medium">
                  Cartão
                </th>
              </tr>
            </thead>
            <tbody>
              {pessoas.map((pessoa) => {
                const dia = diaEMes(pessoa.aniversario.dia, pessoa.aniversario.mes)
                const passo = passoADesfazer(pessoa.situacao)
                return (
                  <tr key={pessoa.id} className="border-t border-linha align-top hover:bg-papel">
                    <td className="px-4 py-3">
                      {marca && pessoa.situacao === 'a_preparar' ? (
                        <label className="-my-2 flex min-h-11 cursor-pointer items-center gap-3">
                          <input
                            type="checkbox"
                            aria-label={`Selecionar ${pessoa.nome}`}
                            checked={escolhidos.has(pessoa.id)}
                            onChange={() => alternar(pessoa.id)}
                            className="size-5 shrink-0 accent-azul"
                          />
                          <Capsula>{String(pessoa.codigo)}</Capsula>
                        </label>
                      ) : (
                        <Capsula>{String(pessoa.codigo)}</Capsula>
                      )}
                    </td>
                    <th scope="row" className="px-4 pb-2 font-normal">
                      <LinkDaLinha href={`/dizimo/dizimistas/${pessoa.id}`}>
                        {pessoa.nome}
                      </LinkDaLinha>
                      <span className="block text-micro text-tinta-fraca md:hidden">
                        {dia}
                        {/* No celular o título da coluna some: o prazo vai junto. */}
                        {mostraContribuicao ? (
                          <span className="block">{contribuicao(pessoa)} em 3 meses</span>
                        ) : null}
                      </span>
                    </th>
                    <td className="px-4 py-3 text-corpo tabular-nums max-md:hidden">{dia}</td>
                    {mostraContribuicao ? (
                      <td className="px-4 py-3 text-corpo max-md:hidden">{contribuicao(pessoa)}</td>
                    ) : null}
                    <td className="px-4 py-3 whitespace-nowrap">
                      <Pilula>{SITUACOES_CARTAO[pessoa.situacao]}</Pilula>
                      {prepara && passo ? (
                        <Botao
                          variante="discreto"
                          className="-ml-2 flex px-2"
                          aria-label={`Desfazer ${NOME_DO_PASSO[passo]} de ${pessoa.nome}`}
                          onClick={() => abrir({ pessoa, passo })}
                        >
                          Desfazer
                        </Botao>
                      ) : null}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <p className="border-t border-linha-forte px-4 py-3 text-micro text-tinta-fraca">
            {filtrando ? `${pessoas.length} de ${total}` : total}{' '}
            {total === 1 ? 'aniversariante' : 'aniversariantes'}
          </p>
        </Cartao>
      )}

      <Dialog open={pedido !== null} onOpenChange={(aberto) => !aberto && setPedido(null)}>
        {pedido ? (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{titulo(pedido)}</DialogTitle>
              <DialogDescription>
                {'ids' in pedido
                  ? 'Confira se o padre já assinou. Fica registrado com seu nome, e dá para desfazer.'
                  : `O cartão de ${pedido.pessoa.nome} volta para "${VOLTA_PARA[pedido.passo]}". O histórico guarda os dois passos.`}
                {'passo' in pedido && pedido.passo === 'assinado' && !noPrazo
                  ? ' O prazo de assinar já passou: não vai dar para marcar de novo.'
                  : null}
              </DialogDescription>
            </DialogHeader>
            {resultado.erro ? (
              <Aviso tom="erro" role="alert">
                {resultado.erro}
              </Aviso>
            ) : null}
            <DialogFooter>
              <Botao variante="discreto" onClick={() => setPedido(null)}>
                Cancelar
              </Botao>
              <Botao disabled={pendente} onClick={() => confirmar(pedido)}>
                {pendente ? 'Salvando…' : 'ids' in pedido ? 'Marcar como assinado' : 'Desfazer'}
              </Botao>
            </DialogFooter>
          </DialogContent>
        ) : null}
      </Dialog>
      <Faixa mensagem={resultado.feito ?? null} aoFechar={fecharFaixa} />
    </div>
  )
}

const titulo = (pedido: Pedido) =>
  'ids' in pedido ? `${marcar(pedido.ids.length)}?` : `Desfazer a ${NOME_DO_PASSO[pedido.passo]}?`
