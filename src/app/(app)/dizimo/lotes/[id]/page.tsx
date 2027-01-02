import { Voltar } from '@/componentes/voltar'
import { Mesa } from '@/modules/dizimo/cliente/ui/mesa'
import { buscarDizimistas } from '@/modules/dizimo/servidor/acoes/buscar-dizimistas'
import { consultarMesa } from '@/modules/dizimo/servidor/acoes/consultar-lotes'
import { entregarCartao } from '@/modules/dizimo/servidor/acoes/entregar-cartao'
import { emitirRecibo } from '@/modules/dizimo/servidor/acoes/emitir-recibo'
import { completarNaMesa } from '@/modules/dizimo/servidor/acoes/gravar-dizimista'
import {
  aprovarLote,
  corrigirContribuicao,
  decidirCorrecao,
  estornarContribuicao,
  fecharLote,
  indicarConferente,
  mudarHorario,
  passarFechamento,
  pedirConferencia,
  pedirCorrecao,
  pedirEstorno,
  registrarContribuicao,
  verHistoricoDoLote,
} from '@/modules/dizimo/servidor/acoes/operar-lote'

export default async function Pagina({ params, searchParams }: PageProps<'/dizimo/lotes/[id]'>) {
  const { id } = await params
  const { dizimista } = await searchParams
  const mesa = await consultarMesa(id, dizimista)

  return (
    <div className="flex flex-col gap-6">
      <Voltar href="/dizimo/lotes" para="Lotes" />
      <Mesa
        key={id}
        {...mesa}
        acoes={{
          buscar: buscarDizimistas,
          registrar: registrarContribuicao,
          estornar: estornarContribuicao,
          corrigir: corrigirContribuicao,
          pedirCorrecao,
          pedirEstorno,
          decidirCorrecao,
          pedirConferencia,
          indicar: indicarConferente,
          passar: passarFechamento,
          aprovar: aprovarLote,
          fechar: fecharLote,
          mudarHorario,
          verHistorico: verHistoricoDoLote,
          emitirRecibo,
          entregarCartao,
          completar: completarNaMesa,
        }}
      />
    </div>
  )
}
