import { CabecalhoPagina } from '@/componentes/cabecalho-pagina'
import { LinkBotao } from '@/componentes/link-botao'
import { cn } from '@/lib/utils'
import { AbasDoDizimo } from '@/modules/dizimo/cliente/ui/abas-do-dizimo'
import { LotesDaEntrada } from '@/modules/dizimo/cliente/ui/lotes-da-entrada'
import { PrepararCartoes, TotalDoMes } from '@/modules/dizimo/cliente/ui/mes-na-entrada'
import {
  AniversariosDaEntrada,
  CartoesNaoRetirados,
} from '@/modules/dizimo/cliente/ui/pessoas-da-entrada'
import { ResumoDoConselho } from '@/modules/dizimo/cliente/ui/resumo-do-conselho'
import { consultarAniversariosDoPainel } from '@/modules/dizimo/servidor/acoes/consultar-aniversarios'
import { consultarInicio } from '@/modules/dizimo/servidor/acoes/consultar-lotes'
import { consultarResumoDoConselho } from '@/modules/dizimo/servidor/acoes/consultar-resumo'
import { MODULOS } from '@/modules/registro'

export default async function Pagina({ searchParams }: PageProps<'/dizimo'>) {
  const {
    cadastro,
    completa,
    acompanha,
    opera,
    conselho,
    pastoral,
    leTodos,
    abertos,
    semLote,
    hoje,
    mes,
  } = await consultarInicio()
  const resumo = conselho ? await consultarResumoDoConselho((await searchParams).ano) : null
  const aniversarios = cadastro ? await consultarAniversariosDoPainel() : null
  const modulo = MODULOS.find((m) => m.id === 'dizimo')!

  // Cada papel lê do que é a tela dele. O total é pela data do lote, não pela competência.
  const descricao =
    cadastro && leTodos
      ? modulo.descricao
      : cadastro
        ? 'Dizimistas, cartões e aniversários.'
        : leTodos
          ? 'Lotes e o total de cada mês.'
          : 'O total de cada mês, pela data dos lotes, sem as contribuições estornadas.'

  return (
    <div className="@container">
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-4">
          <CabecalhoPagina
            titulo={modulo.rotulo}
            descricao={descricao}
            acao={opera ? <LinkBotao href="/dizimo/lotes/novo">Abrir lote</LinkBotao> : null}
          />
          <AbasDoDizimo
            cadastro={cadastro}
            lotes={abertos !== null}
            prestacao={leTodos}
            acompanhamento={acompanha}
            completar={completa}
          />
        </div>
        {resumo ? <ResumoDoConselho {...resumo} /> : null}
        {abertos ? (
          <div className={cn('grid gap-5', mes && '@3xl:grid-cols-[minmax(0,1fr)_288px]')}>
            <LotesDaEntrada
              lotes={abertos}
              semLote={semLote}
              hoje={hoje}
              leTodos={leTodos}
              abreMissa={pastoral}
            />
            {mes ? (
              <div className="flex flex-col gap-5">
                <TotalDoMes {...mes} />
                {aniversarios?.preparar ? <PrepararCartoes {...aniversarios.preparar} /> : null}
              </div>
            ) : null}
          </div>
        ) : null}
        {aniversarios ? (
          <div
            className={cn(
              'grid items-start gap-5',
              aniversarios.naoRetirados.length > 0 && '@3xl:grid-cols-2',
            )}
          >
            <AniversariosDaEntrada
              hoje={aniversarios.grupos.hoje}
              semana={aniversarios.grupos.semana}
            />
            <CartoesNaoRetirados pessoas={aniversarios.naoRetirados} />
          </div>
        ) : null}
      </div>
    </div>
  )
}
