import { CabecalhoPagina } from '@/componentes/cabecalho-pagina'
import { exigirPapel } from '@/lib/auth/guards'
import { obterUsuario } from '@/lib/auth/sessao'

import { FormularioEmail, FormularioSenha } from './formularios'

export default async function Pagina() {
  await exigirPapel()
  const usuario = await obterUsuario()

  return (
    <div className="flex flex-col gap-6">
      <CabecalhoPagina titulo="Minha conta" descricao="A senha e o e-mail com que você entra." />
      <FormularioSenha />
      <FormularioEmail atual={usuario!.email!} pendente={usuario!.new_email || null} />
    </div>
  )
}
