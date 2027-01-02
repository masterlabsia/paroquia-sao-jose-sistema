import { CabecalhoPagina } from '@/componentes/cabecalho-pagina'
import { Voltar } from '@/componentes/voltar'
import { Acompanhamento } from '@/modules/dizimo/cliente/ui/acompanhamento'
import { consultarAcompanhamento } from '@/modules/dizimo/servidor/acoes/consultar-acompanhamento'

export default async function Pagina({ searchParams }: PageProps<'/dizimo/acompanhamento'>) {
  const lista = await consultarAcompanhamento((await searchParams).pagina)

  return (
    <div className="flex flex-col gap-6">
      <Voltar href="/dizimo" para="Dízimo" />
      <CabecalhoPagina
        titulo="Acompanhamento"
        descricao="Ainda não contribuiu nos últimos três meses. Pode ser doença, luto ou mudança: a lista serve para visitar ou ligar e saber como a pessoa está."
      />
      <Acompanhamento {...lista} />
    </div>
  )
}
