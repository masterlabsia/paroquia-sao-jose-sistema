import Link from 'next/link'

import { CabecalhoPagina } from '@/componentes/cabecalho-pagina'
import { exigirPapel } from '@/lib/auth/guards'
import { temAlgumPapel } from '@/lib/auth/papeis'
import { MODULOS } from '@/modules/registro'

import { EmConstrucao } from '../em-construcao'

export default async function Pagina() {
  // Primeira linha de toda rota e de toda server action, mesmo com RLS cobrindo.
  const papeis = await exigirPapel('paroco', 'conselho_economico', 'admin')

  // O Conselho entra aqui só pela auditoria (PRD §6): gestão de usuários é X
  // para ele, e a tela de auditoria ainda não existe.
  if (!temAlgumPapel(papeis, ['paroco', 'admin'])) return <EmConstrucao modulo="admin" />

  const modulo = MODULOS.find((m) => m.id === 'admin')!
  return (
    <div className="flex flex-col gap-6">
      <CabecalhoPagina titulo={modulo.rotulo} descricao={modulo.descricao} />
      <Link
        href="/admin/usuarios"
        className="max-w-[560px] rounded-cartao border border-linha bg-superficie p-5 shadow-cartao transition-colors hover:border-linha-forte"
      >
        <span className="block text-subtitulo text-tinta">Usuários e acessos</span>
        <span className="mt-1 block text-apoio text-tinta-fraca">
          Escolha o que cada pessoa pode ver e acompanhe os pedidos de aprovação.
        </span>
      </Link>
    </div>
  )
}
