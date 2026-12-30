import { Botao } from '@/componentes/botao'
import { CaixaSelecao } from '@/componentes/caixa-selecao'
import { CampoSelecao } from '@/componentes/campo'
import { EstadoVazio } from '@/componentes/estado-vazio'
import { LinkBotao } from '@/componentes/link-botao'

import { SITUACOES_CARTAO, type FiltrosDoMes } from '../../dominio/cartao'
import { nomeDaCompetencia } from '../../dominio/competencia'
import { ListaDeCartoes, type ListaDeCartoesProps } from './lista-de-cartoes'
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

export interface CartoesDoMesProps extends Pick<
  ListaDeCartoesProps,
  'pessoas' | 'total' | 'prepara' | 'noPrazo' | 'aoAssinar' | 'aoDesfazer'
> {
  inicio: string
  filtros: FiltrosDoMes
  /** Falso para a Secretaria, que não pode saber se alguém contribuiu. */
  filtraContribuicao: boolean
}

export function CartoesDoMes({
  inicio,
  filtros,
  filtraContribuicao,
  pessoas,
  total,
  prepara,
  noPrazo,
  aoAssinar,
  aoDesfazer,
}: CartoesDoMesProps) {
  const mes = inicio.slice(0, 7)
  const noEndereco: Record<string, string> = {
    ...(filtros.situacao && { situacao: filtros.situacao }),
    ...(filtros.contribuiu && { contribuiu: '1' }),
  }
  const chave = `${mes} ${JSON.stringify(noEndereco)}`
  const filtrando = Object.keys(noEndereco).length > 0
  return (
    <div className="flex flex-col gap-6">
      <SeletorDeMes inicio={inicio} base={ROTA} filtros={noEndereco} />
      <form
        // Sem `key`, trocar de página manteria a escolha antiga nos campos.
        key={`filtros ${chave}`}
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
      <ListaDeCartoes
        // Outro mês ou outro filtro: a seleção antiga não vale mais.
        key={`lista ${chave}`}
        ano={Number(inicio.slice(0, 4))}
        pessoas={pessoas}
        total={total}
        filtrando={filtrando}
        mostraContribuicao={filtraContribuicao}
        prepara={prepara}
        noPrazo={noPrazo}
        aoAssinar={aoAssinar}
        aoDesfazer={aoDesfazer}
        vazio={
          filtrando ? (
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
          )
        }
      />
    </div>
  )
}
