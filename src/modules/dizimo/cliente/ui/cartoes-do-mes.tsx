import { Botao } from '@/componentes/botao'
import { CaixaSelecao } from '@/componentes/caixa-selecao'
import { CampoSelecao } from '@/componentes/campo'
import { Cartao } from '@/componentes/cartao'
import { EstadoVazio } from '@/componentes/estado-vazio'
import { LinkBotao } from '@/componentes/link-botao'
import { Capsula, Pilula } from '@/componentes/pilula'

import { SITUACOES_CARTAO, type CartaoDoMes, type FiltrosDoMes } from '../../dominio/cartao'
import { nomeDaCompetencia } from '../../dominio/competencia'
import { diaEMes } from '../../dominio/data'
import { LinkDaLinha } from './link-da-linha'
import { SeletorDeMes } from './seletor-de-mes'

const ROTA = '/dizimo/aniversarios'
const OPCOES = Object.entries(SITUACOES_CARTAO).map(([valor, texto]) => ({ valor, texto }))

const emPalavras = ({ situacao, contribuiu }: FiltrosDoMes) =>
  [
    situacao && `cartão "${SITUACOES_CARTAO[situacao]}"`,
    contribuiu && 'contribuiu nos últimos três meses',
  ]
    .filter(Boolean)
    .join(' e ')

export interface CartoesDoMesProps {
  inicio: string
  filtros: FiltrosDoMes
  /** Falso para a Secretaria, que não pode saber se alguém contribuiu. */
  filtraContribuicao: boolean
  pessoas: CartaoDoMes[]
  /** Quantos fazem aniversário no mês, antes dos filtros. */
  total: number
}

export function CartoesDoMes({
  inicio,
  filtros,
  filtraContribuicao,
  pessoas,
  total,
}: CartoesDoMesProps) {
  const mes = inicio.slice(0, 7)
  const noEndereco: Record<string, string> = {
    ...(filtros.situacao && { situacao: filtros.situacao }),
    ...(filtros.contribuiu && { contribuiu: '1' }),
  }
  const filtrando = Object.keys(noEndereco).length > 0
  return (
    <div className="flex flex-col gap-6">
      <SeletorDeMes inicio={inicio} base={ROTA} filtros={noEndereco} />
      <form
        // Sem `key`, trocar de página manteria a escolha antiga nos campos.
        key={`${mes} ${JSON.stringify(noEndereco)}`}
        method="get"
        action={ROTA}
        role="search"
        aria-label="Filtrar aniversariantes"
        className="flex flex-wrap items-end gap-4"
      >
        <input type="hidden" name="mes" value={mes} />
        <CampoSelecao
          rotulo="Situação do cartão"
          name="situacao"
          vazio="Todas"
          opcoes={OPCOES}
          defaultValue={filtros.situacao ?? ''}
        />
        {filtraContribuicao ? (
          <CaixaSelecao
            rotulo="Só quem contribuiu nos últimos três meses"
            name="contribuiu"
            value="1"
            defaultChecked={filtros.contribuiu}
            className="px-0"
          />
        ) : null}
        <Botao type="submit" variante="secundario">
          Filtrar
        </Botao>
      </form>
      {filtrando && pessoas.length > 0 ? (
        <p className="flex flex-wrap items-center gap-x-4 gap-y-2 text-apoio text-tinta-fraca">
          Filtro ligado: {emPalavras(filtros)}.
          <LinkBotao variante="secundario" href={`${ROTA}?mes=${mes}`}>
            Limpar filtros
          </LinkBotao>
        </p>
      ) : null}
      {pessoas.length > 0 ? (
        <Lista
          pessoas={pessoas}
          total={total}
          filtrando={filtrando}
          mostraContribuicao={filtraContribuicao}
        />
      ) : filtrando ? (
        <EstadoVazio
          titulo="Ninguém com estes filtros"
          acao={
            <LinkBotao variante="secundario" href={`${ROTA}?mes=${mes}`}>
              Limpar filtros
            </LinkBotao>
          }
        >
          Nenhum aniversariante de {nomeDaCompetencia(inicio)} corresponde ao que você escolheu.
        </EstadoVazio>
      ) : (
        <EstadoVazio titulo={`Nenhum aniversário em ${nomeDaCompetencia(inicio)}`}>
          Aqui aparecem os dizimistas ativos que têm dia e mês de nascimento no cadastro.
        </EstadoVazio>
      )}
    </div>
  )
}

function Lista({
  pessoas,
  total,
  filtrando,
  mostraContribuicao,
}: {
  pessoas: CartaoDoMes[]
  total: number
  filtrando: boolean
  mostraContribuicao: boolean
}) {
  const contribuicao = (p: CartaoDoMes) => (p.contribuiu ? 'Contribuiu' : 'Ainda não contribuiu')
  return (
    <Cartao className="overflow-x-auto p-0">
      <table className="w-full text-left">
        <thead className="bg-rebaixo text-micro text-tinta-fraca">
          <tr>
            <th scope="col" className="w-px px-4 py-3 font-medium">
              Código
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Nome
            </th>
            <th scope="col" className="px-4 py-3 font-medium max-md:hidden">
              Dia
            </th>
            {mostraContribuicao ? (
              <th scope="col" className="px-4 py-3 font-medium max-md:hidden">
                Últimos três meses
              </th>
            ) : null}
            <th scope="col" className="px-4 py-3 font-medium">
              Cartão
            </th>
          </tr>
        </thead>
        <tbody>
          {pessoas.map((pessoa) => {
            const dia = diaEMes(pessoa.aniversario.dia, pessoa.aniversario.mes)
            return (
              <tr key={pessoa.id} className="border-t border-linha align-top hover:bg-papel">
                <td className="px-4 py-3">
                  <Capsula>{String(pessoa.codigo)}</Capsula>
                </td>
                <th scope="row" className="px-4 pb-2 font-normal">
                  <LinkDaLinha href={`/dizimo/dizimistas/${pessoa.id}`}>{pessoa.nome}</LinkDaLinha>
                  <span className="block text-micro text-tinta-fraca md:hidden">
                    {dia}
                    {/* No celular o título da coluna some: o prazo vai junto. */}
                    {mostraContribuicao
                      ? ` · ${contribuicao(pessoa)} nos últimos três meses`
                      : null}
                  </span>
                </th>
                <td className="px-4 py-3 text-corpo tabular-nums max-md:hidden">{dia}</td>
                {mostraContribuicao ? (
                  <td className="px-4 py-3 text-corpo max-md:hidden">{contribuicao(pessoa)}</td>
                ) : null}
                <td className="px-4 py-3 whitespace-nowrap">
                  <Pilula>{SITUACOES_CARTAO[pessoa.situacao]}</Pilula>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="border-t border-linha-forte px-4 py-3 text-micro text-tinta-fraca">
        {filtrando ? `${pessoas.length} de ${total}` : total}{' '}
        {total === 1 ? 'aniversariante' : 'aniversariantes'}
      </p>
    </Cartao>
  )
}
