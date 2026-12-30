import Link from 'next/link'

import { nomeDaCompetencia, somarMeses } from '../../dominio/competencia'

const CLASSE =
  'inline-flex min-h-11 items-center rounded-campo px-3 text-rotulo text-azul hover:bg-realce'

/** O mês fica no endereço: dá para voltar, recarregar e mandar o link. */
export function SeletorDeMes({
  inicio,
  base,
  filtros = {},
}: {
  inicio: string
  base: string
  /** Os outros parâmetros do endereço, que continuam ao trocar de mês. */
  filtros?: Record<string, string>
}) {
  const link = (meses: number) =>
    `${base}?${new URLSearchParams({ mes: somarMeses(inicio, meses).slice(0, 7), ...filtros })}`
  return (
    <nav aria-label="Mês" className="flex flex-wrap items-center gap-2">
      <Link href={link(-1)} className={CLASSE}>
        ← Mês anterior
      </Link>
      <h2 className="min-w-44 text-center text-subtitulo text-tinta max-sm:order-first max-sm:w-full max-sm:text-left">
        {nomeDaCompetencia(inicio)}
      </h2>
      <Link href={link(1)} className={CLASSE}>
        Mês seguinte →
      </Link>
    </nav>
  )
}
