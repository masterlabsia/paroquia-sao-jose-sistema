import Link from 'next/link'

export interface AbasDoDizimoProps {
  cadastro: boolean
  lotes: boolean
  prestacao: boolean
  acompanhamento: boolean
  completar: boolean
}

/** As telas que a pessoa alcança. No celular viram botões, sem a tela atual. */
export function AbasDoDizimo({
  cadastro,
  lotes,
  prestacao,
  acompanhamento,
  completar,
}: AbasDoDizimoProps) {
  const telas = [
    cadastro && { href: '/dizimo/dizimistas', nome: 'Dizimistas' },
    lotes && { href: '/dizimo/lotes', nome: 'Lotes' },
    prestacao && { href: '/dizimo/prestacao-de-contas', nome: 'Prestação de contas' },
    acompanhamento && { href: '/dizimo/acompanhamento', nome: 'Acompanhamento' },
    completar && { href: '/dizimo/completar', nome: 'Completar cadastro' },
  ].filter((tela) => tela !== false)
  if (telas.length === 0) return null
  return (
    <nav
      aria-label="Telas do dízimo"
      className="flex flex-wrap gap-2 border-linha @3xl:gap-x-7 @3xl:gap-y-0 @3xl:border-b"
    >
      <Link
        href="/dizimo"
        aria-current="page"
        className="-mb-px hidden min-h-11 items-center border-b-2 border-azul text-apoio font-semibold text-tinta @3xl:inline-flex"
      >
        Visão geral
      </Link>
      {telas.map(({ href, nome }) => (
        <Link
          key={href}
          href={href}
          className="inline-flex min-h-11 items-center rounded-campo bg-rebaixo px-3.5 text-apoio text-tinta transition-colors hover:bg-realce @3xl:-mb-px @3xl:rounded-none @3xl:border-b-2 @3xl:border-transparent @3xl:bg-transparent @3xl:px-0 @3xl:text-tinta-fraca @3xl:hover:border-linha-forte @3xl:hover:bg-transparent @3xl:hover:text-tinta"
        >
          {nome}
        </Link>
      ))}
    </nav>
  )
}
