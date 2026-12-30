import { Cartao } from '@/componentes/cartao'
import { Pilula } from '@/componentes/pilula'
import { Valor } from '@/componentes/valor'

import {
  diaDoLote,
  nomeDoLote,
  ROTULO_SITUACAO,
  SEM_CONFERENCIA,
  type ResumoLote,
} from '../../dominio/mesa'
import { LinkDaLinha } from './link-da-linha'

function Situacao({ situacao, semConferencia }: ResumoLote) {
  return (
    <span className="flex flex-wrap gap-2">
      <Pilula>{ROTULO_SITUACAO[situacao]}</Pilula>
      {semConferencia ? <Pilula>{SEM_CONFERENCIA}</Pilula> : null}
    </span>
  )
}

export function ListaLotes({ lotes }: { lotes: ResumoLote[] }) {
  // Em centavos: em ponto flutuante a soma pode sair um centavo errada.
  const total = lotes.reduce((soma, { total }) => soma + Math.round(total * 100), 0) / 100
  return (
    <Cartao className="overflow-x-auto p-0">
      <table className="w-full text-left">
        <thead className="bg-rebaixo text-micro text-tinta-fraca">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">
              Lote
            </th>
            <th scope="col" className="px-4 py-3 font-medium max-md:hidden">
              Situação
            </th>
            <th scope="col" className="px-4 py-3 text-right font-medium max-md:hidden">
              Contribuições
            </th>
            <th scope="col" className="px-4 py-3 text-right font-medium">
              Total
            </th>
          </tr>
        </thead>
        <tbody>
          {lotes.map((lote) => (
            <tr key={lote.id} className="border-t border-linha hover:bg-papel">
              <th scope="row" className="px-4 py-2 font-normal">
                <LinkDaLinha href={`/dizimo/lotes/${lote.id}`}>{nomeDoLote(lote)}</LinkDaLinha>
                <span className="block text-micro text-tinta-fraca">{diaDoLote(lote)}</span>
                <span className="mt-1 block md:hidden">
                  <Situacao {...lote} />
                </span>
              </th>
              <td className="px-4 py-3 max-md:hidden">
                <Situacao {...lote} />
              </td>
              <td className="px-4 py-3 text-right text-corpo tabular-nums max-md:hidden">
                {lote.contribuicoes}
              </td>
              <td className="px-4 py-3 text-right text-corpo">
                <Valor>{lote.total}</Valor>
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-linha-forte">
            <td className="px-4 py-3 text-micro text-tinta-fraca">
              {lotes.length} {lotes.length === 1 ? 'lote' : 'lotes'}
            </td>
            {/* No celular estas duas colunas somem: `colSpan` criaria uma vazia. */}
            <td colSpan={2} className="max-md:hidden" />
            <td className="px-4 py-3 text-right text-corpo font-semibold">
              <Valor>{total}</Valor>
            </td>
          </tr>
        </tfoot>
      </table>
    </Cartao>
  )
}
