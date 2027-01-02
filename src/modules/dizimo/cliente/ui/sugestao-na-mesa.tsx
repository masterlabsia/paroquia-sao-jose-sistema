'use client'

import { useRef, useState, useTransition, type KeyboardEvent } from 'react'

import { Aviso } from '@/componentes/aviso'
import { Botao } from '@/componentes/botao'
import { Campo, CampoSelecao } from '@/componentes/campo'
import { formatarTelefone } from '@/modules/pessoas/dominio/telefone'

import { LIMITES } from '../../dominio/cadastro'
import { MESES } from '../../dominio/competencia'
import type { ResultadoSugestao, SugestaoDaMesa } from '../../dominio/completar'

export type CompletarNaMesa = (
  dizimista: string,
  formulario: FormData,
) => Promise<ResultadoSugestao>

export interface SugestaoNaMesaProps {
  dizimista: string
  sugestao: SugestaoDaMesa
  aoCompletar: CompletarNaMesa
  aoTerminar: () => void
}

const OPCOES_MES = MESES.map((texto, i) => ({ valor: String(i + 1), texto }))

const pergunta = ({ falta, telefone }: SugestaoDaMesa) => {
  if (falta === 'aniversario') return 'Pergunte o aniversário'
  if (falta === 'responsavel') return 'Pergunte o nome do responsável'
  return telefone ? `Confira o telefone: ${formatarTelefone(telefone)}` : 'Pergunte o telefone'
}

/**
 * DIZ-003-R06. Fica dentro do formulário do registro, e por isso não é um
 * formulário: o Enter daqui salva a sugestão, e nunca a contribuição.
 */
export function SugestaoNaMesa({
  dizimista,
  sugestao,
  aoCompletar,
  aoTerminar,
}: SugestaoNaMesaProps) {
  const { falta, telefone } = sugestao
  const grupo = useRef<HTMLFieldSetElement>(null)
  // `pendente` só desliga depois de a mensagem aparecer, e um Enter rápido se perderia.
  const enviando = useRef(false)
  const [campos, setCampos] = useState<Record<string, string>>({})
  const [{ erro, erros = {}, feito }, setResultado] = useState<ResultadoSugestao>({})
  const [pendente, iniciar] = useTransition()

  function salvar(valores: Record<string, string>) {
    if (enviando.current) return
    enviando.current = true
    const formulario = new FormData()
    for (const [nome, valor] of Object.entries(valores)) formulario.set(nome, valor)
    iniciar(async () => {
      const resposta = await aoCompletar(dizimista, formulario).catch((): ResultadoSugestao => ({
        erro: 'Sem resposta do servidor. Dá para salvar de novo ou registrar assim mesmo.',
      }))
      enviando.current = false
      // Na espera a pessoa pode ter ido a outro campo, ou trocado de dizimista.
      const foco = document.activeElement
      const parado = grupo.current && (grupo.current.contains(foco) || foco === document.body)
      setResultado(resposta)
      if (parado && resposta.feito) aoTerminar()
    })
  }

  function salvarComEnter(evento: KeyboardEvent) {
    if (evento.key !== 'Enter') return
    evento.preventDefault()
    salvar(campos)
  }

  const campo = (nome: string) => ({
    value: campos[nome] ?? '',
    onChange: (evento: { target: { value: string } }) =>
      setCampos((antes) => ({ ...antes, [nome]: evento.target.value })),
  })

  if (feito) {
    return (
      <Aviso tom="certo" role="status">
        {feito}
      </Aviso>
    )
  }
  return (
    <Aviso>
      <fieldset ref={grupo} className="flex flex-col gap-3">
        <legend className="mb-2 font-medium">{pergunta(sugestao)}</legend>
        <div className="flex flex-wrap items-start gap-3" onKeyDown={salvarComEnter}>
          {falta === 'aniversario' ? (
            <>
              <div className="w-24">
                <Campo
                  rotulo="Dia"
                  erro={erros.nascimento_dia}
                  inputMode="numeric"
                  maxLength={2}
                  autoComplete="off"
                  {...campo('nascimento_dia')}
                />
              </div>
              <CampoSelecao
                rotulo="Mês"
                erro={erros.nascimento_mes}
                opcoes={OPCOES_MES}
                vazio="Escolha"
                {...campo('nascimento_mes')}
              />
            </>
          ) : null}
          {falta === 'telefone' ? (
            <Campo
              rotulo={telefone ? 'Número novo, se mudou' : 'Telefone'}
              erro={erros.telefone}
              ajuda="Sem DDD, o sistema usa 21."
              type="tel"
              inputMode="tel"
              autoComplete="off"
              {...campo('telefone')}
            />
          ) : null}
          {falta === 'responsavel' ? (
            <Campo
              rotulo="Nome do responsável"
              erro={erros.responsavel_nome}
              maxLength={LIMITES.responsavel_nome}
              autoComplete="off"
              {...campo('responsavel_nome')}
            />
          ) : null}
        </div>
        <div className="flex flex-wrap gap-3">
          <Botao variante="secundario" disabled={pendente} onClick={() => salvar(campos)}>
            {pendente ? 'Salvando…' : 'Salvar no cadastro'}
          </Botao>
          {telefone ? (
            <Botao
              variante="secundario"
              disabled={pendente}
              onClick={() => salvar({ telefone_certo: 'on' })}
            >
              O número está certo
            </Botao>
          ) : null}
        </div>
        {erro ? (
          <p role="alert" className="font-medium text-vermelho">
            {erro}
          </p>
        ) : null}
      </fieldset>
    </Aviso>
  )
}
