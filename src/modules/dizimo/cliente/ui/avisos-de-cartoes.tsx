import { Aviso } from '@/componentes/aviso'
import { LinkBotao } from '@/componentes/link-botao'

import type { Aniversariante } from '../../dominio/aniversario'
import { nomeDaCompetencia } from '../../dominio/competencia'
import { LinhaAniversariante, TabelaAniversariantes } from './tabela-aniversariantes'

/** DIZ-001-R06. `inicio` é o dia 1 do mês a preparar. */
export function PrepararCartoes({ frase, inicio }: { frase: string; inicio: string }) {
  return (
    <Aviso className="flex flex-wrap items-center justify-between gap-3">
      <p>{frase}</p>
      <LinkBotao variante="secundario" href={`/dizimo/aniversarios?mes=${inicio.slice(0, 7)}`}>
        Ver a lista de {nomeDaCompetencia(inicio)}
      </LinkBotao>
    </Aviso>
  )
}

/** DIZ-001-R10. Consulta, sem botão: a entrega acontece só na mesa (R09). */
export function CartoesNaoRetirados({ pessoas }: { pessoas: Aniversariante[] }) {
  if (pessoas.length === 0) return null
  return (
    <section aria-labelledby="cartoes-nao-retirados" className="flex flex-col gap-3">
      <div>
        <h2 id="cartoes-nao-retirados" className="text-subtitulo text-tinta">
          Cartões não retirados ({pessoas.length})
        </h2>
        <p className="mt-1 text-apoio text-tinta-fraca">
          O aniversário já passou e o cartão está assinado. Ele é entregue quando a pessoa vier à
          mesa.
        </p>
      </div>
      <TabelaAniversariantes>
        <tbody>
          {pessoas.map((pessoa) => (
            <LinhaAniversariante key={pessoa.id} pessoa={pessoa} />
          ))}
        </tbody>
      </TabelaAniversariantes>
    </section>
  )
}
