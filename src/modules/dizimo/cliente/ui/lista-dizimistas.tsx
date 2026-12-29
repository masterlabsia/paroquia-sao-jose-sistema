'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

import { Aviso } from '@/componentes/aviso'
import { Botao } from '@/componentes/botao'
import { Campo } from '@/componentes/campo'
import { Cartao } from '@/componentes/cartao'
import { EstadoVazio } from '@/componentes/estado-vazio'
import { Capsula, Pilula } from '@/componentes/pilula'
import { formatarTelefone } from '@/modules/pessoas/dominio/telefone'

import type { ItemDizimista } from '../../dominio/cadastro'
import { contextoDoItem } from './contexto-item'

interface Pagina {
  itens: ItemDizimista[]
  total: number
}

export interface ListaDizimistasProps {
  inicial: Pagina
  escreve: boolean
  aoBuscar: (termo: string, inicio: number) => Promise<Pagina>
}

const ESPERA = 300

export function ListaDizimistas({ inicial, escreve, aoBuscar }: ListaDizimistasProps) {
  const [termo, setTermo] = useState('')
  const [achados, setAchados] = useState<(Pagina & { termo: string }) | null>(null)
  const [buscando, setBuscando] = useState(false)
  const [falhou, setFalhou] = useState(false)
  // Resposta antiga que chega depois da nova não pode substituir a lista.
  const vez = useRef(0)
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(espera.current), [])

  const pagina = achados ?? { ...inicial, termo: '' }

  async function buscar(texto: string, anteriores: ItemDizimista[] = []) {
    const minha = ++vez.current
    setBuscando(true)
    setFalhou(false)
    try {
      const nova = await aoBuscar(texto, anteriores.length)
      if (minha !== vez.current) return
      setAchados({ termo: texto, total: nova.total, itens: [...anteriores, ...nova.itens] })
    } catch {
      if (minha === vez.current) setFalhou(true)
    }
    if (minha === vez.current) setBuscando(false)
  }

  function digitar(texto: string) {
    setTermo(texto)
    clearTimeout(espera.current)
    espera.current = setTimeout(() => void buscar(texto.trim()), ESPERA)
  }

  if (inicial.total === 0) {
    return (
      <EstadoVazio titulo="Nenhum dizimista inscrito ainda">
        Aqui fica a lista de dizimistas, com busca por nome ou código.
        {escreve ? ' Comece por "Inscrever dizimista", no alto da tela.' : ''}
      </EstadoVazio>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <form
        role="search"
        aria-label="Buscar dizimista"
        className="max-w-[560px]"
        onSubmit={(evento) => {
          evento.preventDefault()
          clearTimeout(espera.current)
          void buscar(termo.trim())
        }}
      >
        <Campo
          rotulo="Nome ou código"
          ajuda="Exemplo: jose silva, ou 315. Não precisa de acento."
          type="search"
          autoComplete="off"
          autoFocus
          maxLength={150}
          value={termo}
          onChange={(evento) => digitar(evento.target.value)}
        />
      </form>

      {falhou ? (
        <Aviso tom="erro" role="alert">
          A busca não respondeu, e a lista abaixo pode não corresponder ao que você digitou. Confira
          a internet e aperte Enter para tentar de novo.
        </Aviso>
      ) : null}

      {pagina.itens.length === 0 ? (
        <EstadoVazio titulo={`Ninguém encontrado com "${pagina.termo}"`}>
          Confira a escrita ou tente só uma parte do nome.
        </EstadoVazio>
      ) : (
        <Cartao className="overflow-x-auto p-0" aria-busy={buscando}>
          <table className="w-full text-left">
            <thead className="bg-rebaixo text-micro text-tinta-fraca">
              <tr>
                <th scope="col" className="w-px px-4 py-3 font-medium">
                  Código
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Nome
                </th>
                <th scope="col" className="px-4 py-3 font-medium max-md:hidden">
                  Telefone
                </th>
              </tr>
            </thead>
            <tbody>
              {pagina.itens.map((item) => (
                <tr key={item.id} className="border-t border-linha hover:bg-papel">
                  <td className="px-4 py-3">
                    <Capsula>{String(item.codigo)}</Capsula>
                  </td>
                  <th scope="row" className="px-4 py-2 font-normal">
                    <span className="flex flex-wrap items-center gap-x-3">
                      <Link
                        href={`/dizimo/dizimistas/${item.id}`}
                        prefetch={false}
                        className="inline-flex min-h-11 items-center text-corpo font-medium text-azul underline-offset-4 hover:underline"
                      >
                        {item.nome}
                      </Link>
                      {item.ativo ? null : <Pilula>Inativo</Pilula>}
                    </span>
                    <span className="block text-micro text-tinta-fraca">
                      {contextoDoItem(item)}
                    </span>
                    <span className="block text-micro text-tinta-fraca tabular-nums md:hidden">
                      {item.telefone ? formatarTelefone(item.telefone) : 'Sem telefone'}
                    </span>
                  </th>
                  <td className="px-4 py-3 text-corpo whitespace-nowrap tabular-nums max-md:hidden">
                    {item.telefone ? (
                      formatarTelefone(item.telefone)
                    ) : (
                      <span className="text-tinta-sutil">Sem telefone</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-linha px-4 py-3">
            <p role="status" className="text-micro text-tinta-fraca">
              {buscando
                ? 'Buscando…'
                : pagina.itens.length < pagina.total
                  ? `Mostrando ${pagina.itens.length} de ${pagina.total} dizimistas`
                  : `${pagina.total} ${pagina.total === 1 ? 'dizimista' : 'dizimistas'}`}
            </p>
            {pagina.itens.length < pagina.total ? (
              <Botao
                variante="secundario"
                disabled={buscando}
                onClick={() => void buscar(pagina.termo, pagina.itens)}
              >
                Mostrar mais
              </Botao>
            ) : null}
          </div>
        </Cartao>
      )}
    </div>
  )
}
