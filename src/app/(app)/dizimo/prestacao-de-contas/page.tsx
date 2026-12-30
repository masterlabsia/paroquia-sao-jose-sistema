import { CabecalhoPagina } from '@/componentes/cabecalho-pagina'
import { EstadoVazio } from '@/componentes/estado-vazio'
import { Voltar } from '@/componentes/voltar'
import { ListaLotes } from '@/modules/dizimo/cliente/ui/lista-lotes'
import { SeletorDeMes } from '@/modules/dizimo/cliente/ui/seletor-de-mes'
import { TotaisDoPeriodo } from '@/modules/dizimo/cliente/ui/totais-do-periodo'
import { consultarPrestacao } from '@/modules/dizimo/servidor/acoes/consultar-lotes'

export default async function Pagina({ searchParams }: PageProps<'/dizimo/prestacao-de-contas'>) {
  const { mes } = await searchParams
  const { inicio, lotes, totais } = await consultarPrestacao(mes)

  return (
    <div className="flex flex-col gap-6">
      <Voltar href="/dizimo" para="Dízimo" />
      <CabecalhoPagina
        titulo="Prestação de contas"
        descricao="A soma dos lotes com data no período, sem as contribuições estornadas."
      />
      <SeletorDeMes inicio={inicio} base="/dizimo/prestacao-de-contas" />
      {lotes.length > 0 ? (
        <>
          <TotaisDoPeriodo {...totais} />
          <ListaLotes lotes={lotes} />
        </>
      ) : (
        <EstadoVazio titulo="Nenhum lote neste mês">
          O total aparece quando a Pastoral do Dízimo abrir o primeiro lote do mês.
        </EstadoVazio>
      )}
    </div>
  )
}
