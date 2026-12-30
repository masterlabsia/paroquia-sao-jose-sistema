'use client'

import { useEffect, useState, useTransition } from 'react'

import { Aviso } from '@/componentes/aviso'
import { Botao } from '@/componentes/botao'

import { fraseDaEntrega, type CartaoAEntregar, type ResultadoCartao } from '../../dominio/cartao'

export type EntregarCartao = (dizimista: string, ano: number) => Promise<ResultadoCartao>

export interface CartaoNaMesaProps {
  dizimista: string
  aoEntregar: EntregarCartao
  /** O botão some ao entregar: quem usa o teclado precisa voltar a algum campo. */
  aoTerminar: () => void
}

/** Só avisa: não pega o foco nem impede de registrar (DIZ-001-R08). */
export function CartaoNaMesa({ dizimista, aoEntregar, aoTerminar }: CartaoNaMesaProps) {
  const [cartao, setCartao] = useState<CartaoAEntregar | null>(null)
  const [falhou, setFalhou] = useState(false)
  const [resultado, setResultado] = useState<ResultadoCartao>({})
  const [pendente, iniciar] = useTransition()

  useEffect(() => {
    const saida = new AbortController()
    async function conferir() {
      try {
        const resposta = await fetch(`/dizimo/dizimistas/${dizimista}/cartao`, {
          cache: 'no-store',
          signal: AbortSignal.any([saida.signal, AbortSignal.timeout(10_000)]),
        })
        if (!resposta.ok) throw new Error(String(resposta.status))
        const achado = (await resposta.json()) as CartaoAEntregar | null
        if (!saida.signal.aborted) setCartao(achado)
      } catch {
        if (!saida.signal.aborted) setFalhou(true)
      }
    }
    void conferir()
    return () => saida.abort()
  }, [dizimista])

  function entregar({ ano }: CartaoAEntregar) {
    iniciar(async () => {
      const resposta = await aoEntregar(dizimista, ano).catch(() => ({
        erro: 'Sem resposta do servidor. Aperte Entregue de novo: não grava em dobro.',
      }))
      setResultado(resposta)
      if ('feito' in resposta) aoTerminar()
    })
  }

  if (falhou) {
    return (
      <p role="status" className="text-apoio text-tinta-fraca">
        Não deu para conferir se há cartão de aniversário. Dá para registrar mesmo assim.
      </p>
    )
  }
  if (resultado.feito) {
    return (
      <Aviso tom="certo" role="status">
        {resultado.feito}
      </Aviso>
    )
  }
  if (!cartao) return null
  return (
    <>
      <Aviso role="status" className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-medium">{fraseDaEntrega(cartao.aniversario, cartao.ano)}</p>
        <Botao variante="secundario" disabled={pendente} onClick={() => entregar(cartao)}>
          {pendente ? 'Salvando…' : 'Entregue'}
        </Botao>
      </Aviso>
      {resultado.erro ? (
        <Aviso tom="erro" role="alert">
          {resultado.erro}
        </Aviso>
      ) : null}
    </>
  )
}
