import Link from 'next/link'
import type { ReactNode } from 'react'

/** O link da primeira célula, que abre o registro da linha. */
export function LinkDaLinha({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      // Sem isto, cada linha à vista carregaria a página dela.
      prefetch={false}
      className="inline-flex min-h-11 items-center text-corpo font-medium text-azul underline-offset-4 hover:underline"
    >
      {children}
    </Link>
  )
}
