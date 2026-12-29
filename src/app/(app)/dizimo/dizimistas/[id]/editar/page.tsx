import { notFound } from 'next/navigation'

import { CabecalhoPagina } from '@/componentes/cabecalho-pagina'
import { Voltar } from '@/componentes/voltar'
import { FormularioDizimista } from '@/modules/dizimo/cliente/ui/formulario-dizimista'
import { buscarParecidos } from '@/modules/dizimo/servidor/acoes/buscar-dizimistas'
import { consultarCep } from '@/modules/dizimo/servidor/acoes/consultar-cep'
import { consultarParaEditar } from '@/modules/dizimo/servidor/acoes/consultar-dizimistas'
import { atualizarDizimista } from '@/modules/dizimo/servidor/acoes/gravar-dizimista'

export default async function Pagina({ params }: PageProps<'/dizimo/dizimistas/[id]/editar'>) {
  const { id } = await params
  const dizimista = await consultarParaEditar(id)
  if (!dizimista) notFound()

  return (
    <div className="flex flex-col gap-6">
      <Voltar href={`/dizimo/dizimistas/${id}`} para="a ficha" />
      <CabecalhoPagina
        titulo={`Editar ${dizimista.nome}`}
        descricao={`Código ${dizimista.codigo}. O código não muda.`}
      />
      <FormularioDizimista
        dizimista={dizimista}
        aoSalvar={atualizarDizimista.bind(null, id)}
        aoBuscarParecidos={buscarParecidos}
        aoConsultarCep={consultarCep}
      />
    </div>
  )
}
