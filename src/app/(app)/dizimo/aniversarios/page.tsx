import { CabecalhoPagina } from '@/componentes/cabecalho-pagina'
import { Voltar } from '@/componentes/voltar'
import { CartoesDoMes } from '@/modules/dizimo/cliente/ui/cartoes-do-mes'
import { consultarAniversariosDoMes } from '@/modules/dizimo/servidor/acoes/consultar-aniversarios'
import { assinarCartoes, desfazerCartao } from '@/modules/dizimo/servidor/acoes/marcar-cartao'

export default async function Pagina({ searchParams }: PageProps<'/dizimo/aniversarios'>) {
  const lista = await consultarAniversariosDoMes(await searchParams)

  return (
    <div className="flex flex-col gap-6">
      <Voltar href="/dizimo" para="Dízimo" />
      <CabecalhoPagina
        titulo="Aniversários do mês"
        descricao="Quem faz aniversário e em que ponto está o cartão de cada um, em ordem de código."
      />
      <CartoesDoMes {...lista} aoAssinar={assinarCartoes} aoDesfazer={desfazerCartao} />
    </div>
  )
}
