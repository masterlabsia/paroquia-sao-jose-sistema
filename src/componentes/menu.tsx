'use client'

import { LayoutDashboard, Menu as IconeMenu, X } from 'lucide-react'
import Link, { useLinkStatus } from 'next/link'
import { usePathname } from 'next/navigation'
import { Dialog } from 'radix-ui'
import { useState, type ReactNode } from 'react'

import { Botao } from '@/componentes/botao'
import { IconeModulo } from '@/componentes/icone-modulo'
import type { ItemMenu } from '@/lib/auth/navegacao'
import type { Tema } from '@/lib/tema'
import { cn } from '@/lib/utils'

// Sempre aberto a partir de `md`: nunca colapsa nem vira só ícone. Abaixo disso
// vira gaveta, porque 260px fixos não deixam espaço para o conteúdo no celular.

export interface MenuProps {
  grupos: ItemMenu[]
  nome: string
  papel: string
  tema: Tema
  aoSair: () => void
  aoAlternarTema: () => void
}

export function Menu(props: MenuProps) {
  const [aberto, setAberto] = useState(false)

  return (
    <>
      <div className="sticky top-0 h-screen w-[260px] shrink-0 border-r border-linha max-md:hidden print:hidden">
        <Conteudo {...props} />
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
            <Dialog.Overlay className="fixed inset-0 z-40 bg-black/45" />
            <Dialog.Content
              aria-describedby={undefined}
              className="fixed inset-y-0 left-0 z-50 w-[min(300px,85vw)] border-r border-linha shadow-painel outline-none"
            >
              <Dialog.Title className="sr-only">Menu</Dialog.Title>
              <Conteudo
                {...props}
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

function Conteudo({
  grupos,
  nome,
  papel,
  tema,
  aoSair,
  aoAlternarTema,
  aoNavegar,
  fechar,
}: MenuProps & { aoNavegar?: () => void; fechar?: ReactNode }) {
  const caminho = usePathname()

  return (
    <nav aria-label="Navegação principal" className="flex h-full flex-col bg-superficie">
      <div className="flex min-h-16 items-center justify-between gap-2 px-6 py-3">
        <Link href="/" onClick={aoNavegar} className="text-subtitulo text-tinta">
          Paróquia São José
        </Link>
        {fechar}
      </div>

      <ul className="flex-1 overflow-y-auto px-3 pb-3">
        <li>
          <ItemLink
            href="/"
            rotulo="Painel"
            icone={<LayoutDashboard aria-hidden="true" className="size-[18px]" />}
            ativo={caminho === '/'}
            aoNavegar={aoNavegar}
          />
        </li>
        {grupos.map(({ grupo, itens }) => (
          <li key={grupo} className="mt-2">
            {/* Grupo de um item com o mesmo nome só repetiria a palavra. */}
            {itens.length === 1 && itens[0].rotulo === grupo ? null : (
              <p className="px-3 pb-1 pt-1 text-micro text-tinta-sutil">{grupo}</p>
            )}
            <ul>
              {itens.map((modulo) => (
                <li key={modulo.id}>
                  <ItemLink
                    href={modulo.rota}
                    rotulo={modulo.rotulo}
                    icone={<IconeModulo nome={modulo.icone} className="size-[18px]" />}
                    ativo={caminho === modulo.rota || caminho.startsWith(`${modulo.rota}/`)}
                    aoNavegar={aoNavegar}
                  />
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>

      <div className="border-t border-linha px-3 pt-3 pb-2">
        <Link
          href="/conta"
          onClick={aoNavegar}
          aria-current={caminho === '/conta' ? 'page' : undefined}
          className={cn(
            'block rounded-campo px-3 py-1 transition-colors hover:bg-realce',
            caminho === '/conta' && 'bg-realce',
          )}
        >
          <span className="block text-rotulo text-tinta">{nome}</span>
          <span className="block text-micro text-tinta-fraca">{papel}</span>
          <span className="block text-micro text-azul underline">Minha conta</span>
        </Link>
        <div className="flex justify-between">
          <form action={aoAlternarTema}>
            <Botao type="submit" variante="discreto" className="px-3">
              {tema === 'claro' ? 'Usar tema escuro' : 'Usar tema claro'}
            </Botao>
          </form>
          <form action={aoSair}>
            <Botao type="submit" variante="discreto" className="px-3">
              Sair
            </Botao>
          </form>
        </div>
      </div>
    </nav>
  )
}

function ItemLink({
  href,
  rotulo,
  icone,
  ativo,
  aoNavegar,
}: {
  href: string
  rotulo: string
  icone: ReactNode
  ativo: boolean
  aoNavegar?: () => void
}) {
  return (
    <Link
      href={href}
      onClick={aoNavegar}
      aria-current={ativo ? 'page' : undefined}
      className={cn(
        'flex min-h-11 items-center gap-3 rounded-campo px-3 text-apoio transition-colors',
        ativo
          ? 'bg-realce font-medium text-tinta'
          : 'text-tinta-fraca hover:bg-realce hover:text-tinta',
      )}
    >
      <span className={cn('shrink-0', ativo && 'text-azul')}>{icone}</span>
      {rotulo}
      <Abrindo />
    </Link>
  )
}

/** Ponto que acende no clique: a tela demora, a resposta ao clique não. */
function Abrindo() {
  const { pending } = useLinkStatus()
  return (
    <span
      aria-hidden="true"
      className={cn('ml-auto size-2 rounded-full bg-azul', !pending && 'invisible')}
    />
  )
}
