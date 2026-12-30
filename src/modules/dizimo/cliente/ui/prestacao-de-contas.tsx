import Link from 'next/link'

import { EstadoVazio } from '@/componentes/estado-vazio'
import { reais } from '@/lib/dinheiro'
import { cn } from '@/lib/utils'

import { extratoDoPeriodo } from '../../dominio/extrato'
import type { OrigemLote, ResumoLote } from '../../dominio/mesa'
import {
  enderecoDoPeriodo,
  nomeDoPeriodo,
  somarLotes,
  vizinho,
  type Periodo,
} from '../../dominio/periodo'
import type { PapelImpressao } from '../../dominio/recibo'
import { DiasDaSecretaria } from './dias-da-secretaria'
import { ExtratoDoPeriodo, type ExtratoDoPeriodoProps } from './extrato-do-periodo'
import { ListaLotes } from './lista-lotes'
import { SecaoDaOrigem } from './secao-da-origem'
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
  papel: PapelImpressao
  aoEmitir: ExtratoDoPeriodoProps['aoEmitir']
}

export function PrestacaoDeContas({
  periodo,
  outroTipo,
  lotes,
  hoje,
  abre,
  papel,
  aoEmitir,
}: PrestacaoDeContasProps) {
  const mensal = periodo.tipo === 'mes'
  const temLote = lotes.length > 0
  const totais = somarLotes(lotes)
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
      {!temLote ? (
        <EstadoVazio titulo={`Nenhum lote neste ${mensal ? 'mês' : 'fim de semana'}`}>
          O total aparece quando a Pastoral do Dízimo abrir o primeiro lote do período.
        </EstadoVazio>
      ) : (
        <TotaisDoPeriodo totais={totais}>
          <ExtratoDoPeriodo
            // Outro período é outro extrato: o aviso do anterior não vale para ele.
            key={periodo.fim + periodo.tipo}
            periodo={periodo}
            texto={extratoDoPeriodo(periodo, totais, reais)}
            papel={papel}
            aoEmitir={aoEmitir}
          />
        </TotaisDoPeriodo>
      )}
      {mensal ? (
        temLote && <ListaLotes lotes={lotes} />
      ) : (
        <>
          {temLote ? <DaOrigem origem="missa" lotes={lotes} /> : null}
          {/* Mesmo sem lote nenhum: é daqui que a Pastoral abre os da semana. */}
          <DiasDaSecretaria segunda={periodo.inicio} hoje={hoje} lotes={lotes} abre={abre} />
          {temLote ? <DaOrigem origem="pix_direto" lotes={lotes} /> : null}
        </>
      )}
    </>
  )
}

function DaOrigem({ origem, lotes }: { origem: OrigemLote; lotes: ResumoLote[] }) {
  const daqui = lotes.filter((lote) => lote.origem === origem)
  return (
    <SecaoDaOrigem origem={origem}>
      {daqui.length > 0 ? (
        <ListaLotes lotes={daqui} />
      ) : (
        <p className="text-apoio text-tinta-fraca">Nenhum lote.</p>
      )}
    </SecaoDaOrigem>
  )
}
