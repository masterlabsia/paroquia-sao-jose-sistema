import { Cartao } from '@/componentes/cartao'
import { LinkBotao } from '@/componentes/link-botao'

import { formatarData } from '../../dominio/data'
import { fraseSemLote, type Missa } from '../../dominio/missa'

export interface MissasSemLoteProps {
  missas: Missa[]
  /** Só a Pastoral abre lote de missa. */
  abre: boolean
}

/** DIZ-001-R12. Informação, e não cobrança: sem alerta e sem pedir motivo. */
export function MissasSemLote({ missas, abre }: MissasSemLoteProps) {
  if (missas.length === 0) return null
  return (
    <section aria-labelledby="missas-sem-lote" className="flex flex-col gap-3">
      <div>
        <h2 id="missas-sem-lote" className="text-subtitulo text-tinta">
          Missas sem lote ({missas.length})
        </h2>
        <p className="mt-1 text-apoio text-tinta-fraca">
          Dos últimos 7 dias. Pode ser que ninguém tenha contribuído.
        </p>
      </div>
      <Cartao className="p-0">
        <ul className="divide-y divide-linha">
          {missas.map((missa) => (
            <li
              key={`${missa.data} ${missa.horario}`}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div>
                <p className="text-corpo text-tinta">{fraseSemLote(missa)}</p>
                <p className="text-micro text-tinta-fraca">{formatarData(missa.data)}</p>
              </div>
              {abre ? (
                <LinkBotao
                  variante="secundario"
                  href={`/dizimo/lotes/novo?${new URLSearchParams({ ...missa })}`}
                  // Sem isto, cada linha à vista carregaria a página dela.
                  prefetch={false}
                >
                  Abrir lote
                </LinkBotao>
              ) : null}
            </li>
          ))}
        </ul>
      </Cartao>
    </section>
  )
}
