'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { Aviso } from '@/componentes/aviso'
import { Botao } from '@/componentes/botao'
import { Campo, CampoSelecao } from '@/componentes/campo'
import { Cartao } from '@/componentes/cartao'
import { LinkBotao } from '@/componentes/link-botao'
import { reais } from '@/lib/dinheiro'

import { horaCurta, situacaoDoLote, type OrigemLote, type ResultadoMesa } from '../../dominio/mesa'
import { missasDoDia } from '../../dominio/missa'

export interface AbrirLoteProps {
  hoje: string
  /** M04: a missa do momento, ou o que veio no endereço (DIZ-001-R12 e DIZ-002-R08). */
  origem: OrigemLote
  data: string
  horario: string | null
  /** Falso: é a Secretaria, que só abre lote dela. */
  pastoral: boolean
  aoAbrir: (pedido: {
    origem: string
    data: string
    horario: string
    recebidoPor: string
    confirmado: boolean
  }) => Promise<ResultadoMesa>
}

const ORIGENS = [
  { valor: 'missa', texto: 'Missa' },
  { valor: 'secretaria', texto: 'Recebido na Secretaria' },
  { valor: 'pix_direto', texto: 'PIX direto (comprovante enviado)' },
]
const OUTRO = 'outro'

export function AbrirLote({
  hoje,
  origem: origemInicial,
  data: dataInicial,
  horario: horarioInicial,
  pastoral,
  aoAbrir,
}: AbrirLoteProps) {
  const roteador = useRouter()
  const [pendente, iniciar] = useTransition()
  const [resultado, setResultado] = useState<ResultadoMesa>({})
  const [origem, setOrigem] = useState<string>(pastoral ? origemInicial : 'secretaria')
  const [data, setData] = useState(dataInicial)
  const [horario, setHorario] = useState(horarioInicial ?? OUTRO)

  const missas = missasDoDia(data)
  const existentes = resultado.existentes ?? []
  const usaOutro = !missas.includes(horario)

  function trocarData(nova: string) {
    setData(nova)
    // O aviso é daquele dia: em outro, confere de novo.
    setResultado({})
    const doDia = missasDoDia(nova)
    if (!doDia.includes(horario)) setHorario(doDia[0] ?? OUTRO)
  }

  return (
    <Cartao className="max-w-[560px]">
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(evento) => {
          evento.preventDefault()
          // O que está nos campos, e não o estado: quem mexe na data antes de a
          // tela terminar de carregar veria um dia e abriria o lote em outro.
          const campos = new FormData(evento.currentTarget)
          const ler = (campo: string) => String(campos.get(campo) ?? '')
          const escolhido = ler('horario')
          iniciar(async () => {
            const feito = await aoAbrir({
              origem: pastoral ? ler('origem') : 'secretaria',
              data: ler('data'),
              horario: escolhido === OUTRO ? ler('outro_horario') : escolhido,
              recebidoPor: ler('recebido_por'),
              // Pela data do aviso: o campo pode ter mudado sem a tela saber.
              confirmado: existentes.some((lote) => lote.data === ler('data')),
            }).catch((): ResultadoMesa => ({
              erro: 'Sem resposta do servidor. Confira a internet e tente de novo.',
            }))
            setResultado(feito)
            if (feito.id) roteador.push(`/dizimo/lotes/${feito.id}`)
          })
        }}
      >
        {resultado.erro ? (
          <Aviso tom="erro" role="alert">
            {resultado.erro}
          </Aviso>
        ) : null}
        {pastoral ? (
          <CampoSelecao
            rotulo="De onde vem"
            name="origem"
            opcoes={ORIGENS}
            vazio={null}
            value={origem}
            onChange={(evento) => {
              setOrigem(evento.target.value)
              setResultado({})
            }}
          />
        ) : null}
        <Campo
          rotulo={origem === 'missa' ? 'Data da missa' : 'Data'}
          name="data"
          type="date"
          max={hoje}
          value={data}
          erro={resultado.erros?.data}
          onChange={(evento) => trocarData(evento.target.value)}
          className="max-w-48"
        />
        {origem === 'missa' ? (
          <>
            <CampoSelecao
              rotulo="Horário"
              name="horario"
              opcoes={[
                ...missas.map((missa) => ({ valor: missa, texto: horaCurta(missa) })),
                { valor: OUTRO, texto: 'Outro horário' },
              ]}
              vazio={null}
              value={usaOutro ? OUTRO : horario}
              erro={usaOutro ? undefined : resultado.erros?.horario}
              onChange={(evento) => setHorario(evento.target.value)}
            />
            {usaOutro ? (
              <Campo
                rotulo="Qual horário"
                name="outro_horario"
                type="time"
                erro={resultado.erros?.horario}
                className="max-w-48"
              />
            ) : null}
          </>
        ) : null}
        {origem === 'secretaria' && pastoral ? (
          <Campo
            rotulo="Quem recebeu na Secretaria"
            opcional
            ajuda="O nome que está no papel."
            maxLength={150}
            autoComplete="off"
            name="recebido_por"
          />
        ) : null}
        {existentes.length > 0 ? (
          <Aviso tom="atencao" role="alert" className="flex flex-col gap-3">
            <p>
              {existentes.length === 1
                ? 'Já existe um lote da Secretaria neste dia.'
                : `Já existem ${existentes.length} lotes da Secretaria neste dia.`}
            </p>
            <ul className="flex flex-col gap-3">
              {existentes.map((lote) => (
                <li key={lote.id} className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-tinta">
                    {situacaoDoLote(lote)}, {reais(lote.total)}
                  </span>
                  <LinkBotao variante="secundario" href={`/dizimo/lotes/${lote.id}`}>
                    Entrar no lote
                  </LinkBotao>
                </li>
              ))}
            </ul>
          </Aviso>
        ) : null}
        <div className="flex flex-wrap gap-3">
          {/* Outro lote no mesmo dia é a exceção: sem o destaque da ação principal. */}
          <Botao
            type="submit"
            variante={existentes.length > 0 ? 'secundario' : 'primario'}
            disabled={pendente}
          >
            {pendente ? 'Abrindo…' : existentes.length > 0 ? 'Abrir outro lote' : 'Abrir lote'}
          </Botao>
          <LinkBotao href="/dizimo/lotes" variante="secundario">
            Cancelar
          </LinkBotao>
        </div>
      </form>
    </Cartao>
  )
}
