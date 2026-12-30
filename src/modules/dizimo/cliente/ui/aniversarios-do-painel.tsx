import Link from 'next/link'

import { Cartao } from '@/componentes/cartao'
import { EstadoVazio } from '@/componentes/estado-vazio'

import type { Aniversariante, GrupoAniversario } from '../../dominio/aniversario'
import { ContatoDaPessoa } from './contato-da-pessoa'

const GRUPOS: { grupo: GrupoAniversario; titulo: string }[] = [
  { grupo: 'hoje', titulo: 'Hoje' },
  { grupo: 'semana', titulo: 'Esta semana' },
  { grupo: 'mes', titulo: 'Resto do mês' },
]

const dois = (n: number) => String(n).padStart(2, '0')

export function AniversariosDoPainel({
  grupos,
}: {
  grupos: Record<GrupoAniversario, Aniversariante[]>
}) {
  const cheios = GRUPOS.filter(({ grupo }) => grupos[grupo].length > 0)
  if (cheios.length === 0) {
    return (
      <EstadoVazio titulo="Nenhum aniversário neste mês">
        Aqui aparecem os dizimistas ativos que têm dia e mês de nascimento no cadastro.
      </EstadoVazio>
    )
  }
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
        {cheios.map(({ grupo, titulo }) => (
          <tbody key={grupo} aria-labelledby={`aniversarios-${grupo}`}>
            <tr className="border-t border-linha-forte">
              <th
                id={`aniversarios-${grupo}`}
                scope="rowgroup"
                colSpan={3}
                className="px-4 pt-4 pb-2 text-apoio font-semibold text-tinta"
              >
                {titulo} ({grupos[grupo].length})
              </th>
            </tr>
            {grupos[grupo].map((pessoa) => (
              <tr key={pessoa.id} className="border-t border-linha align-top hover:bg-papel">
                <td className="px-4 py-3 text-corpo tabular-nums">
                  {dois(pessoa.aniversario.dia)}/{dois(pessoa.aniversario.mes)}
                </td>
                <th scope="row" className="px-4 pb-2 font-normal">
                  <Link
                    href={`/dizimo/dizimistas/${pessoa.id}`}
                    prefetch={false}
                    className="inline-flex min-h-11 items-center text-corpo font-medium text-azul underline-offset-4 hover:underline"
                  >
                    {pessoa.nome}
                  </Link>
                  <span className="block text-micro text-tinta-fraca">Código {pessoa.codigo}</span>
                </th>
                <td className="px-4 py-3">
                  <ContatoDaPessoa contato={pessoa.contato} observacao={pessoa.observacaoContato} />
                </td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </Cartao>
  )
}
