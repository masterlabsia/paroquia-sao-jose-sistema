'use client'

import { useState } from 'react'

import { Botao } from '@/componentes/botao'
import { Cartao } from '@/componentes/cartao'

import type { DadosPix } from '../../dominio/mesa'

/** M21: o que o agente informa a quem quer contribuir por PIX. */
export function CartaoPix({ chaves, whatsapp }: DadosPix) {
  const [copiado, setCopiado] = useState<string>()
  const itens = [
    ...chaves.map((valor) => ({ rotulo: 'Chave PIX', valor })),
    ...(whatsapp ? [{ rotulo: 'WhatsApp para o comprovante', valor: whatsapp }] : []),
  ]
  return (
    <Cartao>
      <h2 className="text-subtitulo text-tinta">Dados para PIX</h2>
      {itens.length === 0 ? (
        <p className="mt-2 text-apoio text-tinta-fraca">
          Nenhuma chave cadastrada. O pároco ou a administração cadastra em Administração, Dados da
          paróquia.
        </p>
      ) : (
        <ul className="mt-2">
          {itens.map(({ rotulo, valor }) => (
            <li
              key={rotulo + valor}
              className="flex items-center justify-between gap-3 border-t border-linha py-2 first:border-t-0"
            >
              <span className="min-w-0">
                <span className="block text-micro text-tinta-fraca">{rotulo}</span>
                <span className="block text-corpo break-all text-tinta">{valor}</span>
              </span>
              <Botao
                variante="secundario"
                aria-label={`Copiar ${rotulo} ${valor}`}
                onClick={() =>
                  void navigator.clipboard.writeText(valor).then(
                    () => setCopiado(valor),
                    () => setCopiado(undefined),
                  )
                }
              >
                {copiado === valor ? 'Copiado' : 'Copiar'}
              </Botao>
            </li>
          ))}
        </ul>
      )}
    </Cartao>
  )
}
