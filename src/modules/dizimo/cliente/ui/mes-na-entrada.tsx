import { Cartao } from '@/componentes/cartao'
import { Valor } from '@/componentes/valor'

import { nomeDoMes } from '../../dominio/competencia'
import type { DataIso } from '../../dominio/data'
import { LinkDeIr } from './link-de-ir'

const BLOCO = 'px-5 pt-4 pb-3 not-only:flex-1'

/** DIZ-002-R07. `total` nulo: mês sem lote, que é diferente de zero. */
export function TotalDoMes({
  inicio,
  endereco,
  total,
}: {
  inicio: DataIso
  endereco: string
  total: number | null
}) {
  return (
    <Cartao variante="bloco" aria-labelledby="total-do-mes" className={BLOCO}>
      <h2 id="total-do-mes" className="text-subtitulo text-tinta">
        Total de {nomeDoMes(inicio)}
      </h2>
      {total === null ? (
        <p className="mt-1 text-apoio text-tinta-fraca">Sem lotes em {nomeDoMes(inicio)}</p>
      ) : (
        <p className="mt-0.5 text-heroi text-tinta">
          <Valor>{total}</Valor>
        </p>
      )}
      <LinkDeIr href={endereco}>Ver prestação de contas</LinkDeIr>
    </Cartao>
  )
}

/** DIZ-001-R06. `inicio` é o dia 1 do mês a preparar. */
export function PrepararCartoes({ frase, inicio }: { frase: string; inicio: DataIso }) {
  const mes = nomeDoMes(inicio)
  return (
    <Cartao variante="bloco" aria-labelledby="preparar-cartoes" className={BLOCO}>
      <h2 id="preparar-cartoes" className="text-subtitulo text-tinta">
        Cartões de {mes}
      </h2>
      <p className="mt-1 text-apoio text-tinta-fraca">{frase}</p>
      <LinkDeIr href={`/dizimo/aniversarios?mes=${inicio.slice(0, 7)}`}>
        {`Ver a lista de ${mes}`}
      </LinkDeIr>
    </Cartao>
  )
}
