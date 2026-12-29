import { CabecalhoPagina } from '@/componentes/cabecalho-pagina'
import { Pilula } from '@/componentes/pilula'
import { Voltar } from '@/componentes/voltar'
import { EscolhaPapel } from '@/modules/dizimo/cliente/ui/escolha-papel'
import { FolhaRecibo } from '@/modules/dizimo/cliente/ui/folha-recibo'
import { SegundaVia } from '@/modules/dizimo/cliente/ui/segunda-via'
import { consultarRecibo } from '@/modules/dizimo/servidor/acoes/consultar-recibo'
import { emitirSegundaVia } from '@/modules/dizimo/servidor/acoes/emitir-recibo'

export default async function Pagina({ params }: PageProps<'/dizimo/recibos/[id]'>) {
  const { id } = await params
  const { recibo, papel } = await consultarRecibo(id)

  return (
    <div className="flex flex-col gap-6 print:block">
      <div className="flex flex-col gap-6 print:hidden">
        {recibo.lote ? (
          <Voltar href={`/dizimo/lotes/${recibo.lote}`} para="o lote" />
        ) : (
          <Voltar href="/dizimo" para="Dízimo" />
        )}
        <CabecalhoPagina
          titulo={`Recibo nº ${recibo.numero}`}
          descricao={
            recibo.cancelado ? (
              <span className="flex flex-wrap items-center gap-2">
                <Pilula>Cancelado</Pilula> Uma contribuição deste recibo foi estornada. Se houve
                correção, o registro novo tem recibo próprio.
              </span>
            ) : (
              'Este recibo já foi emitido. Uma nova impressão sai marcada como 2ª via.'
            )
          }
        />
      </div>
      <div className="flex flex-wrap items-start gap-8 print:block">
        <FolhaRecibo recibo={recibo} papel={papel} />
        <div className="flex w-full max-w-72 flex-col gap-6 print:hidden">
          {recibo.cancelado ? null : <SegundaVia id={recibo.id} aoEmitir={emitirSegundaVia} />}
          <EscolhaPapel papel={papel} />
        </div>
      </div>
    </div>
  )
}
