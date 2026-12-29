import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'

/** Destino fixo, não o histórico: quem chegou por link também precisa voltar. */
export function Voltar({ href, para }: { href: string; para: string }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center gap-2 self-start text-rotulo text-azul hover:underline"
    >
      <ArrowLeft aria-hidden="true" className="size-4" />
      Voltar para {para}
    </Link>
  )
}
