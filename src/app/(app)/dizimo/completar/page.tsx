import { CabecalhoPagina } from '@/componentes/cabecalho-pagina'
import { Voltar } from '@/componentes/voltar'
import { CadastrosACompletar } from '@/modules/dizimo/cliente/ui/cadastros-a-completar'
import { consultarACompletar } from '@/modules/dizimo/servidor/acoes/consultar-completar'

export default async function Pagina({ searchParams }: PageProps<'/dizimo/completar'>) {
  const lista = await consultarACompletar(await searchParams)

  return (
    <div className="flex flex-col gap-6">
      <Voltar href="/dizimo" para="Dízimo" />
      <CabecalhoPagina
        titulo="Completar cadastro"
        descricao="Dizimistas ativos sem uma informação que o sistema usa. Abra o nome para completar."
      />
      <CadastrosACompletar {...lista} />
    </div>
  )
}
