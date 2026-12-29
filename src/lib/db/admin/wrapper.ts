import 'server-only'

import { sql } from 'drizzle-orm'

import { db } from '@/lib/db/admin/conexao'

export interface ContextoAdmin {
  /** Quem pediu. Nulo só quando é job sem humano — e aí `origem` é obrigatória. */
  atorId?: string | null
  /** Ex.: 'job:conciliacao'. Torna impossível ator anônimo silencioso. */
  origem: string
  /** Entidade auditada. */
  entidade: string
  entidadeId?: string | null
  detalhe?: Record<string, unknown>
}

/**
 * Envelope obrigatório de TODA consulta do caminho B.
 *
 * Faz três coisas, e nenhuma é opcional:
 *
 * 1. Abre transação e declara o ator por `set_config(..., true)` — `SET LOCAL`,
 *    escopo de transação. `SET` sem `LOCAL` vazaria o contexto para a próxima
 *    requisição que pegasse a mesma conexão do pool: bug de segurança clássico
 *    e silencioso, em que a ação de um usuário é atribuída a outro.
 *
 * 2. Registra em `audit_log` dentro da MESMA transação. No caminho B a camada 2
 *    (RLS) não existe, então as camadas 1 e 3 são obrigatórias. Registrar aqui,
 *    e não em cada função, é o que torna impossível escrever uma `adminQuery_`
 *    que não audita.
 *
 * 3. Faz o `fn_audit` do banco parar de recusar a escrita — ele exige
 *    `auth.uid()` ou um dos GUCs, e no caminho B não há sessão.
 */
export async function comContextoAdmin<T>(
  contexto: ContextoAdmin,
  consulta: (tx: Parameters<Parameters<typeof db.transaction>[0]>[0]) => Promise<T>,
): Promise<T> {
  if (!contexto.origem) {
    throw new Error('comContextoAdmin: `origem` é obrigatória. Job sem humano também tem nome.')
  }

  return db.transaction(async (tx) => {
    // `true` = SET LOCAL. Ver o item 1 acima.
    await tx.execute(sql`select set_config('app.origem', ${contexto.origem}, true)`)
    if (contexto.atorId) {
      await tx.execute(sql`select set_config('app.ator_id', ${contexto.atorId}, true)`)
    }

    const resultado = await consulta(tx)

    await tx.execute(sql`
      insert into public.audit_log (ator_id, ator_origem, acao, entidade, entidade_id, payload_diff)
      values (
        ${contexto.atorId ?? null}::uuid,
        ${contexto.origem},
        'select_sensivel',
        ${contexto.entidade},
        ${contexto.entidadeId ?? null}::uuid,
        ${JSON.stringify(contexto.detalhe ?? {})}::jsonb
      )
    `)

    return resultado
  })
}
