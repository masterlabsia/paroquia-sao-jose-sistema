'use client'

import type { KeyboardEvent } from 'react'

import { Campo, CampoSelecao } from '@/componentes/campo'

import { nomeDaCompetencia, somarMeses } from '../../dominio/competencia'
import { FORMAS, ROTULO_FORMA, SIGLA_FORMA, type Forma } from '../../dominio/lote'
import type { ResultadoMesa } from '../../dominio/mesa'

export interface DadosContribuicao {
  valor: string
  forma: string
  competencia: string
}

/** A sigla vem antes: na lista nativa, digitar "CD" escolhe Cartão de débito (M10). */
const opcao = (forma: Forma) => ({
  valor: forma,
  texto: forma === 'pix' ? 'PIX' : `${SIGLA_FORMA[forma]} · ${ROTULO_FORMA[forma]}`,
})

/** No `select` o Enter não envia o formulário sozinho, e a mesa depende dele. */
export function enviarComEnter(evento: KeyboardEvent<HTMLSelectElement>) {
  if (evento.key !== 'Enter') return
  evento.preventDefault()
  evento.currentTarget.form?.requestSubmit()
}

export interface CamposContribuicaoProps {
  dados: DadosContribuicao
  aoMudar: (dados: DadosContribuicao) => void
  erros: ResultadoMesa['erros']
  /** O mês do lote: a lista vai de um ano antes a um ano depois. */
  mesBase: string
  soPix: boolean
  rotuloValor?: string
}

export function CamposContribuicao({
  dados,
  aoMudar,
  erros,
  mesBase,
  soPix,
  rotuloValor = 'Valor',
}: CamposContribuicaoProps) {
  const mudar = (campo: keyof DadosContribuicao) => (evento: { target: { value: string } }) =>
    aoMudar({ ...dados, [campo]: evento.target.value })
  const meses = Array.from({ length: 25 }, (_, i) => somarMeses(mesBase, i - 12))
  if (!meses.includes(dados.competencia)) meses.unshift(dados.competencia)

  return (
    <>
      <Campo
        rotulo={rotuloValor}
        name="valor"
        inputMode="decimal"
        autoComplete="off"
        maxLength={15}
        value={dados.valor}
        erro={erros?.valor}
        onChange={mudar('valor')}
      />
      <CampoSelecao
        rotulo="Forma"
        name="forma"
        opcoes={(soPix ? (['pix'] as const) : FORMAS).map(opcao)}
        vazio={soPix ? null : 'Escolha'}
        value={dados.forma}
        erro={erros?.forma}
        onChange={mudar('forma')}
        onKeyDown={enviarComEnter}
      />
      <CampoSelecao
        rotulo="Mês do dízimo"
        name="competencia"
        opcoes={meses.map((mes) => ({ valor: mes, texto: nomeDaCompetencia(mes) }))}
        vazio={null}
        value={dados.competencia}
        erro={erros?.competencia}
        onChange={mudar('competencia')}
        onKeyDown={enviarComEnter}
      />
    </>
  )
}
