import 'server-only'

import { createServerClient } from '@supabase/ssr'
import { cookies, headers } from 'next/headers'

import type { Database } from '@/lib/db/tipos-supabase'

/**
 * Caminho A no servidor (RSC e server actions).
 *
 * Injeta `x-ator-ip` e `x-ator-ua`, e isso não é enfeite. `fn_audit()` lê o IP
 * de `current_setting('request.headers')`, que reflete a requisição que o
 * PostgREST recebeu — e ela sai da server action na Vercel, não do navegador.
 * Sem esses dois cabeçalhos o audit_log registra o IP de egresso da Vercel e
 * user agent `undici`: você auditaria a própria infraestrutura, com aparência
 * de log correto.
 */
export async function criarClienteServidor() {
  const armazemCookies = await cookies()
  const cabecalhos = await headers()

  // `x-forwarded-for` é uma lista; o primeiro é o cliente original.
  const ipReal = cabecalhos.get('x-forwarded-for')?.split(',')[0]?.trim()
  const uaReal = cabecalhos.get('user-agent')?.slice(0, 512)

  const cabecalhosDeAtor: Record<string, string> = {}
  if (ipReal) cabecalhosDeAtor['x-ator-ip'] = ipReal
  if (uaReal) cabecalhosDeAtor['x-ator-ua'] = uaReal

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: { headers: cabecalhosDeAtor },
      cookies: {
        getAll() {
          return armazemCookies.getAll()
        },
        setAll(paraGravar) {
          try {
            for (const { name, value, options } of paraGravar) {
              armazemCookies.set(name, value, options)
            }
          } catch {
            // Em Server Component, `cookies().set()` lança. É esperado: quem
            // persiste a rotação do refresh token é o proxy. Sem este catch,
            // TODA página RSC quebra — e o erro não diz que a causa é essa.
          }
        },
      },
    },
  )
}
