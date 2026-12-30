import Link from 'next/link'

import { Cartao } from '@/componentes/cartao'
import { formatarTelefone } from '@/modules/pessoas/dominio/telefone'

import type { Aniversariante } from '../../dominio/aniversario'
import { MESES } from '../../dominio/competencia'
import { diaEMes } from '../../dominio/data'
import { DiaEmBloco } from './dia-em-bloco'
import { LinkDeIr } from './link-de-ir'

const BLOCO = 'px-5 pt-3 pb-4'

/** Hoje e esta semana. O mês inteiro fica na lista do mês (DIZ-001-R01). */
export function AniversariosDaEntrada({
  hoje,
  semana,
}: {
  hoje: Aniversariante[]
  semana: Aniversariante[]
}) {
  return (
    <Cartao variante="bloco" aria-labelledby="aniversarios" className={BLOCO}>
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4">
        <h2 id="aniversarios" className="text-subtitulo text-tinta">
          Aniversários
        </h2>
        <LinkDeIr href="/dizimo/aniversarios">Ver a lista do mês</LinkDeIr>
      </div>
      {hoje.length + semana.length === 0 ? (
        <p className="text-apoio text-tinta-fraca">
          Nenhum hoje nem nesta semana, entre os dizimistas ativos com dia e mês de nascimento no
          cadastro.
        </p>
      ) : null}
      <Grupo id="aniversarios-hoje" titulo="Hoje" pessoas={hoje} deHoje />
      <Grupo id="aniversarios-semana" titulo="Esta semana" pessoas={semana} />
    </Cartao>
  )
}

function Grupo({
  id,
  titulo,
  pessoas,
  deHoje = false,
}: {
  id: string
  titulo: string
  pessoas: Aniversariante[]
  deHoje?: boolean
}) {
  if (pessoas.length === 0) return null
  return (
    <>
      <h3 id={id} className="mt-3 text-micro font-semibold text-tinta-fraca">
        {titulo} ({pessoas.length})
      </h3>
      <ul aria-labelledby={id}>
        {pessoas.map((pessoa) => (
          <LinhaDaPessoa key={pessoa.id} pessoa={pessoa} deHoje={deHoje} />
        ))}
      </ul>
    </>
  )
}

/** DIZ-001-R10. Consulta, sem botão: a entrega acontece só na mesa (R09). */
export function CartoesNaoRetirados({ pessoas }: { pessoas: Aniversariante[] }) {
  if (pessoas.length === 0) return null
  return (
    <Cartao variante="bloco" aria-labelledby="cartoes-nao-retirados" className={BLOCO}>
      <h2
        id="cartoes-nao-retirados"
        className="flex min-h-11 items-center text-subtitulo text-tinta"
      >
        Cartões não retirados ({pessoas.length})
      </h2>
      <p className="mb-2 text-apoio text-tinta-fraca">
        Já assinados. São entregues quando a pessoa vier à mesa.
      </p>
      <ul>
        {pessoas.map((pessoa) => (
          <LinhaDaPessoa key={pessoa.id} pessoa={pessoa} />
        ))}
      </ul>
    </Cartao>
  )
}

/** O telefone, ou por que ele não aparece (DIZ-001-R02). */
function LinhaDaPessoa({ pessoa, deHoje = false }: { pessoa: Aniversariante; deHoje?: boolean }) {
  const { contato, observacaoContato } = pessoa
  const { dia, mes } = pessoa.aniversario
  const detalhes = [contato.telefone === null ? null : contato.responsavel, observacaoContato]
  return (
    <li className="flex min-h-16 flex-wrap items-center gap-x-3 py-2 @3xl:flex-nowrap @3xl:gap-x-4">
      <DiaEmBloco
        dia={dia}
        legenda={MESES[mes - 1]!.slice(0, 3)}
        data={diaEMes(dia, mes)}
        tom={deHoje ? 'hoje' : 'comum'}
      />
      <div className="min-w-0 flex-1 basis-[calc(100%-60px)] @3xl:basis-0">
        <Link
          href={`/dizimo/dizimistas/${pessoa.id}`}
          prefetch={false}
          // A área de toque passa do texto, sem afastar as linhas.
          className="relative text-subtitulo text-tinta underline-offset-4 before:absolute before:inset-x-0 before:-inset-y-3 hover:underline"
        >
          {pessoa.nome}
        </Link>
        <span className="block text-rotulo font-normal text-tinta-fraca">
          Código {pessoa.codigo}
        </span>
        {detalhes.map((texto) =>
          texto ? (
            <span key={texto} className="block text-rotulo font-normal text-tinta-fraca">
              {texto}
            </span>
          ) : null,
        )}
      </div>
      <span className="pl-[60px] text-rotulo font-normal text-tinta-fraca tabular-nums @3xl:max-w-[130px] @3xl:shrink-0 @3xl:pl-0 @3xl:text-right">
        {contato.telefone === null ? contato.aviso : formatarTelefone(contato.telefone)}
      </span>
    </li>
  )
}
