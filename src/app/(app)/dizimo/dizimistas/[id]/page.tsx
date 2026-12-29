import { notFound } from 'next/navigation'

import { CabecalhoPagina } from '@/componentes/cabecalho-pagina'
import { LinkBotao } from '@/componentes/link-botao'
import { Capsula, Pilula } from '@/componentes/pilula'
import { Voltar } from '@/componentes/voltar'
import { AvisoDeFeito } from '@/modules/dizimo/cliente/ui/aviso-de-feito'
import { ContribuicoesDaPessoa } from '@/modules/dizimo/cliente/ui/contribuicoes-da-pessoa'
import { FichaDizimista, Historico } from '@/modules/dizimo/cliente/ui/ficha-dizimista'
import { MudarSituacao, Pendencias } from '@/modules/dizimo/cliente/ui/situacao-dizimista'
import { consultarFicha } from '@/modules/dizimo/servidor/acoes/consultar-dizimistas'
import { emitirRecibo } from '@/modules/dizimo/servidor/acoes/emitir-recibo'
import { conferirPendencia, mudarSituacao } from '@/modules/dizimo/servidor/acoes/gravar-dizimista'

export default async function Pagina({
  params,
  searchParams,
}: PageProps<'/dizimo/dizimistas/[id]'>) {
  const { id } = await params
  const ficha = await consultarFicha(id)
  if (!ficha) notFound()
  const { dizimista: d, historico, escreve, contribuicoes, emiteRecibo } = ficha
  const { feito } = await searchParams

  return (
    <div className="flex flex-col gap-6">
      <Voltar href="/dizimo/dizimistas" para="Dizimistas" />
      <CabecalhoPagina
        titulo={d.nome}
        descricao={
          <span className="flex flex-wrap items-center gap-2">
            Código <Capsula>{String(d.codigo)}</Capsula>
            {d.mirim ? 'Dizimista mirim' : null}
            {d.ativo ? null : (
              <>
                <Pilula>Inativo</Pilula> {d.motivoInativacao}
              </>
            )}
          </span>
        }
        acao={
          escreve ? (
            <LinkBotao href={`/dizimo/dizimistas/${id}/editar`}>Editar cadastro</LinkBotao>
          ) : null
        }
      />
      {feito === 'inscrito' || feito === 'salvo' ? (
        <AvisoDeFeito feito={feito} codigo={d.codigo} />
      ) : null}
      <Pendencias
        id={id}
        pendencias={d.pendencias}
        escreve={escreve}
        aoConferir={conferirPendencia}
      />
      <FichaDizimista dizimista={d} />
      {contribuicoes ? (
        <ContribuicoesDaPessoa
          contribuicoes={contribuicoes}
          emite={emiteRecibo}
          aoEmitir={emitirRecibo}
        />
      ) : null}
      <Historico eventos={historico} />
      {escreve ? (
        <MudarSituacao id={id} nome={d.nome} ativo={d.ativo} aoMudar={mudarSituacao} />
      ) : null}
    </div>
  )
}
