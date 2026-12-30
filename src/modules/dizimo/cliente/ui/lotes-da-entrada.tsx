import { ChevronRight } from 'lucide-react'
import Link from 'next/link'

import { Cartao } from '@/componentes/cartao'
import { Valor } from '@/componentes/valor'

import { competenciaDe } from '../../dominio/competencia'
import { diaCurto, diaDe, formatarData, type DataIso } from '../../dominio/data'
import { fraseDeContribuicoes } from '../../dominio/lote'
import { nomeDoLote, type ResumoLote } from '../../dominio/mesa'
import { nomeDaMissa, type Missa } from '../../dominio/missa'
import { somarLotes } from '../../dominio/periodo'
import { DiaEmBloco } from './dia-em-bloco'
import { PilulasDoLote } from './lista-lotes'

const LINHA = 'flex min-h-16 items-center gap-3 rounded-cartao px-3 py-2 @3xl:gap-4'

export interface LotesDaEntradaProps {
  lotes: readonly ResumoLote[]
  semLote: readonly Missa[]
  hoje: DataIso
  /** Sem isto, a soma seria só a dos lotes da própria pessoa, e enganaria. */
  leTodos: boolean
  /** Só a Pastoral abre lote de missa. */
  abreMissa: boolean
}

export function LotesDaEntrada({ lotes, semLote, hoje, leTodos, abreMissa }: LotesDaEntradaProps) {
  return (
    <Cartao variante="primeiro" aria-labelledby="lotes-abertos" className="p-2">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 px-3">
        <h2 id="lotes-abertos" className="text-subtitulo text-tinta">
          Lotes abertos
        </h2>
        {lotes.length > 0 ? (
          <p className="text-rotulo font-normal text-tinta-fraca">
            {lotes.length} {lotes.length === 1 ? 'lote' : 'lotes'}
            {leTodos ? (
              <>
                , <Valor>{somarLotes(lotes).total}</Valor>
              </>
            ) : null}
          </p>
        ) : null}
      </div>
      {lotes.length === 0 ? (
        <p className="px-3 pb-3 text-apoio text-tinta-fraca">Nenhum lote aberto agora.</p>
      ) : (
        <ul>
          {lotes.map((lote) => (
            <li key={lote.id}>
              <Link
                href={`/dizimo/lotes/${lote.id}`}
                // Sem isto, cada linha à vista carregaria a página dela.
                prefetch={false}
                className={`${LINHA} transition-colors hover:bg-rebaixo`}
              >
                <DiaEmBloco
                  dia={diaDe(lote.data)}
                  legenda={diaCurto(lote.data)}
                  data={formatarData(lote.data)}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-subtitulo text-tinta">{nomeDoLote(lote)}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-rotulo font-normal text-tinta-fraca">
                    <PilulasDoLote {...lote} />
                    <span className="whitespace-nowrap">
                      {fraseDeContribuicoes(lote.contribuicoes)}
                    </span>
                    {/* O bloco mostra só o dia: um lote esquecido pareceria deste mês. */}
                    {competenciaDe(lote.data) === competenciaDe(hoje) ? null : (
                      <span aria-hidden="true">{formatarData(lote.data)}</span>
                    )}
                  </span>
                </span>
                <Valor className="text-subtitulo text-tinta @3xl:text-seccao">{lote.total}</Valor>
                <ChevronRight
                  aria-hidden="true"
                  className="hidden size-[18px] shrink-0 text-tinta-fraca @3xl:block"
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <MissasSemLote missas={semLote} abre={abreMissa} />
    </Cartao>
  )
}

/** DIZ-001-R12. Informação, e não cobrança: sem alerta e sem pedir motivo. */
function MissasSemLote({ missas, abre }: { missas: readonly Missa[]; abre: boolean }) {
  if (missas.length === 0) return null
  return (
    <section aria-labelledby="missas-sem-lote" className="mt-2 border-t border-linha pt-2">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 px-3">
        <h2 id="missas-sem-lote" className="text-subtitulo text-tinta">
          Missas sem lote ({missas.length})
        </h2>
        <p className="text-rotulo font-normal text-tinta-fraca">
          Dos últimos 7 dias. Pode ser que ninguém tenha contribuído.
        </p>
      </div>
      <ul>
        {missas.map((missa) => (
          <li key={`${missa.data} ${missa.horario}`} className={LINHA}>
            <DiaEmBloco
              dia={diaDe(missa.data)}
              legenda={diaCurto(missa.data)}
              data={formatarData(missa.data)}
              tom="vazio"
            />
            <div className="min-w-0 flex-1">
              <p className="text-subtitulo text-tinta">{nomeDaMissa(missa)}</p>
              <p className="text-rotulo font-normal text-tinta-fraca">Nenhum lote</p>
            </div>
            {abre ? (
              <Link
                href={`/dizimo/lotes/novo?${new URLSearchParams({ ...missa })}`}
                prefetch={false}
                className="relative inline-flex min-h-11 shrink-0 items-center text-apoio font-semibold text-azul underline-offset-4 hover:underline"
              >
                Abrir lote<span className="sr-only">: {nomeDaMissa(missa)}</span>
              </Link>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  )
}
