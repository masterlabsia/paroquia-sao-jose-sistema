import 'server-only'

import { createServerClient } from '@supabase/ssr'
import { cookies, headers } from 'next/headers'

import { ipDoCliente } from '@/lib/auth/ip'
import type { Database } from '@/lib/db/tipos-supabase'

/**
 * Caminho A no servidor (RSC e server actions).
 *
 * Injeta `x-ator-ip` e `x-ator-ua`, e isso não é enfeite. `fn_audit()` lê o IP
 * de `current_setting('request.headers')`, que reflete a requisição que o
 * PostgREST recebeu — e ela sai da server action na Netlify, não do navegador.
 * Sem esses dois cabeçalhos o audit_log registra o IP de egresso da Netlify e
 * user agent `undici`: você auditaria a própria infraestrutura, com aparência
 * de log correto.
 */
export async function criarClienteServidor() {
  const armazemCookies = await cookies()
  const cabecalhos = await headers()

  const ipReal = ipDoCliente(cabecalhos)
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
