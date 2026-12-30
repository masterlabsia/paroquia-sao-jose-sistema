'use client'

import { useState } from 'react'

import { Botao } from '@/componentes/botao'
import { CampoTexto } from '@/componentes/campo'

/** Copiar não emite recibo (DIZ-002-R05). */
export function CopiarExtrato({ texto }: { texto: string }) {
  // Guarda o texto, e não um "sim": se os valores mudam, o aviso deixa de valer.
  const [copiado, setCopiado] = useState<string>()
  /** Quantas vezes falhou: a cada clique o campo renasce, com o texto selecionado. */
  const [falhas, setFalhas] = useState(0)

  async function copiar() {
    try {
      // Fora de https o navegador nem oferece `clipboard`: cai aqui embaixo também.
      await navigator.clipboard.writeText(texto)
      setCopiado(texto)
      setFalhas(0)
    } catch {
      setCopiado(undefined)
      setFalhas((vezes) => vezes + 1)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <Botao variante="secundario" onClick={() => void copiar()}>
          Copiar extrato
        </Botao>
        <span role="status" className="text-apoio text-verde">
          {copiado === texto ? 'Extrato copiado' : null}
        </span>
      </div>
      {falhas > 0 ? (
        <CampoTexto
          key={falhas}
          rotulo="Copie o texto abaixo"
          ajuda="O navegador não deixou copiar sozinho."
          readOnly
          autoFocus
          rows={texto.split('\n').length}
          value={texto}
          onFocus={(evento) => evento.target.select()}
        />
      ) : null}
    </div>
  )
}
