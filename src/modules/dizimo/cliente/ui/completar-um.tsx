'use client'

import { unstable_rethrow } from 'next/navigation'
import { useRef, useState, useTransition } from 'react'

import { Aviso } from '@/componentes/aviso'
import { Botao } from '@/componentes/botao'
import { CaixaSelecao } from '@/componentes/caixa-selecao'
import { Campo, CampoSelecao } from '@/componentes/campo'
import { Cartao } from '@/componentes/cartao'
import { LinkBotao } from '@/componentes/link-botao'
import { formatarTelefone } from '@/modules/pessoas/dominio/telefone'

import { LIMITES, type Parecido } from '../../dominio/cadastro'
import { MESES } from '../../dominio/competencia'
import type { Falta, ResultadoCompletar } from '../../dominio/completar'
import { Parecidos } from './parecidos'

export interface CompletarUmProps {
  id: string
  faltas: Falta[]
  /** O número a conferir. `null`: não há número. */
  telefone: string | null
  parecidos: Parecido[]
  /** Para onde vão "Pular" e "Ir ao próximo". */
  proximo: string
  aoSalvar: (formulario: FormData) => Promise<ResultadoCompletar>
}

const OPCOES_MES = MESES.map((texto, i) => ({ valor: String(i + 1), texto }))

const NOME_DA_FALTA: Record<Falta, string> = {
  aniversario: 'o aniversário',
  telefone: 'o telefone',
  responsavel: 'o responsável',
  repetido: 'o possível repetido',
}

const LEGENDA = 'mb-3 text-subtitulo text-tinta'

/** DIZ-003-R05: só os campos que faltam, e o próximo da lista ao salvar. */
export function CompletarUm({
  id,
  faltas,
  telefone,
  parecidos,
  proximo,
  aoSalvar,
}: CompletarUmProps) {
  const aviso = useRef<HTMLDivElement>(null)
  const [pendente, iniciar] = useTransition()
  const [resultado, setResultado] = useState<ResultadoCompletar>({})
  const { erro, erros = {}, mantidos = [] } = resultado

  function salvar(dados: FormData) {
    iniciar(async () => {
      const resposta = await aoSalvar(dados).catch((falha: unknown): ResultadoCompletar => {
        // Ir ao próximo chega como exceção do Next, e não como falha.
        unstable_rethrow(falha)
        return { erro: 'Sem resposta do servidor. Confira a internet e salve de novo.' }
      })
      setResultado(resposta)
      requestAnimationFrame(() => {
        const campo = Object.keys(resposta.erros ?? {})[0]
        ;(campo ? document.getElementById(campo) : aviso.current)?.focus()
      })
    })
  }

  const verFicha = (
    <LinkBotao
      variante="secundario"
      href={`/dizimo/dizimistas/${id}`}
      // Outra aba: o que já foi digitado aqui não se perde.
      target="_blank"
      prefetch={false}
    >
      Ver a ficha
      <span className="sr-only"> (abre em outra aba)</span>
    </LinkBotao>
  )

  return (
    <form
      noValidate
      className="flex max-w-[640px] flex-col gap-6"
      // `action={}` limparia os campos ao voltar com erro.
      onSubmit={(evento) => {
        evento.preventDefault()
        salvar(new FormData(evento.currentTarget))
      }}
    >
      {erro ? (
        <Aviso tom="erro" role="alert" ref={aviso} tabIndex={-1}>
          {erro}
        </Aviso>
      ) : null}
      {mantidos.length > 0 ? (
        <Aviso tom="atencao" role="alert" ref={aviso} tabIndex={-1}>
          Outra pessoa da equipe já tinha completado{' '}
          {mantidos.map((falta) => NOME_DA_FALTA[falta]).join(' e ')}. Ficou o que ela gravou. Se
          estiver errado, corrija na ficha.
        </Aviso>
      ) : null}

      {faltas.length === 0 ? (
        <p className="text-corpo text-tinta">Não falta nada neste cadastro.</p>
      ) : (
        <Cartao className="flex flex-col gap-8">
          {faltas.includes('aniversario') ? (
            <fieldset>
              <legend className={LEGENDA}>Aniversário</legend>
              <div className="grid gap-5 sm:grid-cols-[6rem_1fr]">
                <Campo
                  id="nascimento_dia"
                  name="nascimento_dia"
                  rotulo="Dia"
                  erro={erros.nascimento_dia}
                  inputMode="numeric"
                  maxLength={2}
                  autoComplete="off"
                  autoFocus
                />
                <CampoSelecao
                  id="nascimento_mes"
                  name="nascimento_mes"
                  rotulo="Mês"
                  erro={erros.nascimento_mes}
                  opcoes={OPCOES_MES}
                />
              </div>
            </fieldset>
          ) : null}

          {faltas.includes('telefone') ? (
            <fieldset className="flex flex-col gap-3">
              <legend className={LEGENDA}>Telefone</legend>
              {telefone ? (
                <CaixaSelecao
                  name="telefone_certo"
                  rotulo={`O número ${formatarTelefone(telefone)} está certo`}
                  descricao="Veio da lista antiga, e o sistema completou o DDD."
                  className="px-0"
                />
              ) : null}
              <Campo
                id="telefone"
                name="telefone"
                rotulo={telefone ? 'Número novo, se mudou' : 'Telefone principal'}
                erro={erros.telefone}
                ajuda="Exemplo: 21 98888-0000. Sem DDD, o sistema usa 21."
                type="tel"
                inputMode="tel"
                autoComplete="off"
              />
            </fieldset>
          ) : null}

          {faltas.includes('responsavel') ? (
            <fieldset className="flex flex-col gap-5">
              <legend className={LEGENDA}>Responsável pela criança</legend>
              <Campo
                id="responsavel_nome"
                name="responsavel_nome"
                rotulo="Nome do responsável"
                erro={erros.responsavel_nome}
                maxLength={LIMITES.responsavel_nome}
                autoComplete="off"
              />
              <Campo
                id="responsavel_codigo"
                name="responsavel_codigo"
                rotulo="Código do responsável"
                opcional
                erro={erros.responsavel_codigo}
                ajuda="Se o responsável também for dizimista."
                inputMode="numeric"
                maxLength={9}
                autoComplete="off"
                className="max-w-48"
              />
            </fieldset>
          ) : null}

          {faltas.includes('repetido') ? (
            <fieldset className="flex flex-col gap-3">
              <legend className={LEGENDA}>Possível cadastro repetido</legend>
              <p className="text-corpo text-tinta">
                Na lista antiga havia outro nome igual ou quase igual. Se for a mesma pessoa, abra a
                ficha e marque um dos dois cadastros como inativo.
              </p>
              <Parecidos itens={parecidos} titulo="Cadastros parecidos:" />
              <CaixaSelecao
                name="nao_repetido"
                rotulo="Já conferi: não é a mesma pessoa"
                className="px-0"
              />
            </fieldset>
          ) : null}
        </Cartao>
      )}

      <div className="flex flex-wrap gap-3">
        {faltas.length === 0 ? (
          <LinkBotao href={proximo}>Ir ao próximo</LinkBotao>
        ) : (
          <>
            <Botao type="submit" disabled={pendente}>
              {pendente ? 'Salvando…' : 'Salvar e ir ao próximo'}
            </Botao>
            <LinkBotao variante="secundario" href={proximo} prefetch={false}>
              Pular
            </LinkBotao>
          </>
        )}
        {verFicha}
      </div>
    </form>
  )
}
