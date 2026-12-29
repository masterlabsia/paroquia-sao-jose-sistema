import { CabecalhoPagina } from '@/componentes/cabecalho-pagina'
import { Voltar } from '@/componentes/voltar'
import { ehUuid } from '@/lib/uuid'
import { FormularioDizimista } from '@/modules/dizimo/cliente/ui/formulario-dizimista'
import { buscarParecidos } from '@/modules/dizimo/servidor/acoes/buscar-dizimistas'
import { consultarCep } from '@/modules/dizimo/servidor/acoes/consultar-cep'
import { exigirEscritaDeCadastro } from '@/modules/dizimo/servidor/acoes/consultar-dizimistas'
import { inscreverDizimista } from '@/modules/dizimo/servidor/acoes/gravar-dizimista'

export default async function Pagina({ searchParams }: PageProps<'/dizimo/dizimistas/novo'>) {
  await exigirEscritaDeCadastro()
  const { lote } = await searchParams
  const daMesa = ehUuid(lote) ? lote : undefined

  return (
    <div className="flex flex-col gap-6">
      {daMesa ? (
        <Voltar href={`/dizimo/lotes/${daMesa}`} para="o lote" />
      ) : (
        <Voltar href="/dizimo/dizimistas" para="Dizimistas" />
      )}
      <CabecalhoPagina
        titulo="Inscrever dizimista"
        descricao="O código é gerado pelo sistema quando você salva."
      />
      <FormularioDizimista
        lote={daMesa}
        aoSalvar={inscreverDizimista}
        aoBuscarParecidos={buscarParecidos}
        aoConsultarCep={consultarCep}
      />
    </div>
  )
}
