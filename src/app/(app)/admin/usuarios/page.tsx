import { CabecalhoPagina } from '@/componentes/cabecalho-pagina'
import { Voltar } from '@/componentes/voltar'
import { exigirPapel } from '@/lib/auth/guards'
import { FilaPedidos } from '@/modules/admin/cliente/ui/fila-pedidos'
import { TabelaUsuarios } from '@/modules/admin/cliente/ui/tabela-usuarios'
import { decidirPedido } from '@/modules/admin/servidor/acoes/alterar-acesso'
import { consultarUsuarios } from '@/modules/admin/servidor/acoes/consultar-usuarios'

import { TELAS_POR_PAPEL } from './telas'

export default async function Pagina() {
  await exigirPapel('paroco', 'admin')
  const { usuarios, operador } = await consultarUsuarios()

  return (
    <div className="flex flex-col gap-6">
      <Voltar href="/admin" para="Administração" />
      <CabecalhoPagina
        titulo="Usuários e acessos"
        descricao="Quem tem conta e o que cada pessoa pode ver. A administração pede, o pároco aprova."
      />
      <FilaPedidos
        usuarios={usuarios}
        nomes={Object.fromEntries(usuarios.map((u) => [u.id, u.nome]))}
        operador={operador}
        telas={TELAS_POR_PAPEL}
        aoDecidir={decidirPedido}
      />
      <TabelaUsuarios usuarios={usuarios} />
    </div>
  )
}
