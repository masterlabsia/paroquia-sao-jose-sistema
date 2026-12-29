import { CabecalhoPagina } from '@/componentes/cabecalho-pagina'
import { Voltar } from '@/componentes/voltar'
import { DadosParoquia } from '@/modules/admin/cliente/ui/dados-paroquia'
import {
  mudarChaveDaSecretaria,
  salvarDadosPix,
  salvarTextosDoRecibo,
} from '@/modules/admin/servidor/acoes/alterar-paroquia'
import { consultarParoquia } from '@/modules/admin/servidor/acoes/consultar-paroquia'

export default async function Pagina() {
  const { dados, decide } = await consultarParoquia()

  return (
    <div className="flex flex-col gap-6">
      <Voltar href="/admin" para="Administração" />
      <CabecalhoPagina
        titulo="Dados da paróquia"
        descricao="As chaves PIX do dízimo, os textos do recibo e quem registra o que a Secretaria recebe."
      />
      <DadosParoquia
        dados={dados}
        decide={decide}
        aoSalvarPix={salvarDadosPix}
        aoMudarChave={mudarChaveDaSecretaria}
        aoSalvarRecibo={salvarTextosDoRecibo}
      />
    </div>
  )
}
