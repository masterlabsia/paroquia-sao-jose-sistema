import Link from 'next/link'

import { Aviso } from '@/componentes/aviso'
import { CabecalhoPagina } from '@/componentes/cabecalho-pagina'
import { EstadoVazio } from '@/componentes/estado-vazio'
import { IconeModulo } from '@/componentes/icone-modulo'
import { LinkBotao } from '@/componentes/link-botao'
import { modulosVisiveis } from '@/lib/auth/navegacao'
import { ROTULO_PAPEL } from '@/lib/auth/papeis'
import { obterNome, obterPapeis } from '@/lib/auth/sessao'
import { consultarAlertaDeAniversarios } from '@/modules/dizimo/servidor/acoes/consultar-aniversarios'
import { MODULOS } from '@/modules/registro'

export default async function Painel() {
  const nome = await obterNome()
  const papeis = await obterPapeis()
  const modulos = modulosVisiveis(MODULOS, papeis)

  if (modulos.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        <CabecalhoPagina titulo={`Olá, ${nome}`} />
        <EstadoVazio titulo="Seu acesso ainda não foi liberado">
          Sua conta existe, mas não tem um papel aprovado. Fale com a secretaria da paróquia.
        </EstadoVazio>
      </div>
    )
  }

  const aniversarios = await consultarAlertaDeAniversarios()
  return (
    <div className="flex flex-col gap-6">
      <CabecalhoPagina
        titulo={`Olá, ${nome}`}
        descricao={`Seu acesso: ${papeis.map((papel) => ROTULO_PAPEL[papel]).join(', ')}.`}
      />

      {aniversarios ? (
        <Aviso className="flex flex-wrap items-center justify-between gap-3">
          <p>{aniversarios}</p>
          <LinkBotao variante="secundario" href="/dizimo/aniversarios">
            Ver aniversários
          </LinkBotao>
        </Aviso>
      ) : null}

      <section>
        <h2 className="mb-3 text-subtitulo text-tinta">Onde você pode trabalhar</h2>
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {modulos.map((modulo) => (
            <li key={modulo.id}>
              <Link
                href={modulo.rota}
                className="flex h-full gap-4 rounded-cartao border border-linha bg-superficie p-5 shadow-cartao transition-colors hover:border-linha-forte"
              >
                <IconeModulo nome={modulo.icone} className="mt-0.5 size-5 shrink-0 text-azul" />
                <span>
                  <span className="block text-subtitulo text-tinta">{modulo.rotulo}</span>
                  <span className="mt-1 block text-apoio text-tinta-fraca">{modulo.descricao}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
