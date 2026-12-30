'use client'

import { Fragment, useState, useTransition } from 'react'

import { Aviso } from '@/componentes/aviso'
import { Botao } from '@/componentes/botao'
import { Campo } from '@/componentes/campo'
import { Cartao } from '@/componentes/cartao'
import { reais } from '@/lib/dinheiro'
import { dataHora } from '@/lib/hoje'

import { nomeDaCompetencia } from '../../dominio/competencia'
import {
  correcoesEsperando,
  type CorrecaoEmEspera,
  type DecisaoCorrecao,
} from '../../dominio/correcao'
import { ROTULO_FORMA } from '../../dominio/lote'
import { MINIMO_MOTIVO, type Registro, type ResultadoMesa } from '../../dominio/mesa'

export interface CorrecoesEmEsperaProps {
  correcoes: readonly CorrecaoEmEspera[]
  registros: readonly Registro[]
  decide: boolean
  aoDecidir: (decisao: DecisaoCorrecao) => Promise<ResultadoMesa>
  aoConcluir: () => Promise<void>
}

const descrever = (r: Pick<Registro, 'dizimista' | 'valor' | 'forma' | 'competencia'>) =>
  `${r.dizimista.codigo} · ${r.dizimista.nome}, ${reais(r.valor)}, ${ROTULO_FORMA[r.forma]}, ${nomeDaCompetencia(r.competencia)}`

/** Até alguém aprovar, os totais são os antigos: por isso o aviso fica no alto. */
export function CorrecoesEmEspera({
  correcoes,
  registros,
  decide,
  aoDecidir,
  aoConcluir,
}: CorrecoesEmEsperaProps) {
  // Mora aqui, e não no pedido: se outra pessoa decidiu antes, ele some da lista.
  const [erro, setErro] = useState<string>()
  const aviso = erro ? (
    <Aviso tom="erro" role="alert">
      {erro}
    </Aviso>
  ) : null
  if (correcoes.length === 0) return aviso

  return (
    <Cartao aria-label="Correções esperando aprovação" className="flex flex-col gap-4">
      <div>
        <h2 className="text-subtitulo text-tinta">{correcoesEsperando(correcoes.length)}</h2>
        <p className="mt-1 text-apoio text-tinta-fraca">
          Os totais só mudam quando outra pessoa aprovar.
        </p>
      </div>
      {aviso}
      <ul className="flex flex-col">
        {correcoes.map((c) => {
          const atual = registros.find((r) => r.id === c.contribuicao)
          return (
            <li key={c.id} className="flex flex-col gap-3 border-t border-linha py-4 last:pb-0">
              <div className="text-corpo text-tinta">
                <p className="font-medium">
                  {c.quem} pede {c.novo ? 'a correção' : 'o estorno'}, em {dataHora(c.em)}
                </p>
                {atual ? <p>Registrado: {descrever(atual)}.</p> : null}
                {c.novo ? <p>Passa a ser: {descrever(c.novo)}.</p> : null}
                <p>Motivo: {c.motivo}</p>
              </div>
              {decide && !c.eu ? (
                <Decisao
                  id={c.id}
                  estorna={c.novo === null}
                  aoFalhar={setErro}
                  aoDecidir={aoDecidir}
                  aoConcluir={aoConcluir}
                />
              ) : null}
              {c.eu ? (
                <p className="text-apoio text-tinta-fraca">
                  Você pediu. Quem aprova é outra pessoa da Pastoral, o Pároco ou a Administração.
                </p>
              ) : null}
            </li>
          )
        })}
      </ul>
    </Cartao>
  )
}

function Decisao({
  id,
  estorna,
  aoFalhar,
  aoDecidir,
  aoConcluir,
}: { id: string; estorna: boolean; aoFalhar: (erro: string | undefined) => void } & Pick<
  CorrecoesEmEsperaProps,
  'aoDecidir' | 'aoConcluir'
>) {
  const [recusando, setRecusando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [resultado, setResultado] = useState<ResultadoMesa>({})
  const [pendente, iniciar] = useTransition()

  const decidir = (aprova: boolean) =>
    iniciar(async () => {
      const feito = await aoDecidir({ id, aprova, motivo }).catch((): ResultadoMesa => ({
        erro: 'Sem resposta do servidor. Confira a internet e tente de novo.',
      }))
      setResultado(feito)
      aoFalhar(feito.erro)
      await aoConcluir()
    })

  return (
    <form
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(evento) => {
        evento.preventDefault()
        decidir(false)
      }}
    >
      {recusando ? (
        <Campo
          rotulo="Motivo da recusa"
          ajuda={`Pelo menos ${MINIMO_MOTIVO} letras. Exemplo: o valor registrado está certo.`}
          autoComplete="off"
          maxLength={500}
          value={motivo}
          erro={resultado.erros?.motivo}
          onChange={(evento) => setMotivo(evento.target.value)}
        />
      ) : null}
      <div className="flex flex-wrap gap-3">
        {/* Com chave: sem ela, o React faria de "Recusar" o botão que envia, no meio do
            próprio clique, e o pedido iria sem motivo. */}
        {recusando ? (
          <Fragment key="recusa">
            <Botao variante="discreto" onClick={() => setRecusando(false)}>
              Cancelar
            </Botao>
            <Botao type="submit" variante="secundario" disabled={pendente}>
              {pendente ? 'Salvando…' : 'Recusar pedido'}
            </Botao>
          </Fragment>
        ) : (
          <Fragment key="decisao">
            <Botao
              variante={estorna ? 'perigo' : 'secundario'}
              disabled={pendente}
              onClick={() => decidir(true)}
            >
              {pendente ? 'Salvando…' : estorna ? 'Aprovar estorno' : 'Aprovar correção'}
            </Botao>
            <Botao variante="discreto" disabled={pendente} onClick={() => setRecusando(true)}>
              Recusar
            </Botao>
          </Fragment>
        )}
      </div>
    </form>
  )
}
