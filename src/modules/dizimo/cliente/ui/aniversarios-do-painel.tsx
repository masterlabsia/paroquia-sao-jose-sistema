import { EstadoVazio } from '@/componentes/estado-vazio'

import type { Aniversariante, GrupoAniversario } from '../../dominio/aniversario'
import { LinhaAniversariante, TabelaAniversariantes } from './tabela-aniversariantes'

const GRUPOS: { grupo: GrupoAniversario; titulo: string }[] = [
  { grupo: 'hoje', titulo: 'Hoje' },
  { grupo: 'semana', titulo: 'Esta semana' },
  { grupo: 'mes', titulo: 'Resto do mês' },
]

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
    <TabelaAniversariantes>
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
            <LinhaAniversariante key={pessoa.id} pessoa={pessoa} />
          ))}
        </tbody>
      ))}
    </TabelaAniversariantes>
  )
}
