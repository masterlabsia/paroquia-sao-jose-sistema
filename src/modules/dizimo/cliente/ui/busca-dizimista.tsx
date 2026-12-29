'use client'

import { useEffect, useId, useRef, useState, type KeyboardEvent, type Ref } from 'react'

import { Campo } from '@/componentes/campo'
import { Pilula } from '@/componentes/pilula'
import { cn } from '@/lib/utils'

import type { ItemDizimista } from '../../dominio/cadastro'
import { contextoDoItem } from './contexto-item'

export type BuscarDizimistas = (
  termo: string,
  inicio: number,
) => Promise<{ itens: ItemDizimista[]; total: number }>

export interface BuscaDizimistaProps {
  aoBuscar: BuscarDizimistas
  aoEscolher: (pessoa: ItemDizimista) => void
  erro?: string
  ref?: Ref<HTMLInputElement>
}

const ESPERA = 200
const VISIVEIS = 8

/**
 * Nome ou código, só com o teclado (M03). Enter com um achado só escolhe na hora.
 * Com vários, marca o primeiro e espera outro Enter: escolher por engano a pessoa
 * errada é o erro mais caro da mesa.
 */
export function BuscaDizimista({ aoBuscar, aoEscolher, erro, ref }: BuscaDizimistaProps) {
  const id = useId()
  const [termo, setTermo] = useState('')
  const [achados, setAchados] = useState<{
    termo: string
    itens: ItemDizimista[]
    total: number
  } | null>(null)
  const [marcado, setMarcado] = useState(-1)
  const [falhou, setFalhou] = useState(false)
  const vez = useRef(0)
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(espera.current), [])

  async function buscar(texto: string) {
    const minha = ++vez.current
    setFalhou(false)
    try {
      const { itens, total } = await aoBuscar(texto, 0)
      if (minha !== vez.current) return null
      const novos = { termo: texto, itens: itens.slice(0, VISIVEIS), total }
      setAchados(novos)
      setMarcado(-1)
      return novos
    } catch {
      if (minha === vez.current) setFalhou(true)
      return null
    }
  }

  function digitar(texto: string) {
    setTermo(texto)
    clearTimeout(espera.current)
    const limpo = texto.trim()
    if (!limpo) {
      vez.current++
      setAchados(null)
      return
    }
    espera.current = setTimeout(() => void buscar(limpo), ESPERA)
  }

  async function confirmar() {
    const limpo = termo.trim()
    if (!limpo) return
    clearTimeout(espera.current)
    // Digitou e apertou Enter antes de a busca voltar.
    const atuais = achados?.termo === limpo ? achados : await buscar(limpo)
    if (!atuais || atuais.itens.length === 0) return
    if (atuais.itens.length === 1) return aoEscolher(atuais.itens[0]!)
    if (atuais === achados && marcado >= 0) return aoEscolher(atuais.itens[marcado]!)
    setMarcado(0)
  }

  function teclar(evento: KeyboardEvent) {
    const total = achados?.itens.length ?? 0
    if (evento.key === 'Enter') {
      evento.preventDefault()
      void confirmar()
    } else if (total > 0 && (evento.key === 'ArrowDown' || evento.key === 'ArrowUp')) {
      evento.preventDefault()
      const passo = evento.key === 'ArrowDown' ? 1 : -1
      setMarcado((atual) => (atual < 0 && passo < 0 ? total - 1 : (atual + passo + total) % total))
    } else if (evento.key === 'Escape' && achados) {
      evento.stopPropagation()
      setAchados(null)
    }
  }

  const aberta = achados !== null
  return (
    <div className="flex flex-col gap-2">
      <Campo
        ref={ref}
        rotulo="Nome ou código"
        ajuda="Exemplo: jose silva, ou 315. Setas escolhem, Enter confirma."
        erro={
          erro ?? (falhou ? 'A busca não respondeu. Aperte Enter para tentar de novo.' : undefined)
        }
        role="combobox"
        aria-expanded={aberta}
        aria-controls={`${id}-lista`}
        aria-autocomplete="list"
        aria-activedescendant={marcado >= 0 ? `${id}-${marcado}` : undefined}
        autoComplete="off"
        maxLength={150}
        value={termo}
        onChange={(evento) => digitar(evento.target.value)}
        onKeyDown={teclar}
      />
      <div
        id={`${id}-lista`}
        role="listbox"
        aria-label="Pessoas encontradas"
        className={cn(
          'max-h-96 overflow-y-auto rounded-campo border border-linha-forte',
          (achados?.itens.length ?? 0) === 0 && 'hidden',
        )}
      >
        {achados?.itens.map((item, i) => (
          <div
            key={item.id}
            id={`${id}-${i}`}
            role="option"
            aria-selected={i === marcado}
            className={cn(
              'flex min-h-11 cursor-pointer items-center gap-3 border-t border-linha px-4 py-2 first:border-t-0 hover:bg-realce',
              i === marcado && 'bg-azul-fraco',
            )}
            // Sem tirar o foco do campo.
            onMouseDown={(evento) => evento.preventDefault()}
            onClick={() => aoEscolher(item)}
          >
            <span className="min-w-12 font-mono text-micro text-tinta tabular-nums">
              {item.codigo}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-corpo text-tinta">{item.nome}</span>
              <span className="block text-micro text-tinta-fraca">{contextoDoItem(item)}</span>
            </span>
            {item.ativo ? null : <Pilula>Inativo</Pilula>}
          </div>
        ))}
      </div>
      <p role="status" className="text-micro text-tinta-fraca empty:hidden">
        {achados === null
          ? null
          : achados.total === 0
            ? `Ninguém encontrado com "${achados.termo}". Tente só uma parte do nome.`
            : achados.total > achados.itens.length
              ? `Mostrando ${achados.itens.length} de ${achados.total}. Escreva mais um pedaço do nome.`
              : null}
      </p>
    </div>
  )
}
