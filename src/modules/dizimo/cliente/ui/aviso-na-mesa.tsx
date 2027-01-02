'use client'

import { useEffect, useState } from 'react'

import type { AvisoDaMesa } from '../../dominio/completar'
import { CartaoNaMesa, type EntregarCartao } from './cartao-na-mesa'
import { SugestaoNaMesa, type CompletarNaMesa } from './sugestao-na-mesa'

export interface AvisoNaMesaProps {
  dizimista: string
  aoEntregarCartao: EntregarCartao
  aoCompletar: CompletarNaMesa
  /** O aviso some ao responder: quem usa o teclado precisa voltar a algum campo. */
  aoTerminar: () => void
}

/** Um aviso por vez, e nenhum pega o foco nem impede de registrar. */
export function AvisoNaMesa({
  dizimista,
  aoEntregarCartao,
  aoCompletar,
  aoTerminar,
}: AvisoNaMesaProps) {
  const [aviso, setAviso] = useState<AvisoDaMesa>(null)
  const [falhou, setFalhou] = useState(false)

  useEffect(() => {
    const saida = new AbortController()
    async function conferir() {
      try {
        const resposta = await fetch(`/dizimo/dizimistas/${dizimista}/aviso`, {
          cache: 'no-store',
          signal: AbortSignal.any([saida.signal, AbortSignal.timeout(10_000)]),
        })
        if (!resposta.ok) throw new Error(String(resposta.status))
        const achado = (await resposta.json()) as AvisoDaMesa
        if (!saida.signal.aborted) setAviso(achado)
      } catch {
        if (!saida.signal.aborted) setFalhou(true)
      }
    }
    void conferir()
    return () => saida.abort()
  }, [dizimista])

  if (falhou) {
    return (
      <p role="status" className="text-apoio text-tinta-fraca">
        Não deu para conferir se há cartão de aniversário. Dá para registrar mesmo assim.
      </p>
    )
  }
  if (!aviso) return null
  return 'cartao' in aviso ? (
    <CartaoNaMesa
      dizimista={dizimista}
      cartao={aviso.cartao}
      aoEntregar={aoEntregarCartao}
      aoTerminar={aoTerminar}
    />
  ) : (
    <SugestaoNaMesa
      dizimista={dizimista}
      sugestao={aviso.sugestao}
      aoCompletar={aoCompletar}
      aoTerminar={aoTerminar}
    />
  )
}
