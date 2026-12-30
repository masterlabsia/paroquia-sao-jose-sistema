import Link from 'next/link'

import { EstadoVazio } from '@/componentes/estado-vazio'
import { cn } from '@/lib/utils'

import { ROTULO_ORIGEM, type OrigemLote, type ResumoLote } from '../../dominio/mesa'
import {
  enderecoDoPeriodo,
  nomeDoPeriodo,
  somarLotes,
  vizinho,
  type Periodo,
} from '../../dominio/periodo'
import { DiasDaSecretaria } from './dias-da-secretaria'
import { ListaLotes } from './lista-lotes'
import { PassosDoPeriodo } from './seletor-de-mes'
import { TotaisDoPeriodo } from './totais-do-periodo'

const TIPOS = [
  { tipo: 'fim-de-semana', rotulo: 'Fim de semana' },
  { tipo: 'mes', rotulo: 'Mês' },
] as const

export interface PrestacaoDeContasProps {
  periodo: Periodo
  /** Para onde vai quem troca de fim de semana para mês, ou o contrário. */
  outroTipo: Periodo
  lotes: ResumoLote[]
  hoje: string
  /** Abre os dias da Secretaria a partir do papel (DIZ-002-R08). */
  abre: boolean
}

export function PrestacaoDeContas({
  periodo,
  outroTipo,
  lotes,
  hoje,
  abre,
}: PrestacaoDeContasProps) {
  const mensal = periodo.tipo === 'mes'
  return (
    <>
      <div className="flex flex-col items-start gap-3">
        {/* Links, e não botões de opção: o período mora no endereço. */}
        <nav aria-label="Tipo de período" className="flex rounded-campo bg-rebaixo p-1">
          {TIPOS.map(({ tipo, rotulo }) => {
            const atual = tipo === periodo.tipo
            return (
              <Link
                key={tipo}
                href={enderecoDoPeriodo(atual ? periodo : outroTipo)}
                aria-current={atual ? 'true' : undefined}
                className={cn(
                  'inline-flex min-h-11 items-center rounded-campo px-3 text-rotulo',
                  atual ? 'bg-superficie text-tinta shadow-cartao' : 'text-tinta-fraca',
                )}
              >
                {rotulo}
              </Link>
            )
          })}
        </nav>
        <PassosDoPeriodo
          rotulo={mensal ? 'Mês' : 'Semana'}
          titulo={nomeDoPeriodo(periodo)}
          anterior={enderecoDoPeriodo(vizinho(periodo, -1))}
          seguinte={enderecoDoPeriodo(vizinho(periodo, 1))}
        />
      </div>
      {lotes.length === 0 ? (
        <EstadoVazio titulo={`Nenhum lote neste ${mensal ? 'mês' : 'fim de semana'}`}>
          O total aparece quando a Pastoral do Dízimo abrir o primeiro lote do período.
        </EstadoVazio>
      ) : (
        <TotaisDoPeriodo {...somarLotes(lotes)} />
      )}
      {mensal ? (
        lotes.length > 0 ? (
          <ListaLotes lotes={lotes} />
        ) : null
      ) : (
        <>
          <DaOrigem origem="missa" lotes={lotes} />
          {/* Mesmo sem lote nenhum: é daqui que a Pastoral abre os da semana. */}
          <DiasDaSecretaria segunda={periodo.inicio} hoje={hoje} lotes={lotes} abre={abre} />
          <DaOrigem origem="pix_direto" lotes={lotes} />
        </>
      )}
    </>
  )
}

function DaOrigem({ origem, lotes }: { origem: OrigemLote; lotes: ResumoLote[] }) {
  if (lotes.length === 0) return null
  const daqui = lotes.filter((lote) => lote.origem === origem)
  return (
    <section aria-labelledby={`lotes-${origem}`} className="flex flex-col gap-3">
      <h3 id={`lotes-${origem}`} className="text-subtitulo text-tinta">
        {ROTULO_ORIGEM[origem]}
      </h3>
      {daqui.length > 0 ? (
        <ListaLotes lotes={daqui} />
      ) : (
        <p className="text-apoio text-tinta-fraca">Nenhum lote.</p>
      )}
    </section>
  )
}
