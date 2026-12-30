import { Cartao } from '@/componentes/cartao'
import { LinkBotao } from '@/componentes/link-botao'
import { Valor } from '@/componentes/valor'

import { formatarData, nomeDoDia, type DataIso } from '../../dominio/data'
import { ROTULO_ORIGEM, type ResumoLote } from '../../dominio/mesa'
import { somarLotes } from '../../dominio/periodo'
import { diasDaSecretaria } from '../../dominio/secretaria'
import { LinkDaLinha } from './link-da-linha'
import { SituacaoDoLote } from './lista-lotes'

export interface DiasDaSecretariaProps {
  segunda: DataIso
  hoje: DataIso
  /** Os do período, de qualquer origem. */
  lotes: readonly ResumoLote[]
  /** Só a Pastoral abre, a partir do papel da Secretaria. */
  abre: boolean
}

/** DIZ-002-R08. Informação, e não cobrança: um dia pode não ter tido contribuição. */
export function DiasDaSecretaria({ segunda, hoje, lotes, abre }: DiasDaSecretariaProps) {
  const dias = diasDaSecretaria(segunda, lotes)
  const todos = dias.flatMap((dia) => dia.lotes)
  return (
    <section aria-labelledby="lotes-secretaria" className="flex flex-col gap-3">
      <h3 id="lotes-secretaria" className="text-subtitulo text-tinta">
        {ROTULO_ORIGEM.secretaria}
      </h3>
      <Cartao className="p-0">
        <ul className="divide-y divide-linha">
          {dias.map(({ data, lotes: doDia }) => (
            <li
              key={data}
              className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3"
            >
              <p className="text-corpo text-tinta">
                {nomeDoDia(data)}, {formatarData(data)}
                {doDia.length === 0 ? ': nenhum lote' : null}
              </p>
              {doDia.length > 0 ? (
                <ul className="flex flex-col gap-1 max-sm:w-full">
                  {doDia.map((lote) => (
                    <li
                      key={lote.id}
                      className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1 text-corpo max-sm:justify-between"
                    >
                      <LinkDaLinha href={`/dizimo/lotes/${lote.id}`}>Ver lote</LinkDaLinha>
                      <SituacaoDoLote {...lote} />
                      <Valor>{lote.total}</Valor>
                    </li>
                  ))}
                </ul>
              ) : abre && data <= hoje ? (
                <LinkBotao
                  variante="secundario"
                  href={`/dizimo/lotes/novo?${new URLSearchParams({ origem: 'secretaria', data })}`}
                  // Sem isto, cada linha à vista carregaria a página dela.
                  prefetch={false}
                >
                  Abrir lote deste dia
                </LinkBotao>
              ) : null}
            </li>
          ))}
        </ul>
        <p className="flex justify-between gap-4 border-t border-linha-forte px-4 py-3 text-corpo font-semibold">
          <span className="text-micro font-normal text-tinta-fraca">
            {todos.length} {todos.length === 1 ? 'lote' : 'lotes'}
          </span>
          <Valor>{somarLotes(todos).total}</Valor>
        </p>
      </Cartao>
    </section>
  )
}
