import { CabecalhoPagina } from '@/componentes/cabecalho-pagina'
import { LinkBotao } from '@/componentes/link-botao'
import { Voltar } from '@/componentes/voltar'
import { ListaDizimistas } from '@/modules/dizimo/cliente/ui/lista-dizimistas'
import { buscarDizimistas } from '@/modules/dizimo/servidor/acoes/buscar-dizimistas'
import { consultarDizimistas } from '@/modules/dizimo/servidor/acoes/consultar-dizimistas'

export default async function Pagina() {
  const { itens, total, escreve } = await consultarDizimistas()

  return (
    <div className="flex flex-col gap-6">
      <Voltar href="/dizimo" para="Dízimo" />
      <CabecalhoPagina
        titulo="Dizimistas"
        descricao="O nome pode repetir. O código é único e identifica a pessoa."
        acao={
          escreve ? <LinkBotao href="/dizimo/dizimistas/novo">Inscrever dizimista</LinkBotao> : null
        }
      />
      <ListaDizimistas inicial={{ itens, total }} escreve={escreve} aoBuscar={buscarDizimistas} />
    </div>
  )
}
