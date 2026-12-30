import { CabecalhoPagina } from '@/componentes/cabecalho-pagina'
import { Voltar } from '@/componentes/voltar'
import { PrestacaoDeContas } from '@/modules/dizimo/cliente/ui/prestacao-de-contas'
import { consultarPrestacao } from '@/modules/dizimo/servidor/acoes/consultar-lotes'
import { emitirRecibo } from '@/modules/dizimo/servidor/acoes/emitir-recibo'

export default async function Pagina({ searchParams }: PageProps<'/dizimo/prestacao-de-contas'>) {
  const prestacao = await consultarPrestacao(await searchParams)

  return (
    <div className="flex flex-col gap-6">
      <Voltar href="/dizimo" para="Dízimo" />
      <CabecalhoPagina
        titulo="Prestação de contas"
        descricao="A soma dos lotes com data no período, sem as contribuições estornadas."
      />
      <PrestacaoDeContas {...prestacao} aoEmitir={emitirRecibo} />
    </div>
  )
}
