import { Cartao } from '@/componentes/cartao'
import { Valor } from '@/componentes/valor'
import { dataHora } from '@/lib/hoje'

import {
  diferencas,
  FORMAS,
  formaComQuantas,
  fraseDeContribuicoes,
  quantasPorForma,
  totaisPorForma,
} from '../../dominio/lote'
import { quantasValem, quemRegistrou, type LoteComRegistros } from '../../dominio/mesa'

const linha = 'flex items-baseline justify-between gap-4 border-t border-linha py-2 text-corpo'

/** Com o lote aberto, a soma ao vivo. Contado o dinheiro, é o Resumo da Missa (M25). */
export function TotaisDoLote({
  lote,
  registros,
  indicadoPor,
}: LoteComRegistros & { indicadoPor: string | null }) {
  const totais = totaisPorForma(registros)
  const quantas = quantasPorForma(registros)
  const contou = lote.emConferencia || lote.situacao !== 'aberto'
  const difere = new Map(
    contou ? diferencas(totais, lote.contado).map((d) => [d.forma, d.diferenca]) : [],
  )

  return (
    <Cartao aria-label="Totais do lote">
      <h2 className="text-rotulo text-tinta-fraca">
        {fraseDeContribuicoes(quantasValem(registros))}
      </h2>
      <p className="mt-1 text-heroi text-tinta">
        <Valor>{totais.total}</Valor>
      </p>
      <dl className="mt-4">
        {FORMAS.map((forma) => {
          const contado = forma === 'pix' ? null : lote.contado[forma]
          const diferenca = forma === 'pix' ? undefined : difere.get(forma)
          return (
            <div key={forma} className={linha}>
              <dt className="text-tinta">
                {formaComQuantas(forma, quantas[forma])}
                {contou && contado !== null && contado !== undefined ? (
                  <span className="block text-micro text-tinta-fraca">
                    Contado: <Valor>{contado}</Valor>
                    {diferenca === undefined ? ', bateu' : null}
                  </span>
                ) : null}
                {diferenca === undefined ? null : (
                  <span className="block text-micro text-ambar">
                    {diferenca < 0 ? 'Faltou' : 'Sobrou'} <Valor>{Math.abs(diferenca)}</Valor>
                  </span>
                )}
              </dt>
              <dd>
                <Valor>{totais[forma]}</Valor>
              </dd>
            </div>
          )
        })}
      </dl>
      <div className="border-t border-linha pt-3 text-micro text-tinta-fraca">
        <p>
          Aberto por {lote.abertoPor} em {dataHora(lote.abertoEm)}
        </p>
        {lote.recebidoPor ? <p>Recebido na Secretaria por {lote.recebidoPor}</p> : null}
        {quemRegistrou(registros).map(({ quem, total }) => (
          <p key={quem}>
            {quem} registrou {total}
          </p>
        ))}
        {lote.fechadoEm ? (
          <p>
            Fechado por {lote.fechadoPor} em {dataHora(lote.fechadoEm)}
            {indicadoPor ? `, por indicação de ${indicadoPor}` : null}
          </p>
        ) : null}
        {lote.justificativa ? (
          <p className="mt-2 text-apoio text-tinta">Justificativa: {lote.justificativa}</p>
        ) : null}
      </div>
    </Cartao>
  )
}
