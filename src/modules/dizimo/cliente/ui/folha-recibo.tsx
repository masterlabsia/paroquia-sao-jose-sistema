import type { ReactNode } from 'react'

import { Valor } from '@/componentes/valor'
import { reais } from '@/lib/dinheiro'
import { dataHora } from '@/lib/hoje'
import { cn } from '@/lib/utils'

import { nomeDaCompetencia } from '../../dominio/competencia'
import { formatarData } from '../../dominio/data'
import { porExtenso } from '../../dominio/extenso'
import { ROTULO_FORMA } from '../../dominio/lote'
import { diaDoLote, nomeDoLote } from '../../dominio/mesa'
import {
  linhasDoExtrato,
  TITULO_RECIBO,
  type ConteudoRecibo,
  type PapelImpressao,
  type Recibo,
} from '../../dominio/recibo'

type De<M extends ConteudoRecibo['modelo']> = Extract<ConteudoRecibo, { modelo: M }>

function Linha({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1">
      <dt className="text-rotulo text-tinta-fraca">{rotulo}</dt>
      <dd className="text-right text-apoio text-tinta">{children}</dd>
    </div>
  )
}

const Destaque = ({ children }: { children: number }) => (
  <p className="py-2 text-center text-heroi text-tinta">
    <Valor>{children}</Valor>
  </p>
)

function Devolucao({ conteudo: c }: { conteudo: De<'devolucao'> }) {
  return (
    <>
      <p className="text-center text-subtitulo text-tinta">{c.nome}</p>
      <p className="text-center text-apoio text-tinta">Código {c.codigo}</p>
      <Destaque>{c.total}</Destaque>
      <dl>
        {c.meses.map(({ competencia, valor }) => (
          <Linha key={competencia} rotulo={nomeDaCompetencia(competencia)}>
            <Valor>{valor}</Valor>
          </Linha>
        ))}
        <Linha rotulo="Forma">{ROTULO_FORMA[c.forma]}</Linha>
        <Linha rotulo="Data">{formatarData(c.data)}</Linha>
        <Linha rotulo="Registrado por">{c.registradoPor}</Linha>
      </dl>
    </>
  )
}

function Entrega({ recibo, conteudo: c }: { recibo: Recibo; conteudo: De<'entrega_especie'> }) {
  return (
    <>
      <p className="text-center text-subtitulo text-tinta">{nomeDoLote(c)}</p>
      <p className="text-center text-apoio text-tinta">{diaDoLote(c)}</p>
      <Destaque>{c.dinheiro}</Destaque>
      <p className="text-center text-apoio text-tinta">{porExtenso(c.dinheiro)}</p>
      <dl className="mt-3">
        <Linha rotulo="Entregue por">{recibo.emitidoPor}</Linha>
        <Linha rotulo="Em">{dataHora(recibo.emitidoEm)}</Linha>
      </dl>
      {/* Quem recebe não tem login (Q4): assina aqui. */}
      <div className="mt-14 border-t border-tinta pt-1 text-center text-rotulo text-tinta">
        Nome e assinatura de quem recebeu
      </div>
    </>
  )
}

function Totais({ conteudo: c }: { conteudo: De<'extrato_lote'> | De<'extrato_periodo'> }) {
  const contado = c.modelo === 'extrato_lote' ? c.contado : {}
  return (
    <>
      <Destaque>{c.total}</Destaque>
      <dl>
        <Linha rotulo="Contribuições">{c.contribuicoes}</Linha>
        {linhasDoExtrato(c, contado).map(({ forma, rotulo, valor, diferenca }) => (
          <Linha key={forma} rotulo={rotulo}>
            <Valor>{valor}</Valor>
            {diferenca === null ? null : (
              <span className="block text-rotulo">
                {diferenca < 0 ? 'Faltou' : 'Sobrou'} {reais(Math.abs(diferenca))}
              </span>
            )}
          </Linha>
        ))}
      </dl>
    </>
  )
}

const Aberto = ({ children }: { children: string }) => (
  <p className="mt-2 text-center text-rotulo text-tinta">{children}</p>
)

function Corpo({ recibo }: { recibo: Recibo }) {
  const { conteudo: c } = recibo
  switch (c.modelo) {
    case 'devolucao':
      return <Devolucao conteudo={c} />
    case 'entrega_especie':
      return <Entrega recibo={recibo} conteudo={c} />
    case 'extrato_lote':
      return (
        <>
          <p className="text-center text-subtitulo text-tinta">{nomeDoLote(c)}</p>
          <p className="text-center text-apoio text-tinta">{diaDoLote(c)}</p>
          <Totais conteudo={c} />
          {c.situacao === 'aberto' ? (
            <Aberto>Lote ainda aberto: os valores podem mudar.</Aberto>
          ) : null}
        </>
      )
    case 'extrato_periodo':
      return (
        <>
          <p className="text-center text-subtitulo text-tinta">
            {formatarData(c.inicio)} a {formatarData(c.fim)}
          </p>
          <p className="text-center text-apoio text-tinta">
            {c.lotes === 1 ? '1 lote' : `${c.lotes} lotes`}
          </p>
          <Totais conteudo={c} />
          {c.lotesAbertos > 0 ? (
            <Aberto>{`Lotes ainda abertos: ${c.lotesAbertos}. Os valores podem mudar.`}</Aberto>
          ) : null}
        </>
      )
  }
}

/** O papel. É branco nos dois temas: a tela mostra o que a impressora vai fazer. */
export function FolhaRecibo({ recibo, papel }: { recibo: Recibo; papel: PapelImpressao }) {
  const { conteudo: c, via } = recibo
  const bobina = papel === 'bobina'
  return (
    <article
      data-recibo
      aria-label={`Recibo ${recibo.numero}`}
      className={cn(
        'folha-recibo rounded-campo border border-linha p-5 print:rounded-none print:border-0',
        bobina
          ? 'w-full max-w-[80mm] print:mx-auto print:max-w-[72mm] print:p-2'
          : 'max-w-[170mm] print:p-0',
      )}
    >
      {/* Na bobina, quem define o tamanho é o driver: ele corta no fim do texto. */}
      <style>{bobina ? '@page{margin:0}' : '@page{size:A4;margin:20mm}'}</style>
      <header className="border-b border-linha pb-3 text-center">
        <p className="text-subtitulo text-tinta">{recibo.paroquia}</p>
        {recibo.cabecalho ? (
          <p className="whitespace-pre-line text-rotulo text-tinta-fraca">{recibo.cabecalho}</p>
        ) : null}
      </header>
      <div className="py-3">
        <h2 className="text-center text-apoio text-tinta">{TITULO_RECIBO[c.modelo]}</h2>
        <p className="mb-3 text-center text-rotulo text-tinta-fraca">
          Nº {recibo.numero}
          {via ? ` · 2ª via do nº ${via.original}` : null}
        </p>
        {recibo.cancelado ? (
          <p className="mb-3 border border-tinta py-1 text-center text-subtitulo text-tinta">
            Cancelado
          </p>
        ) : null}
        <Corpo recibo={recibo} />
      </div>
      <footer className="border-t border-linha pt-3 text-center text-rotulo text-tinta-fraca">
        {recibo.mensagem ? (
          <p className="mb-2 whitespace-pre-line text-apoio text-tinta">{recibo.mensagem}</p>
        ) : null}
        {c.modelo === 'entrega_especie' ? null : (
          <p>
            Emitido por {recibo.emitidoPor} em {dataHora(recibo.emitidoEm)}
          </p>
        )}
        {via ? (
          <p>
            2ª via por {via.por} em {dataHora(via.em)}
          </p>
        ) : null}
        <p>Comprovante interno, sem valor fiscal</p>
      </footer>

      {/* Alguém tira o cupom da urna e lê em voz alta: o valor não pode estar aqui. */}
      {c.modelo === 'devolucao' && c.cupom && !recibo.cancelado ? (
        <section
          aria-label="Cupom da procissão"
          className={cn(
            'mt-6 border-t border-dashed border-tinta pt-6 text-center',
            // Página nova: é onde a impressora de bobina corta.
            bobina && 'print:mt-0 print:break-before-page print:border-t-0 print:pt-2',
          )}
        >
          <p className="text-apoio text-tinta">Cupom da procissão</p>
          <p className="mt-2 text-titulo text-tinta">{c.nome}</p>
          <p className="mt-1 text-subtitulo text-tinta">Código {c.codigo}</p>
          <p className="mt-2 text-rotulo text-tinta-fraca">
            {recibo.paroquia} · {formatarData(c.data)}
          </p>
        </section>
      ) : null}
    </article>
  )
}
