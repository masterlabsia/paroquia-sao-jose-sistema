import { notFound } from 'next/navigation'

import { CabecalhoPagina } from '@/componentes/cabecalho-pagina'
import { Voltar } from '@/componentes/voltar'
import { CompletarUm } from '@/modules/dizimo/cliente/ui/completar-um'
import { consultarUmACompletar } from '@/modules/dizimo/servidor/acoes/consultar-completar'
import { completarCadastro } from '@/modules/dizimo/servidor/acoes/gravar-dizimista'

export default async function Pagina({
  params,
  searchParams,
}: PageProps<'/dizimo/completar/[id]'>) {
  const { id } = await params
  const cadastro = await consultarUmACompletar(id, (await searchParams).falta)
  if (!cadastro) notFound()
  const { nome, codigo, falta, lista } = cadastro

  return (
    <div className="flex flex-col gap-6">
      <Voltar href={lista} para="a lista" />
      <CabecalhoPagina
        titulo={nome}
        descricao={`Código ${codigo}. Preencha o que souber: o resto pode ficar para depois.`}
      />
      <CompletarUm
        // Outra pessoa, outro formulário: nada digitado passa de uma para a outra.
        key={id}
        id={id}
        faltas={cadastro.faltas}
        telefone={cadastro.telefone}
        parecidos={cadastro.parecidos}
        proximo={cadastro.proximo}
        aoSalvar={completarCadastro.bind(null, id, falta)}
      />
    </div>
  )
}
