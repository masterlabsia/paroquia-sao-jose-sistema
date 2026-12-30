import Link from 'next/link'

import { CabecalhoPagina } from '@/componentes/cabecalho-pagina'
import { LinkBotao } from '@/componentes/link-botao'
import { AniversariosDoPainel } from '@/modules/dizimo/cliente/ui/aniversarios-do-painel'
import { CartoesNaoRetirados, PrepararCartoes } from '@/modules/dizimo/cliente/ui/avisos-de-cartoes'
import { ListaLotes } from '@/modules/dizimo/cliente/ui/lista-lotes'
import { MissasSemLote } from '@/modules/dizimo/cliente/ui/missas-sem-lote'
import { consultarAniversariosDoPainel } from '@/modules/dizimo/servidor/acoes/consultar-aniversarios'
import { consultarInicio } from '@/modules/dizimo/servidor/acoes/consultar-lotes'
import { MODULOS } from '@/modules/registro'

import { EmConstrucao } from '../em-construcao'

function Atalho({ href, titulo, texto }: { href: string; titulo: string; texto: string }) {
  return (
    <Link
      href={href}
      className="rounded-cartao border border-linha bg-superficie p-5 shadow-cartao transition-colors hover:border-linha-forte"
    >
      <span className="block text-subtitulo text-tinta">{titulo}</span>
      <span className="mt-1 block text-apoio text-tinta-fraca">{texto}</span>
    </Link>
  )
}

export default async function Pagina() {
  const { cadastro, opera, pastoral, abertos, semLote, mes } = await consultarInicio()
  // O Conselho entra pelos totais do mês, e essa tela ainda não existe.
  if (!cadastro && !abertos) return <EmConstrucao modulo="dizimo" />

  const aniversarios = cadastro ? await consultarAniversariosDoPainel() : null
  const modulo = MODULOS.find((m) => m.id === 'dizimo')!
  return (
    <div className="flex flex-col gap-8">
      <CabecalhoPagina
        titulo={modulo.rotulo}
        descricao={modulo.descricao}
        acao={opera ? <LinkBotao href="/dizimo/lotes/novo">Abrir lote</LinkBotao> : null}
      />
      {aniversarios?.preparar ? <PrepararCartoes {...aniversarios.preparar} /> : null}
      {abertos && abertos.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-subtitulo text-tinta">Lotes abertos</h2>
          <ListaLotes lotes={abertos} />
        </section>
      ) : null}
      <MissasSemLote missas={semLote} abre={pastoral} />
      <div className="grid gap-4 md:grid-cols-2">
        {mes ? (
          <Atalho
            href={`/dizimo/prestacao-de-contas?mes=${mes.inicio.slice(0, 7)}`}
            titulo={mes.titulo}
            texto="Prestação de contas: a soma por forma e por lote."
          />
        ) : null}
        {cadastro ? (
          <Atalho
            href="/dizimo/dizimistas"
            titulo="Dizimistas"
            texto="Busque por nome ou código, veja o cadastro e o histórico de cada pessoa."
          />
        ) : null}
        {abertos ? (
          <Atalho
            href="/dizimo/lotes"
            titulo="Lotes"
            texto="O que foi registrado e contado em cada missa, na Secretaria e por PIX."
          />
        ) : null}
      </div>
      {aniversarios ? <CartoesNaoRetirados pessoas={aniversarios.naoRetirados} /> : null}
      {aniversarios ? (
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-subtitulo text-tinta">Aniversários</h2>
            <LinkBotao variante="secundario" href="/dizimo/aniversarios">
              Ver a lista do mês
            </LinkBotao>
          </div>
          <AniversariosDoPainel grupos={aniversarios.grupos} />
        </section>
      ) : null}
    </div>
  )
}
