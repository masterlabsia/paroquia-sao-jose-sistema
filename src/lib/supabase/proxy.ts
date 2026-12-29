import 'server-only'

import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

import {
  CABECALHO_AUTOMATICO,
  COOKIE_ATIVIDADE,
  OPCOES_CARIMBO,
  expirouPorInatividade,
  lerCarimbo,
} from '@/lib/auth/inatividade'
import { ehRotaSensivel } from '@/lib/auth/navegacao'
import type { Database } from '@/lib/db/tipos-supabase'

const ROTAS_PUBLICAS = ['/login', '/conta/mfa', '/auth']

function ehPublica(caminho: string): boolean {
  return ROTAS_PUBLICAS.some((rota) => caminho === rota || caminho.startsWith(`${rota}/`))
}

/** Leva os cookies já escritos para uma resposta de redirect (ver nota abaixo). */
function redirecionarPreservandoCookies(destino: URL, resposta: NextResponse): NextResponse {
  const redirect = NextResponse.redirect(destino)
  for (const cookie of resposta.cookies.getAll()) {
    redirect.cookies.set(cookie)
  }
  return redirect
}

function recusarPreservandoCookies(motivo: string | null, resposta: NextResponse): NextResponse {
  const recusa = NextResponse.json({ motivo }, { status: 401 })
  for (const cookie of resposta.cookies.getAll()) {
    recusa.cookies.set(cookie)
  }
  return recusa
}

export async function atualizarSessao(
  request: NextRequest,
  rotasSensiveis: readonly string[],
): Promise<NextResponse> {
  // ARMADILHA Nº 1 (plano §3.4): esta é A resposta. Os cookies de rotação do
  // refresh token são escritos NELA, e é ELA que precisa voltar. Criar um
  // `NextResponse` novo depois do `getUser()` sem copiar os cookies perde o
  // token rotacionado — o sintoma é deslogamento aleatório mais ou menos de
  // hora em hora, impossível de reproduzir em dev porque ninguém fica uma hora
  // seguida logado enquanto desenvolve.
  let resposta = NextResponse.next({ request })

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(paraGravar) {
          for (const { name, value } of paraGravar) {
            request.cookies.set(name, value)
          }
          resposta = NextResponse.next({ request })
          for (const { name, value, options } of paraGravar) {
            resposta.cookies.set(name, value, options)
          }
        },
      },
    },
  )

  // ARMADILHA Nº 2: sempre `getUser()`, nunca `getSession()`. `getSession()` lê
  // o cookie sem validar a assinatura — é forjável.
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const caminho = request.nextUrl.pathname
  // Tela que se atualiza sozinha. O cabeçalho só tira direitos de quem o manda:
  // não renova o relógio e recebe 401 no lugar do login.
  const automatica = request.headers.has(CABECALHO_AUTOMATICO)

  if (!user) {
    if (ehPublica(caminho)) return resposta
    if (automatica) return recusarPreservandoCookies(null, resposta)
    const destino = new URL('/login', request.url)
    destino.searchParams.set('proximo', caminho)
    return redirecionarPreservandoCookies(destino, resposta)
  }

  if (caminho === '/login') {
    return redirecionarPreservandoCookies(new URL('/', request.url), resposta)
  }

  // ---- Expiração por inatividade (plano §3.5) ----
  // O Supabase não tem isso: o access token expira em 1h, mas o refresh token
  // rotaciona indefinidamente, então uma aba aberta fica logada para sempre.
  const agora = Date.now()
  const ultima = lerCarimbo(request.cookies.get(COOKIE_ATIVIDADE)?.value)

  if (
    ultima !== null &&
    expirouPorInatividade(ultima, agora) &&
    ehRotaSensivel(caminho, rotasSensiveis)
  ) {
    // Encerra a sessão DE VERDADE. Só redirecionar não bastava: com a sessão
    // viva, `/login` devolvia para o Painel com o carimbo renovado e a segunda
    // tentativa abria o módulo sensível sem senha. `local` derruba só este
    // aparelho; o `setAll` acima grava os cookies apagados em `resposta`.
    await supabase.auth.signOut({ scope: 'local' })

    if (automatica) {
      const recusa = recusarPreservandoCookies('inatividade', resposta)
      recusa.cookies.delete(COOKIE_ATIVIDADE)
      return recusa
    }

    const destino = new URL('/login', request.url)
    destino.searchParams.set('motivo', 'inatividade')
    destino.searchParams.set('proximo', caminho)
    const saida = redirecionarPreservandoCookies(destino, resposta)
    saida.cookies.delete(COOKIE_ATIVIDADE)
    return saida
  }

  // Carimba em TODA navegação, não só nas sensíveis: quem passou 40 minutos em
  // Membros e só então abriu Financeiro não deve ser expulso.
  if (!automatica) resposta.cookies.set(COOKIE_ATIVIDADE, String(agora), OPCOES_CARIMBO)

  return resposta
}
