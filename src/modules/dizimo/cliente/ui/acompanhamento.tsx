import { Cartao } from '@/componentes/cartao'
import { EstadoVazio } from '@/componentes/estado-vazio'
import { LinkBotao } from '@/componentes/link-botao'
import { formatarTelefone } from '@/modules/pessoas/dominio/telefone'

import { primeiraLista, type PessoaAtiva } from '../../dominio/acompanhamento'
import { nomeDaCompetencia } from '../../dominio/competencia'
import { LinkDaLinha } from './link-da-linha'
import { Paginas } from './paginas'

export interface AcompanhamentoProps {
  /** `null`: ninguém informou o início do uso (DIZ-003-R01). */
  inicio: string | null
  hoje: string
  /** Pode informar o início do uso. */
  define: boolean
  pessoas: Omit<PessoaAtiva, 'inscritoEm'>[]
  total: number
  pagina: number
  paginas: number
}

const quantas = (n: number) => (n === 1 ? '1 pessoa' : `${n} pessoas`)

const fraseDaUltima = (ultima: string | null) =>
  ultima
    ? `Última contribuição: ${nomeDaCompetencia(ultima)}`
    : 'Nenhuma contribuição registrada aqui'

/** Cuidado, e não cobrança: sem valor, quantidade nem total de meses (DIZ-003-R03). */
export function Acompanhamento({
  inicio,
  hoje,
  define,
  pessoas,
  total,
  pagina,
  paginas,
}: AcompanhamentoProps) {
  if (!inicio) {
    return (
      <EstadoVazio
        titulo="Falta definir o início do uso"
        acao={
          define ? (
            <LinkBotao href="/admin/paroquia">Informar o mês de início</LinkBotao>
          ) : undefined
        }
      >
        A lista só conta a partir do mês em que as contribuições passaram a ser registradas aqui.
        {define ? null : ' O Pároco ou a Administração informa este mês nos dados da paróquia.'}
      </EstadoVazio>
    )
  }
  if (total === 0) {
    const primeira = primeiraLista(inicio)
    return (
      <EstadoVazio titulo="Ninguém a acompanhar">
        {hoje < primeira
          ? `O sistema vale desde ${nomeDaCompetencia(inicio)}. Como a lista espera três meses completos, ela começa em ${nomeDaCompetencia(primeira)}.`
          : 'Todos os dizimistas ativos contribuíram nos últimos três meses, ou se inscreveram há pouco.'}
      </EstadoVazio>
    )
  }
  return (
    <Cartao className="p-0">
      <ul>
        {pessoas.map(({ id, codigo, nome, contato, observacaoContato, ultima }) => (
          <li
            key={id}
            className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1 border-t border-linha px-4 py-3 first:border-t-0"
          >
            <div className="min-w-0">
              <LinkDaLinha href={`/dizimo/dizimistas/${id}`}>{nome}</LinkDaLinha>
              <p className="text-apoio text-tinta-fraca">
                Código {codigo} · {fraseDaUltima(ultima)}
              </p>
            </div>
            <div className="text-apoio text-tinta sm:pt-3 sm:text-right">
              <p className="tabular-nums">
                {contato.telefone === null ? contato.aviso : formatarTelefone(contato.telefone)}
              </p>
              {contato.telefone !== null && contato.responsavel ? (
                <p className="text-tinta-fraca">{contato.responsavel}</p>
              ) : null}
              {observacaoContato ? <p className="text-tinta-fraca">{observacaoContato}</p> : null}
            </div>
          </li>
        ))}
      </ul>
      <Paginas
        quantos={quantas(total)}
        pagina={pagina}
        paginas={paginas}
        endereco={(outra) => `/dizimo/acompanhamento?pagina=${outra}`}
      />
    </Cartao>
  )
}
