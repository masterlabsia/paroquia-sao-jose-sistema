'use client'

import {
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  LogOut,
  Menu as IconeMenu,
  Search,
  X,
} from 'lucide-react'
import Link, { useLinkStatus } from 'next/link'
import { usePathname } from 'next/navigation'
import { Dialog, Tooltip } from 'radix-ui'
import { useState, type ReactElement, type ReactNode } from 'react'

import { Botao } from '@/componentes/botao'
import { IconeModulo } from '@/componentes/icone-modulo'
import { combinaComBusca, filtrarMenu, type ItemMenu } from '@/lib/auth/navegacao'
import { guardarMenuRecolhido } from '@/lib/menu-recolhido'
import type { Tema } from '@/lib/tema'
import { cn } from '@/lib/utils'

// A partir de `md` fica ao lado do conteúdo, aberto ou recolhido em ícones, como a
// pessoa deixou. Abaixo disso vira gaveta, porque 260px fixos não deixam espaço
// para o conteúdo no celular; a gaveta nunca recolhe.

export interface MenuProps {
  grupos: ItemMenu[]
  nome: string
  papel: string
  tema: Tema
  recolhidoInicial: boolean
  aoSair: () => void
  aoAlternarTema: () => void
}

export function Menu(props: MenuProps) {
  const [aberto, setAberto] = useState(false)
  const [recolhido, setRecolhido] = useState(props.recolhidoInicial)

  function alternarRecolhido() {
    guardarMenuRecolhido(!recolhido)
    setRecolhido(!recolhido)
  }

  return (
    <>
      <div
        data-recolhido={recolhido || undefined}
        className={cn(
          'coluna-menu sticky top-0 z-10 h-dvh shrink-0 py-3 pl-3 max-md:hidden print:hidden',
          recolhido ? 'w-[84px]' : 'w-[272px]',
        )}
      >
        <Tooltip.Provider delayDuration={200}>
          <Conteudo {...props} recolhido={recolhido} aoRecolher={alternarRecolhido} />
        </Tooltip.Provider>
      </div>

      <div className="flex items-center justify-between border-b border-linha bg-superficie px-4 py-2 md:hidden print:hidden">
        <span className="text-subtitulo text-tinta">Paróquia São José</span>
        <Dialog.Root open={aberto} onOpenChange={setAberto}>
          <Dialog.Trigger asChild>
            <Botao variante="secundario">
              <IconeMenu aria-hidden="true" className="size-4" />
              Menu
            </Botao>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-40 bg-black/30" />
            <Dialog.Content
              aria-describedby={undefined}
              className="fixed inset-y-0 left-0 z-50 w-[min(312px,88vw)] py-3 pl-3 outline-none"
            >
              <Dialog.Title className="sr-only">Menu</Dialog.Title>
              <Conteudo
                {...props}
                recolhido={false}
                className="vidro-gaveta"
                aoNavegar={() => setAberto(false)}
                fechar={
                  <Dialog.Close asChild>
                    <Botao variante="discreto" className="px-3">
                      <X aria-hidden="true" className="size-4" />
                      Fechar
                    </Botao>
                  </Dialog.Close>
                }
              />
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    </>
  )
}

interface ConteudoProps extends Omit<MenuProps, 'recolhidoInicial'> {
  recolhido: boolean
  className?: string
  aoRecolher?: () => void
  aoNavegar?: () => void
  fechar?: ReactNode
}

function Conteudo({
  grupos,
  nome,
  papel,
  tema,
  recolhido,
  className,
  aoSair,
  aoAlternarTema,
  aoRecolher,
  aoNavegar,
  fechar,
}: ConteudoProps) {
  const caminho = usePathname()
  const [busca, setBusca] = useState('')
  const [focarBusca, setFocarBusca] = useState(false)

  // Recolhido não há campo à vista: filtrar ali esconderia itens sem explicação.
  const filtro = recolhido ? '' : busca
  const visiveis = filtrarMenu(grupos, filtro)
  const comPainel = combinaComBusca('Painel', filtro)

  function navegar() {
    setBusca('')
    aoNavegar?.()
  }

  function alternar(paraBuscar: boolean) {
    setFocarBusca(paraBuscar)
    aoRecolher?.()
  }

  const rotuloRecolher = recolhido ? 'Expandir menu' : 'Recolher menu'
  const Seta = recolhido ? ChevronRight : ChevronLeft

  return (
    <nav
      aria-label="Navegação principal"
      className={cn('vidro flex h-full flex-col text-tinta', className)}
    >
      <div
        className={cn(
          'flex min-h-16 items-center gap-2 px-3 py-2',
          recolhido ? 'justify-center' : 'justify-between',
        )}
      >
        {recolhido ? null : (
          <Link href="/" onClick={navegar} className="pl-2 text-subtitulo text-tinta">
            Paróquia São José
          </Link>
        )}
        {fechar}
        {aoRecolher ? (
          <Dica rotulo={rotuloRecolher}>
            <button
              type="button"
              onClick={() => alternar(false)}
              className={cn(ACAO, 'min-w-11 justify-center')}
            >
              <Seta aria-hidden="true" className="size-5" />
              <span className="sr-only">{rotuloRecolher}</span>
            </button>
          </Dica>
        ) : null}
      </div>

      <div className="px-3 pb-2">
        {recolhido ? (
          <Dica rotulo="Buscar no menu">
            <button
              type="button"
              onClick={() => alternar(true)}
              className={cn(ACAO, 'w-full justify-center')}
            >
              <Search aria-hidden="true" className="size-[18px]" />
              <span className="sr-only">Buscar no menu</span>
            </button>
          </Dica>
        ) : (
          <label className="flex min-h-11 items-center gap-2 rounded-full border border-vidro-borda bg-vidro-item px-3.5 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-azul">
            <Search aria-hidden="true" className="size-4 shrink-0 text-tinta-fraca" />
            <span className="sr-only">Buscar no menu</span>
            <input
              type="search"
              value={busca}
              onChange={(evento) => setBusca(evento.target.value)}
              placeholder="Buscar no menu"
              autoFocus={focarBusca}
              className="w-full min-w-0 bg-transparent text-apoio text-tinta outline-none placeholder:text-tinta-fraca"
            />
          </label>
        )}
      </div>

      <ul className="flex-1 overflow-y-auto px-3 pb-2 [scrollbar-width:thin]">
        {comPainel ? (
          <li>
            <ItemLink
              href="/"
              rotulo="Painel"
              icone={<LayoutDashboard aria-hidden="true" className="size-[18px]" />}
              ativo={caminho === '/'}
              recolhido={recolhido}
              aoNavegar={navegar}
            />
          </li>
        ) : null}
        {visiveis.map(({ grupo, itens }) => (
          <li key={grupo} className={cn('relative', !recolhido && 'mt-2')}>
            {/* Grupo de um item com o mesmo nome só repetiria a palavra. */}
            {itens.length === 1 && itens[0].rotulo === grupo ? null : (
              <p
                className={cn(recolhido ? 'sr-only' : 'px-3 pb-1 pt-1 text-micro text-tinta-sutil')}
              >
                {grupo}
              </p>
            )}
            <ul>
              {itens.map((modulo) => (
                <li key={modulo.id}>
                  <ItemLink
                    href={modulo.rota}
                    rotulo={modulo.rotulo}
                    icone={<IconeModulo nome={modulo.icone} className="size-[18px]" />}
                    ativo={caminho === modulo.rota || caminho.startsWith(`${modulo.rota}/`)}
                    recolhido={recolhido}
                    aoNavegar={navegar}
                  />
                </li>
              ))}
            </ul>
          </li>
        ))}
        {!comPainel && visiveis.length === 0 ? (
          <li role="status" className="px-3 py-2 text-apoio text-tinta-fraca">
            Nenhuma tela com esse nome. Confira a escrita ou apague a busca.
          </li>
        ) : null}
      </ul>

      <div className="border-t border-vidro-borda px-3 py-2">
        <Dica rotulo="Minha conta" ativa={recolhido}>
          <Link
            href="/conta"
            onClick={navegar}
            aria-label={`Minha conta: ${nome}, ${papel}`}
            aria-current={caminho === '/conta' ? 'page' : undefined}
            className={cn(
              'flex min-h-12 items-center gap-2.5 rounded-cartao transition-colors hover:bg-vidro-item',
              recolhido ? 'justify-center' : 'px-1.5 py-1',
              caminho === '/conta' && 'bg-vidro-item shadow-item',
            )}
          >
            <span
              aria-hidden="true"
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-destaque text-subtitulo text-destaque-sobre"
            >
              {inicial(nome)}
            </span>
            {recolhido ? null : (
              <span className="min-w-0">
                <span className="block truncate text-rotulo text-tinta">{nome}</span>
                <span className="block text-micro text-tinta-fraca">{papel}</span>
              </span>
            )}
          </Link>
        </Dica>
        <div className={cn('flex', recolhido ? 'flex-col' : 'justify-between')}>
          <form action={aoAlternarTema}>
            <Dica rotulo="Modo escuro" ativa={recolhido}>
              <button
                type="submit"
                role="switch"
                aria-checked={tema === 'escuro'}
                className={cn(ACAO, recolhido && 'w-full justify-center px-0')}
              >
                <Chave ligada={tema === 'escuro'} />
                <span className={cn(recolhido && 'sr-only')}>Modo escuro</span>
              </button>
            </Dica>
          </form>
          <form action={aoSair}>
            <Dica rotulo="Sair" ativa={recolhido}>
              <button type="submit" className={cn(ACAO, recolhido && 'w-full justify-center px-0')}>
                <LogOut aria-hidden="true" className="size-[18px]" />
                <span className={cn(recolhido && 'sr-only')}>Sair</span>
              </button>
            </Dica>
          </form>
        </div>
      </div>
    </nav>
  )
}

/** Botão discreto sobre o vidro: `relative` segura o texto só para leitor de tela. */
const ACAO =
  'relative flex min-h-11 items-center gap-2 rounded-full px-2 text-rotulo text-tinta-fraca transition-colors hover:bg-vidro-item hover:text-tinta'

/** "Padre Antônio" vira A: o título repetiria a mesma letra para todo o clero. */
function inicial(nome: string) {
  return nome
    .replace(/^(padre|pe\.|dom|frei|diácono)\s+/i, '')
    .charAt(0)
    .toUpperCase()
}

function Chave({ ligada }: { ligada: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex h-5 w-[34px] shrink-0 items-center rounded-full p-0.5',
        ligada ? 'justify-end bg-destaque' : 'bg-linha-forte',
      )}
    >
      <span className={cn('size-4 rounded-full', ligada ? 'bg-destaque-sobre' : 'bg-superficie')} />
    </span>
  )
}

/** Nome ao lado do ícone, no foco e no mouse. Fora do menu, senão a rolagem o corta. */
function Dica({
  rotulo,
  ativa = true,
  children,
}: {
  rotulo: string
  ativa?: boolean
  children: ReactElement
}) {
  if (!ativa) return children
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          side="right"
          sideOffset={12}
          className="z-20 rounded-campo bg-tinta px-2.5 py-1.5 text-micro text-papel"
        >
          {rotulo}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}

function ItemLink({
  href,
  rotulo,
  icone,
  ativo,
  recolhido,
  aoNavegar,
}: {
  href: string
  rotulo: string
  icone: ReactNode
  ativo: boolean
  recolhido: boolean
  aoNavegar: () => void
}) {
  return (
    <Dica rotulo={rotulo} ativa={recolhido}>
      <Link
        href={href}
        onClick={aoNavegar}
        aria-current={ativo ? 'page' : undefined}
        className={cn(
          'relative flex min-h-11 items-center gap-2.5 rounded-full text-apoio transition-colors',
          recolhido ? 'justify-center' : 'px-3',
          ativo
            ? 'bg-vidro-item font-medium text-tinta shadow-item'
            : 'text-tinta-fraca hover:bg-vidro-item hover:text-tinta',
        )}
      >
        <span className={cn('shrink-0', ativo && 'text-menu-ativo')}>{icone}</span>
        <span className={cn(recolhido && 'sr-only')}>{rotulo}</span>
        <Abrindo recolhido={recolhido} />
      </Link>
    </Dica>
  )
}

/** Ponto que acende no clique: a tela demora, a resposta ao clique não. */
function Abrindo({ recolhido }: { recolhido: boolean }) {
  const { pending } = useLinkStatus()
  return (
    <span
      aria-hidden="true"
      className={cn(
        'size-2 rounded-full bg-menu-ativo',
        recolhido ? 'absolute right-1 top-1' : 'ml-auto',
        !pending && 'invisible',
      )}
    />
  )
}
