import { Cartao } from '@/componentes/cartao'
import { Valor } from '@/componentes/valor'

import { PRIMEIRO_ANO, type MesDoAno } from '../../dominio/resumo'
import { PassosDoPeriodo } from './seletor-de-mes'

export interface ResumoDoConselhoProps {
  ano: number
  meses: readonly MesDoAno[]
  /** O ano de hoje: não há seguinte. */
  ultimo: boolean
}

/** Só totais: sem lote, forma, nome ou código (DIZ-002-R06). */
export function ResumoDoConselho({ ano, meses, ultimo }: ResumoDoConselhoProps) {
  return (
    <div className="flex flex-col gap-4">
      <PassosDoPeriodo
        rotulo="Ano"
        titulo={String(ano)}
        anterior={ano > PRIMEIRO_ANO ? `/dizimo?ano=${ano - 1}` : null}
        seguinte={ultimo ? null : `/dizimo?ano=${ano + 1}`}
      />
      <Cartao variante="bloco" className="max-w-[680px] overflow-x-auto px-5 py-1">
        <table className="w-full text-left">
          <thead className="text-micro text-tinta-fraca">
            <tr>
              <th scope="col" className="py-3 font-medium">
                Mês
              </th>
              <th scope="col" className="py-3 text-right font-medium">
                Contribuintes
              </th>
              <th scope="col" className="py-3 text-right font-medium">
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {/* O mês atual em cima, que é o que se procura. */}
            {meses.toReversed().map(({ mes, nome, emAndamento, soma }) => (
              <tr key={mes} className="border-t border-linha">
                <th scope="row" className="py-3 text-corpo font-normal text-tinta">
                  <span className="block font-medium">
                    {nome[0]!.toUpperCase() + nome.slice(1)}
                  </span>
                  {emAndamento ? (
                    <span className="block text-micro text-tinta-fraca">mês em andamento</span>
                  ) : null}
                </th>
                {soma ? (
                  <>
                    <td className="py-3 text-right text-corpo tabular-nums">
                      {soma.contribuintes ?? 'menos de 5'}
                    </td>
                    <td className="py-3 text-right text-corpo">
                      <Valor>{soma.total}</Valor>
                    </td>
                  </>
                ) : (
                  <td colSpan={2} className="py-3 text-right text-apoio text-tinta-fraca">
                    Sem lotes
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </Cartao>
    </div>
  )
}
