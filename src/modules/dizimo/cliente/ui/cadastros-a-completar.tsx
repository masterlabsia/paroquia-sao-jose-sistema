import { Aviso } from '@/componentes/aviso'
import { Botao } from '@/componentes/botao'
import { CampoSelecao } from '@/componentes/campo'
import { Cartao } from '@/componentes/cartao'
import { EstadoVazio } from '@/componentes/estado-vazio'
import { LinkBotao } from '@/componentes/link-botao'
import { Capsula } from '@/componentes/pilula'

import { enderecoDeCompletar, FALTAS, ROTULO_FALTA, type Falta } from '../../dominio/completar'
import { LinkDaLinha } from './link-da-linha'
import { Paginas } from './paginas'

export interface CadastrosACompletarProps {
  falta: Falta | null
  pessoas: { id: string; codigo: number; nome: string; frase: string }[]
  /** Quantos têm alguma falta, sem o filtro. */
  total: number
  /** Quantos têm a falta do filtro. */
  achadas: number
  contagem: Record<Falta, number>
  pagina: number
  paginas: number
  /** Veio de "Salvar e ir ao próximo" ou "Pular" no último cadastro. */
  chegouAoFim: boolean
}

const quantos = (n: number) => (n === 1 ? '1 cadastro' : `${n} cadastros`)

export function CadastrosACompletar({
  falta,
  pessoas,
  total,
  achadas,
  contagem,
  pagina,
  paginas,
  chegouAoFim,
}: CadastrosACompletarProps) {
  if (total === 0) {
    return (
      <EstadoVazio titulo="Nenhum cadastro a completar">
        Todos os dizimistas ativos têm aniversário e telefone, e não há nada a conferir.
      </EstadoVazio>
    )
  }
  return (
    <div className="flex flex-col gap-5">
      {chegouAoFim ? (
        <Aviso tom="certo" role="status">
          Você chegou ao fim da lista. Quem foi pulado ou ainda tem algo a completar continua aqui.
        </Aviso>
      ) : null}
      <form
        // Sem `key`, trocar de filtro pelo link manteria a escolha antiga no campo.
        key={falta}
        method="get"
        action={enderecoDeCompletar({ falta: null })}
        role="search"
        aria-label="Filtrar cadastros"
        className="flex flex-wrap items-end gap-4"
      >
        <CampoSelecao
          rotulo="O que falta"
          name="falta"
          vazio={`Qualquer informação (${total})`}
          opcoes={FALTAS.map((qual) => ({
            valor: qual,
            texto: `${ROTULO_FALTA[qual]} (${contagem[qual]})`,
          }))}
          defaultValue={falta ?? ''}
        />
        <Botao type="submit" variante="secundario">
          Filtrar
        </Botao>
      </form>
      {pessoas.length === 0 ? (
        <EstadoVazio
          titulo="Ninguém com esta falta"
          acao={
            <LinkBotao variante="secundario" href={enderecoDeCompletar({ falta: null })}>
              Ver todos
            </LinkBotao>
          }
        >
          Ainda há {quantos(total)} com outra informação a completar.
        </EstadoVazio>
      ) : (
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
                  O que falta
                </th>
              </tr>
            </thead>
            <tbody>
              {pessoas.map(({ id, codigo, nome, frase }) => (
                <tr key={id} className="border-t border-linha align-top hover:bg-papel">
                  <td className="px-4 py-3">
                    <Capsula>{String(codigo)}</Capsula>
                  </td>
                  <th scope="row" className="px-4 pb-2 font-normal">
                    <LinkDaLinha href={enderecoDeCompletar({ falta, id })}>{nome}</LinkDaLinha>
                    <span className="block text-micro text-tinta-fraca md:hidden">{frase}</span>
                  </th>
                  <td className="px-4 py-3 text-corpo max-md:hidden">{frase}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Paginas
            quantos={quantos(achadas)}
            pagina={pagina}
            paginas={paginas}
            endereco={(outra) => enderecoDeCompletar({ falta, pagina: outra })}
          />
        </Cartao>
      )}
    </div>
  )
}
