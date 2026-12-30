import Link from 'next/link'

import { nomeDaCompetencia, somarMeses } from '../../dominio/competencia'

const CLASSE =
  'inline-flex min-h-11 items-center rounded-campo px-3 text-rotulo text-azul hover:bg-realce'

export interface PassosDoPeriodoProps {
  /** "Mês", "Semana" ou "Ano": abre os textos dos links, curtos para caber no celular. */
  rotulo: string
  titulo: string
  /** `null`: este é o primeiro, ou o último. */
  anterior: string | null
  seguinte: string | null
}

/** O período fica no endereço: dá para voltar, recarregar e mandar o link. */
export function PassosDoPeriodo({ rotulo, titulo, anterior, seguinte }: PassosDoPeriodoProps) {
  return (
    <nav aria-label={rotulo} className="flex flex-wrap items-center gap-2">
      {anterior ? (
        <Link href={anterior} className={CLASSE}>
          ← {rotulo} anterior
        </Link>
      ) : null}
      <h2 className="min-w-44 text-center text-subtitulo text-tinta max-sm:order-first max-sm:w-full max-sm:text-left">
        {titulo}
      </h2>
      {seguinte ? (
        <Link href={seguinte} className={CLASSE}>
          {rotulo} seguinte →
        </Link>
      ) : null}
    </nav>
  )
}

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
    <PassosDoPeriodo
      rotulo="Mês"
      titulo={nomeDaCompetencia(inicio)}
      anterior={link(-1)}
      seguinte={link(1)}
    />
  )
}
