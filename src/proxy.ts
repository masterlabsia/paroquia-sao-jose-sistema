import type { NextRequest } from 'next/server'

import { rotasSensiveis } from '@/lib/auth/navegacao'
import { atualizarSessao } from '@/lib/supabase/proxy'
import { MODULOS } from '@/modules/registro'

// No Next 16 `middleware.ts` foi renomeado para `proxy.ts` e a função exportada
// passou a se chamar `proxy`. O plano §3 ainda diz `middleware.ts` — corrigir.
//
// Outra mudança do 16: Proxy roda no runtime **Node.js** por padrão, não mais
// em Edge. A proibição do plano §3.5 ("nada de lib/db/admin aqui") continua
// valendo, mas por outro motivo: isto roda em toda requisição, e abrir conexão
// de banco nesse ponto multiplica pressão no pool sem ganho nenhum.

// Derivado dos manifestos, não de uma lista MODULOS_SENSIVEIS à parte: módulo
// novo declara `sensivel: true` e não edita arquivo central (plano §3.2).
const SENSIVEIS = rotasSensiveis(MODULOS)

export async function proxy(request: NextRequest) {
  return atualizarSessao(request, SENSIVEIS)
}

export const config = {
  // O matcher PRECISA excluir estáticos. Sem isso cada asset renova o carimbo
  // de atividade e o timer de 30 minutos nunca dispara (plano §3.5).
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|imagens/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$).*)',
  ],
}
