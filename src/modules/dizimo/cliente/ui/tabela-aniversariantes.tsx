import type { ReactNode } from 'react'

import { Cartao } from '@/componentes/cartao'

import type { Aniversariante } from '../../dominio/aniversario'
import { diaEMes } from '../../dominio/data'
import { ContatoDaPessoa } from './contato-da-pessoa'
import { LinkDaLinha } from './link-da-linha'

/** Dia, nome e contato. Os `tbody` vêm de quem usa: um por grupo. */
export function TabelaAniversariantes({ children }: { children: ReactNode }) {
  return (
    <Cartao className="overflow-x-auto p-0">
      <table className="w-full text-left">
        <thead className="bg-rebaixo text-micro text-tinta-fraca">
          <tr>
            <th scope="col" className="w-px px-4 py-3 font-medium">
              Dia
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Nome
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Contato
            </th>
          </tr>
        </thead>
        {children}
      </table>
    </Cartao>
  )
}

export function LinhaAniversariante({ pessoa }: { pessoa: Aniversariante }) {
  return (
    <tr className="border-t border-linha align-top hover:bg-papel">
      <td className="px-4 py-3 text-corpo tabular-nums">
        {diaEMes(pessoa.aniversario.dia, pessoa.aniversario.mes)}
      </td>
      <th scope="row" className="px-4 pb-2 font-normal">
        <LinkDaLinha href={`/dizimo/dizimistas/${pessoa.id}`}>{pessoa.nome}</LinkDaLinha>
        <span className="block text-micro text-tinta-fraca">Código {pessoa.codigo}</span>
      </th>
      <td className="px-4 py-3">
        <ContatoDaPessoa contato={pessoa.contato} observacao={pessoa.observacaoContato} />
      </td>
    </tr>
  )
}
