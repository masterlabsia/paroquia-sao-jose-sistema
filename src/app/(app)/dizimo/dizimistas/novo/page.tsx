import { CabecalhoPagina } from '@/componentes/cabecalho-pagina'
import { Voltar } from '@/componentes/voltar'
import { FormularioDizimista } from '@/modules/dizimo/cliente/ui/formulario-dizimista'
import { buscarParecidos } from '@/modules/dizimo/servidor/acoes/buscar-dizimistas'
import { consultarCep } from '@/modules/dizimo/servidor/acoes/consultar-cep'
import { exigirEscritaDeCadastro } from '@/modules/dizimo/servidor/acoes/consultar-dizimistas'
import { inscreverDizimista } from '@/modules/dizimo/servidor/acoes/gravar-dizimista'

export default async function Pagina() {
  await exigirEscritaDeCadastro()

  return (
    <div className="flex flex-col gap-6">
      <Voltar href="/dizimo/dizimistas" para="Dizimistas" />
      <CabecalhoPagina
        titulo="Inscrever dizimista"
        descricao="O código é gerado pelo sistema quando você salva."
      />
      <FormularioDizimista
        aoSalvar={inscreverDizimista}
        aoBuscarParecidos={buscarParecidos}
        aoConsultarCep={consultarCep}
      />
    </div>
  )
}
