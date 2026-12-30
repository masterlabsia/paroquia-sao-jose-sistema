import { notFound } from 'next/navigation'

import { CabecalhoPagina } from '@/componentes/cabecalho-pagina'
import { Voltar } from '@/componentes/voltar'
import { exigirPapel } from '@/lib/auth/guards'
import { EditorAcesso } from '@/modules/admin/cliente/ui/editor-acesso'
import { FilaPedidos } from '@/modules/admin/cliente/ui/fila-pedidos'
import {
  aprovarComAutorizacao,
  decidirPedido,
  pedirPapeis,
  retirarPapeis,
} from '@/modules/admin/servidor/acoes/alterar-acesso'
import { consultarUsuarios } from '@/modules/admin/servidor/acoes/consultar-usuarios'

import { TELAS_POR_PAPEL } from '../telas'

export default async function Pagina({ params }: PageProps<'/admin/usuarios/[id]'>) {
  await exigirPapel('paroco', 'admin')
  const { id } = await params
  const { usuarios, operador } = await consultarUsuarios()
  const usuario = usuarios.find((u) => u.id === id)
  if (!usuario) notFound()
  const nomes = Object.fromEntries(usuarios.map((u) => [u.id, u.nome]))

  return (
    <div className="flex flex-col gap-6">
      <Voltar href="/admin/usuarios" para="Usuários e acessos" />
      <CabecalhoPagina titulo={usuario.nome} descricao={usuario.email} />
      <FilaPedidos
        usuarios={[usuario]}
        nomes={nomes}
        operador={operador}
        telas={TELAS_POR_PAPEL}
        aoDecidir={decidirPedido}
        aoAprovarComAutorizacao={aprovarComAutorizacao}
      />
      <EditorAcesso
        usuario={usuario}
        operador={operador}
        nomesDasContas={nomes}
        telas={TELAS_POR_PAPEL}
        aoPedir={pedirPapeis}
        aoRetirar={retirarPapeis}
        aoAprovarComAutorizacao={aprovarComAutorizacao}
      />
    </div>
  )
}
