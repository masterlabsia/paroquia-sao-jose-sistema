import Link from 'next/link'

import { CabecalhoPagina } from '@/componentes/cabecalho-pagina'
import { exigirPapel } from '@/lib/auth/guards'
import { podeLerCadastro } from '@/modules/dizimo/servidor/acoes/consultar-dizimistas'
import { MODULOS } from '@/modules/registro'

import { EmConstrucao } from '../em-construcao'

export default async function Pagina() {
  // Primeira linha de toda rota e de toda server action, mesmo com RLS cobrindo.
  const papeis = await exigirPapel(
    'paroco',
    'secretaria',
    'tesouraria',
    'pastoral_dizimo',
    'conselho_economico',
    'admin',
  )
  // Tesouraria e Conselho entram pelos valores, e essas telas ainda não existem.
  if (!podeLerCadastro(papeis)) return <EmConstrucao modulo="dizimo" />

  const modulo = MODULOS.find((m) => m.id === 'dizimo')!
  return (
    <div className="flex flex-col gap-6">
      <CabecalhoPagina titulo={modulo.rotulo} descricao={modulo.descricao} />
      <Link
        href="/dizimo/dizimistas"
        className="max-w-[560px] rounded-cartao border border-linha bg-superficie p-5 shadow-cartao transition-colors hover:border-linha-forte"
      >
        <span className="block text-subtitulo text-tinta">Dizimistas</span>
        <span className="mt-1 block text-apoio text-tinta-fraca">
          Busque por nome ou código, veja o cadastro e o histórico de cada pessoa.
        </span>
      </Link>
    </div>
  )
}
