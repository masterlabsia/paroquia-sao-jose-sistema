import Link from 'next/link'

import { Cartao } from '@/componentes/cartao'
import { ROTULO_PAPEL, type PapelSistema } from '@/lib/auth/papeis'

import type { UsuarioComAcesso } from '../../dominio/acesso'

function papeisDe(usuario: UsuarioComAcesso): string {
  const aprovados = usuario.vinculos.filter((v) => v.status === 'aprovado')
  return aprovados.map((v) => ROTULO_PAPEL[v.papel as PapelSistema]).join(', ') || 'Sem papel'
}

export function TabelaUsuarios({ usuarios }: { usuarios: UsuarioComAcesso[] }) {
  return (
    <Cartao className="overflow-x-auto p-0">
      <table className="w-full text-left">
        <thead className="bg-rebaixo text-micro text-tinta-fraca">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">
              Pessoa
            </th>
            <th scope="col" className="px-4 py-3 font-medium max-md:hidden">
              Papéis
            </th>
            <th scope="col" className="px-4 py-3 text-right font-medium">
              Ação
            </th>
          </tr>
        </thead>
        <tbody>
          {usuarios.map((usuario) => (
            <tr key={usuario.id} className="border-t border-linha hover:bg-papel">
              <th scope="row" className="px-4 py-3 font-normal">
                <span className="block text-corpo text-tinta">{usuario.nome}</span>
                <span className="block text-micro break-all text-tinta-fraca">{usuario.email}</span>
                <span className="block text-micro text-tinta-fraca md:hidden">
                  {papeisDe(usuario)}
                </span>
              </th>
              <td className="px-4 py-3 text-apoio text-tinta-fraca max-md:hidden">
                {papeisDe(usuario)}
              </td>
              <td className="px-4 py-3 text-right">
                <Link
                  href={`/admin/usuarios/${usuario.id}`}
                  className="inline-flex min-h-11 items-center text-rotulo whitespace-nowrap text-azul underline underline-offset-4"
                >
                  Ver acesso<span className="sr-only"> de {usuario.nome}</span>
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="border-t border-linha px-4 py-3 text-micro text-tinta-fraca">
        {usuarios.length} {usuarios.length === 1 ? 'pessoa' : 'pessoas'} com conta
      </p>
    </Cartao>
  )
}
