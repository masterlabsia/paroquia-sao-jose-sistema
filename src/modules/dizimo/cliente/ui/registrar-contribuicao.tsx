'use client'

import { useEffect, useRef, useState, useTransition } from 'react'

import { Aviso } from '@/componentes/aviso'
import { Botao } from '@/componentes/botao'
import { Campo, CampoSelecao } from '@/componentes/campo'
import { Cartao } from '@/componentes/cartao'
import { LinkBotao } from '@/componentes/link-botao'
import { Capsula, Pilula } from '@/componentes/pilula'
import { lerValor, reais } from '@/lib/dinheiro'
import { dataHora } from '@/lib/hoje'

import type { ItemDizimista } from '../../dominio/cadastro'
import { competenciaDe } from '../../dominio/competencia'
import { emCentavos } from '../../dominio/lote'
import {
  MAXIMO_MESES,
  type Lote,
  type PedidoRegistro,
  type ResultadoMesa,
} from '../../dominio/mesa'
import { COOKIE_RECIBO, lerEscolhaRecibo, type EscolhaRecibo } from '../../dominio/recibo'
import { AvisoNaMesa } from './aviso-na-mesa'
import { BuscaDizimista, type BuscarDizimistas } from './busca-dizimista'
import { CamposContribuicao, enviarComEnter } from './campos-contribuicao'
import type { EntregarCartao } from './cartao-na-mesa'
import { contextoDoItem } from './contexto-item'
import { guardarPreferencia } from './preferencia'
import type { CompletarNaMesa } from './sugestao-na-mesa'

export interface RegistrarContribuicaoProps {
  lote: Lote
  hoje: string
  /** M20: quem acabou de ser inscrito a partir deste lote. */
  escolhido: ItemDizimista | null
  aoBuscar: BuscarDizimistas
  aoRegistrar: (pedido: PedidoRegistro) => Promise<ResultadoMesa>
  aoConcluir: () => void
  aoEntregarCartao: EntregarCartao
  aoCompletar: CompletarNaMesa
  /** M06: começa como na última vez, neste computador. */
  escolhaRecibo: EscolhaRecibo
  aoPedirRecibo: (envio: string, cupom: boolean) => void
}

const QUANTOS = Array.from({ length: MAXIMO_MESES }, (_, i) => ({
  valor: String(i + 1),
  texto: i === 0 ? 'Só este' : `${i + 1} meses seguidos`,
}))

const RECIBOS: { valor: EscolhaRecibo; texto: string }[] = [
  { valor: 'nao', texto: 'Não imprimir' },
  { valor: 'sim', texto: 'Imprimir' },
  { valor: 'cupom', texto: 'Imprimir com cupom' },
]

export function RegistrarContribuicao({
  lote,
  hoje,
  escolhido,
  aoBuscar,
  aoRegistrar,
  aoConcluir,
  aoEntregarCartao,
  aoCompletar,
  escolhaRecibo,
  aoPedirRecibo,
}: RegistrarContribuicaoProps) {
  const soPix = lote.origem === 'pix_direto'
  const mesBase = competenciaDe(lote.data)
  const emBranco = { valor: '', forma: soPix ? 'pix' : '', competencia: mesBase }

  const [pessoa, setPessoa] = useState(escolhido)
  const [dados, setDados] = useState(emBranco)
  const [meses, setMeses] = useState('1')
  const [recibo, setRecibo] = useState(escolhaRecibo)
  // Fica de um registro para o outro: um maço de papéis costuma ser do mesmo dia.
  const [data, setData] = useState(lote.data)
  const [resultado, setResultado] = useState<ResultadoMesa>({})
  const [ultimo, setUltimo] = useState<string>()
  const [pendente, iniciar] = useTransition()
  const formulario = useRef<HTMLFormElement>(null)
  const busca = useRef<HTMLInputElement>(null)
  // N04: o mesmo número acompanha as novas tentativas. É o que deixa apertar de
  // novo, depois de a internet cair, sem gravar em dobro.
  const envio = useRef<string>(undefined)
  // Dois Enter seguidos chegam antes de `pendente` desligar o botão.
  const enviando = useRef(false)

  // O cursor acompanha a etapa: escolher a pessoa, depois o valor. Num efeito,
  // porque só aqui o campo certo já existe na tela, por mais lento que seja o
  // computador. Quem digita sem olhar perderia o que escreveu.
  const escolhida = pessoa?.id
  const focarValor = () => formulario.current?.querySelector<HTMLElement>('[name=valor]')?.focus()
  useEffect(() => {
    if (escolhida) focarValor()
    else busca.current?.focus()
  }, [escolhida])

  function escolher(nova: ItemDizimista | null) {
    setPessoa(nova)
    setResultado({})
    setUltimo(undefined)
  }

  function salvar(confirmado: boolean) {
    if (!pessoa || enviando.current) return
    enviando.current = true
    envio.current ??= crypto.randomUUID()
    const pedido: PedidoRegistro = {
      lote: lote.id,
      dizimista: pessoa.id,
      ...dados,
      meses: Number(meses),
      data,
      envio: envio.current,
      confirmado,
    }
    iniciar(async () => {
      const feito = await aoRegistrar(pedido).catch((): ResultadoMesa => ({
        erro: 'Sem resposta do servidor. Aperte Registrar de novo: não grava em dobro.',
      }))
      enviando.current = false
      setResultado(feito)
      // O número já pertence a um registro gravado: insistir nele nunca passaria.
      if (feito.envioUsado) envio.current = undefined
      if (feito.erro || feito.erros || feito.repetida) {
        aoConcluir()
        return
      }
      envio.current = undefined
      if (recibo !== 'nao') aoPedirRecibo(pedido.envio, recibo === 'cupom')
      const total = (emCentavos(lerValor(dados.valor) ?? 0) * Number(meses)) / 100
      setUltimo(`Registrado: ${pessoa.nome}, código ${pessoa.codigo}, ${reais(total)}.`)
      setPessoa(null)
      setDados(emBranco)
      setMeses('1')
      aoConcluir()
    })
  }

  const valor = lerValor(dados.valor)
  const { repetida, erro, erros } = resultado

  return (
    <Cartao>
      <h2 className="text-subtitulo text-tinta">Registrar contribuição</h2>
      {ultimo ? (
        <Aviso tom="certo" role="status" className="mt-4">
          {ultimo}
        </Aviso>
      ) : null}

      {pessoa === null ? (
        <div className="mt-5 flex flex-col gap-4">
          <BuscaDizimista
            ref={busca}
            aoBuscar={aoBuscar}
            aoEscolher={escolher}
            erro={erros?.dizimista}
          />
          <LinkBotao
            href={`/dizimo/dizimistas/novo?lote=${lote.id}`}
            variante="secundario"
            className="self-start"
          >
            Inscrever nova pessoa
          </LinkBotao>
        </div>
      ) : (
        <form
          ref={formulario}
          noValidate
          className="mt-5 flex flex-col gap-5"
          onSubmit={(evento) => {
            evento.preventDefault()
            salvar(false)
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-campo bg-rebaixo px-4 py-3">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 text-corpo font-medium text-tinta">
                <Capsula className="bg-superficie">{String(pessoa.codigo)}</Capsula>
                {pessoa.nome}
                {pessoa.ativo ? null : <Pilula>Inativo</Pilula>}
              </p>
              <p className="mt-1 text-micro text-tinta-fraca empty:hidden">
                {contextoDoItem(pessoa)}
              </p>
            </div>
            <Botao variante="discreto" disabled={pendente} onClick={() => escolher(null)}>
              Trocar pessoa
            </Botao>
          </div>
          <AvisoNaMesa
            key={pessoa.id}
            dizimista={pessoa.id}
            aoEntregarCartao={aoEntregarCartao}
            aoCompletar={aoCompletar}
            aoTerminar={focarValor}
          />

          <div className="grid gap-5 sm:grid-cols-2">
            <CamposContribuicao
              dados={dados}
              aoMudar={setDados}
              erros={erros}
              mesBase={mesBase}
              soPix={soPix}
              rotuloValor={meses === '1' ? 'Valor' : 'Valor de cada mês'}
            />
            <CampoSelecao
              rotulo="Quantos meses"
              opcoes={QUANTOS}
              vazio={null}
              value={meses}
              erro={erros?.meses}
              ajuda={
                meses !== '1' && valor
                  ? `Total de ${reais((emCentavos(valor) * Number(meses)) / 100)}.`
                  : undefined
              }
              onChange={(evento) => setMeses(evento.target.value)}
              onKeyDown={enviarComEnter}
            />
            <CampoSelecao
              rotulo="Recibo"
              ajuda={recibo === 'cupom' ? 'O cupom vai para a procissão, sem o valor.' : undefined}
              opcoes={RECIBOS}
              vazio={null}
              value={recibo}
              onChange={(evento) => {
                const escolha = lerEscolhaRecibo(evento.target.value)
                setRecibo(escolha)
                guardarPreferencia(COOKIE_RECIBO, escolha)
              }}
              onKeyDown={enviarComEnter}
            />
            {lote.origem === 'missa' ? null : (
              <Campo
                rotulo="Data em que a pessoa contribuiu"
                type="date"
                max={hoje}
                value={data}
                erro={erros?.data}
                onChange={(evento) => setData(evento.target.value)}
              />
            )}
          </div>

          {erro ? (
            <Aviso tom="erro" role="alert">
              {erro}
            </Aviso>
          ) : null}

          {repetida ? (
            <Aviso tom="atencao" role="alert">
              <p>
                <strong>Confira se não é repetida.</strong> {repetida.quem} já registrou uma
                contribuição igual desta pessoa em {dataHora(repetida.em)}.
              </p>
              <div className="mt-3 flex flex-wrap gap-3">
                <Botao
                  variante="secundario"
                  onClick={() => {
                    setDados(emBranco)
                    setMeses('1')
                    escolher(null)
                  }}
                >
                  Não registrar
                </Botao>
                <Botao variante="secundario" disabled={pendente} onClick={() => salvar(true)}>
                  Registrar mesmo assim
                </Botao>
              </div>
            </Aviso>
          ) : (
            <Botao type="submit" disabled={pendente} className="self-start">
              {pendente ? 'Registrando…' : 'Registrar'}
            </Botao>
          )}
        </form>
      )}
    </Cartao>
  )
}
