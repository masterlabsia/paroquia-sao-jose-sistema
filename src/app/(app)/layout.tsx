import { cookies } from 'next/headers'

import { Menu } from '@/componentes/menu'
import { menuPorGrupo } from '@/lib/auth/navegacao'
import { ROTULO_PAPEL, papelPrincipal } from '@/lib/auth/papeis'
import { obterNome, obterPapeis } from '@/lib/auth/sessao'
import { COOKIE_MENU, lerMenuRecolhido } from '@/lib/menu-recolhido'
import { COOKIE_TEMA, lerTema } from '@/lib/tema'
import { MODULOS } from '@/modules/registro'

import { alternarTema, sair } from './acoes'

export default async function LayoutApp({ children }: LayoutProps<'/'>) {
  const nome = await obterNome()
  const papeis = await obterPapeis()
  const jarra = await cookies()
  const tema = lerTema(jarra.get(COOKIE_TEMA)?.value)

  const principal = papelPrincipal(papeis)

  return (
    <div className="flex min-h-screen flex-col md:flex-row print:block print:min-h-0">
      <Menu
        grupos={menuPorGrupo(MODULOS, papeis)}
        nome={nome}
        papel={principal ? ROTULO_PAPEL[principal] : 'Sem papel atribuído'}
        tema={tema}
        recolhidoInicial={lerMenuRecolhido(jarra.get(COOKIE_MENU)?.value)}
        aoSair={sair}
        aoAlternarTema={alternarTema}
      />
      <main className="min-w-0 flex-1 px-4 py-6 md:px-8 print:p-0">
        <div className="mx-auto w-full max-w-[1200px]">{children}</div>
      </main>
    </div>
  )
}
