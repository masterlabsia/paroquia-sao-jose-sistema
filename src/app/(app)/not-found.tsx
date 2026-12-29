import Link from 'next/link'

import { CabecalhoPagina } from '@/componentes/cabecalho-pagina'

export default function NaoEncontrado() {
  return (
    <div className="flex flex-col items-start gap-4">
      <CabecalhoPagina
        titulo="Página não encontrada"
        descricao="O endereço não existe, ou não está disponível para o seu acesso. Se você esperava encontrar algo aqui, fale com a secretaria."
      />
      <Link
        href="/"
        className="inline-flex min-h-11 items-center text-apoio text-azul underline underline-offset-4"
      >
        Voltar ao Painel
      </Link>
    </div>
  )
}
