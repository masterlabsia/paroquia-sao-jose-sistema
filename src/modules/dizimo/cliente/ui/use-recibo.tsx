'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { Aviso } from '@/componentes/aviso'

import type { ResultadoRecibo } from '../../dominio/recibo'

const SEM_RESPOSTA: ResultadoRecibo = {
  erro: 'O recibo não saiu. Confira a internet e tente de novo.',
}

/**
 * Emite e imprime sem sair da tela: o recibo abre num quadro invisível, e é o
 * quadro que vai para a impressora. Quem está na mesa não perde o lugar.
 */
export function useRecibo() {
  const roteador = useRouter()
  const [quadros, setQuadros] = useState<{ vez: number; id: string }[]>([])
  const [erro, setErro] = useState<string>()
  const [pendente, iniciar] = useTransition()

  function emitir(acao: () => Promise<ResultadoRecibo>, aoEmitir?: () => void) {
    setErro(undefined)
    iniciar(async () => {
      const { id, existente, erro: falha } = await acao().catch(() => SEM_RESPOSTA)
      if (falha || !id) {
        setErro(falha ?? SEM_RESPOSTA.erro)
        return
      }
      // O original já saiu. A página dele explica e oferece a 2ª via.
      if (existente) {
        roteador.push(`/dizimo/recibos/${id}`)
        return
      }
      // Os últimos ficam: trocar o quadro cedo demais cancelaria a impressão
      // anterior, quando dois registros saem em seguida.
      setQuadros((antes) => [...antes.slice(-2), { vez: (antes.at(-1)?.vez ?? 0) + 1, id }])
      aoEmitir?.()
    })
  }

  async function imprimir(quadro: HTMLIFrameElement) {
    const janela = quadro.contentWindow
    // Sessão vencida abre o login no quadro: isso não pode ir para o papel.
    if (!janela?.document.querySelector('[data-recibo]')) {
      setErro('O recibo foi emitido, mas não abriu para imprimir. Abra-o e tire a 2ª via.')
      return
    }
    await janela.document.fonts.ready
    janela.print()
  }

  const saida = (
    <>
      {erro ? (
        <Aviso tom="erro" role="alert">
          {erro}
        </Aviso>
      ) : null}
      {quadros.map(({ vez, id }) => (
        <iframe
          key={vez}
          title="Impressão do recibo"
          src={`/dizimo/recibos/${id}`}
          aria-hidden="true"
          tabIndex={-1}
          className="pointer-events-none fixed size-0 border-0"
          onLoad={(evento) => void imprimir(evento.currentTarget)}
        />
      ))}
    </>
  )
  return { emitir, pendente, saida }
}
