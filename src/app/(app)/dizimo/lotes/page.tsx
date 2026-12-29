import { CabecalhoPagina } from '@/componentes/cabecalho-pagina'
import { EstadoVazio } from '@/componentes/estado-vazio'
import { LinkBotao } from '@/componentes/link-botao'
import { Voltar } from '@/componentes/voltar'
import { ListaLotes } from '@/modules/dizimo/cliente/ui/lista-lotes'
import { SeletorDeMes } from '@/modules/dizimo/cliente/ui/seletor-de-mes'
import { consultarLotes } from '@/modules/dizimo/servidor/acoes/consultar-lotes'

export default async function Pagina({ searchParams }: PageProps<'/dizimo/lotes'>) {
  const { mes } = await searchParams
  const { inicio, opera, lotes } = await consultarLotes(mes)

  return (
    <div className="flex flex-col gap-6">
      <Voltar href="/dizimo" para="Dízimo" />
      <CabecalhoPagina
        titulo="Lotes"
        descricao="Cada missa tem um lote, com o que foi registrado e o que foi contado."
        acao={opera ? <LinkBotao href="/dizimo/lotes/novo">Abrir lote</LinkBotao> : null}
      />
      <SeletorDeMes inicio={inicio} base="/dizimo/lotes" />
      {lotes.length > 0 ? (
        <ListaLotes lotes={lotes} />
      ) : (
        <EstadoVazio titulo="Nenhum lote neste mês">
          {opera
            ? 'Quando a mesa começar, use "Abrir lote", no alto da tela.'
            : 'Os lotes abertos pela Pastoral do Dízimo aparecem aqui.'}
        </EstadoVazio>
      )}
    </div>
  )
}
