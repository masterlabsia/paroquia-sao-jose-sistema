import type { Metadata } from 'next'
import { IBM_Plex_Mono, Source_Sans_3 } from 'next/font/google'
import { cookies } from 'next/headers'

import { COOKIE_TEMA, lerTema } from '@/lib/tema'
import { cn } from '@/lib/utils'

import './globals.css'

// Source Sans 3 em tudo; IBM Plex Mono só em coordenada, CPF, valor, data, hora
// e código. Os nomes das variáveis batem com os tokens de globals.css.
const fonteSans = Source_Sans_3({
  variable: '--fonte-sans',
  subsets: ['latin', 'latin-ext'],
  display: 'swap',
})

const fonteMono = IBM_Plex_Mono({
  variable: '--fonte-mono',
  weight: ['400', '500', '600'],
  subsets: ['latin', 'latin-ext'],
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Paróquia São José',
  description: 'Sistema de gestão paroquial',
  // Sistema interno: nem a tela de login aparece em buscador.
  robots: { index: false, follow: false },
}

export default async function RootLayout({ children }: LayoutProps<'/'>) {
  const tema = lerTema((await cookies()).get(COOKIE_TEMA)?.value)

  // `lang="pt-BR"`: o projeto inteiro é em português do Brasil, e leitor de tela
  // que pronuncia português com fonemas de inglês é falha de acessibilidade.
  return (
    <html
      lang="pt-BR"
      className={cn(fonteSans.variable, fonteMono.variable, 'h-full', tema === 'escuro' && 'dark')}
    >
      <body className="min-h-full">{children}</body>
    </html>
  )
}
