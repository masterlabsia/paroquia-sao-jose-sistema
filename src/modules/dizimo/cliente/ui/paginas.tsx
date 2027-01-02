import { LinkBotao } from '@/componentes/link-botao'

export interface PaginasProps {
  /** "12 cadastros". */
  quantos: string
  pagina: number
  paginas: number
  endereco: (pagina: number) => string
}

/** O rodapé de uma lista longa: quantos são, e as páginas se houver mais de uma. */
export function Paginas({ quantos, pagina, paginas, endereco }: PaginasProps) {
  return (
    <nav
      aria-label="Páginas"
      className="flex flex-wrap items-center justify-between gap-3 border-t border-linha-forte px-4 py-3"
    >
      <p className="text-micro text-tinta-fraca">
        {quantos}
        {paginas > 1 ? `, página ${pagina} de ${paginas}` : null}
      </p>
      {paginas > 1 ? (
        <span className="flex flex-wrap gap-3">
          {pagina > 1 ? (
            <LinkBotao variante="secundario" href={endereco(pagina - 1)}>
              Página anterior
            </LinkBotao>
          ) : null}
          {pagina < paginas ? (
            <LinkBotao variante="secundario" href={endereco(pagina + 1)}>
              Página seguinte
            </LinkBotao>
          ) : null}
        </span>
      ) : null}
    </nav>
  )
}
