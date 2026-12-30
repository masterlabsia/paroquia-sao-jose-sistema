import { CabecalhoPagina } from '@/componentes/cabecalho-pagina'
import { Voltar } from '@/componentes/voltar'
import { AbrirLote } from '@/modules/dizimo/cliente/ui/abrir-lote'
import { consultarAbertura } from '@/modules/dizimo/servidor/acoes/consultar-lotes'
import { abrirLote } from '@/modules/dizimo/servidor/acoes/operar-lote'

export default async function Pagina({ searchParams }: PageProps<'/dizimo/lotes/novo'>) {
  const abertura = await consultarAbertura(await searchParams)

  return (
    <div className="flex flex-col gap-6">
      <Voltar href="/dizimo/lotes" para="Lotes" />
      <CabecalhoPagina
        titulo="Abrir lote"
        descricao="Os dois computadores usam o mesmo lote. Se o outro já abriu o desta missa, você entra nele."
      />
      <AbrirLote {...abertura} aoAbrir={abrirLote} />
    </div>
  )
}
