'use client'

import { useRef, useState, useTransition } from 'react'

import { Aviso } from '@/componentes/aviso'
import { Botao } from '@/componentes/botao'

import { fraseDaEntrega, type CartaoAEntregar, type ResultadoEntrega } from '../../dominio/cartao'

export type EntregarCartao = (dizimista: string, ano: number) => Promise<ResultadoEntrega>

export interface CartaoNaMesaProps {
  dizimista: string
  cartao: CartaoAEntregar
  aoEntregar: EntregarCartao
  /** O botão some ao entregar: quem usa o teclado precisa voltar a algum campo. */
  aoTerminar: () => void
}

/** Só avisa: não pega o foco nem impede de registrar (DIZ-001-R08). */
export function CartaoNaMesa({ dizimista, cartao, aoEntregar, aoTerminar }: CartaoNaMesaProps) {
  const [resultado, setResultado] = useState<ResultadoEntrega>({})
  const [pendente, iniciar] = useTransition()
  const botao = useRef<HTMLButtonElement>(null)

  function entregar() {
    iniciar(async () => {
      const resposta = await aoEntregar(dizimista, cartao.ano).catch((): ResultadoEntrega => ({
        erro: 'Sem resposta do servidor. Aperte Entregue de novo: não grava em dobro.',
      }))
      // Na espera a pessoa pode ter ido a outro campo, ou trocado de dizimista.
      const foco = document.activeElement
      const parado = botao.current && (foco === botao.current || foco === document.body)
      setResultado(resposta)
      if (parado && (resposta.feito || resposta.cancelado)) aoTerminar()
    })
  }

  if (resultado.feito) {
    return (
      <Aviso tom="certo" role="status">
        {resultado.feito}
      </Aviso>
    )
  }
  return (
    <>
      {resultado.cancelado ? null : (
        <Aviso className="flex flex-wrap items-center justify-between gap-3">
          <p role="status" className="font-medium">
            {fraseDaEntrega(cartao.aniversario, cartao.ano)}
          </p>
          <Botao ref={botao} variante="secundario" disabled={pendente} onClick={entregar}>
            {pendente ? 'Salvando…' : 'Entregue'}
          </Botao>
        </Aviso>
      )}
      {resultado.erro ? (
        <Aviso tom="erro" role="alert">
          {resultado.erro}
        </Aviso>
      ) : null}
    </>
  )
}
