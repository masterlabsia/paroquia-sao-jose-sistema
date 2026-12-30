import postgres from 'postgres'
import { describe, expect, it } from 'vitest'

import { CONTA_SEM_PAPEL } from '../setup/matriz-rbac'

describe('auditoria da conta', () => {
  it('troca de senha e de e-mail ficam registradas, sem o valor', async () => {
    const sql = postgres(process.env.DATABASE_URL_INTROSPECCAO!, { max: 1 })
    try {
      // Desfeito no fim: nem a conta do seed nem o log guardam o teste.
      await sql.begin(async (tx) => {
        const mudou = async (alteracao: ReturnType<typeof tx>) => {
          const [{ antes }] = await tx`select coalesce(max(id), 0) as antes from public.audit_log`
          await tx`update auth.users set ${alteracao} where email like ${'%' + CONTA_SEM_PAPEL}`
          return tx`
            select l.ator_origem, l.acao, l.entidade, l.campos_sensiveis_alterados, l.payload_diff
              from public.audit_log l where l.id > ${antes}`
        }
        const registro = (campo: string) => [
          {
            ator_origem: 'supabase_auth',
            acao: 'update',
            entidade: 'conta',
            campos_sensiveis_alterados: [campo],
            payload_diff: null,
          },
        ]
        expect([...(await mudou(tx`encrypted_password = 'x'`))]).toEqual(registro('senha'))
        expect([...(await mudou(tx`email = ${'novo-' + CONTA_SEM_PAPEL}`))]).toEqual(
          registro('email'),
        )
        // Entrar no sistema também altera a linha, e não é troca de nada.
        expect([...(await mudou(tx`last_sign_in_at = now()`))]).toEqual([])
        throw new Error('desfazer')
      })
    } catch (erro) {
      if ((erro as Error).message !== 'desfazer') throw erro
    } finally {
      await sql.end()
    }
  })
})
