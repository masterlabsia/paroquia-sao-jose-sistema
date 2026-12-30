import { ChevronRight } from 'lucide-react'
import Link from 'next/link'

/** Leva à tela que mostra o resto do que o bloco resume. */
export function LinkDeIr({ href, children }: { href: string; children: string }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center gap-1 text-apoio font-semibold text-azul underline-offset-4 hover:underline"
    >
      {children}
      <ChevronRight aria-hidden="true" className="size-[18px] shrink-0" />
    </Link>
  )
}
