import 'server-only'

import { sql } from 'drizzle-orm'

import { comContextoAdmin } from '@/lib/db/admin/wrapper'

// ---------------------------------------------------------------------------
// CAMINHO B — as cinco regras que não se quebram (CLAUDE.md):
//
//   1. Vive só aqui, em `lib/db/admin`.
//   2. Toda função exportada tem prefixo `adminQuery_`.
//   3. Nunca devolve dado individual sem autorização verificada na aplicação.
//   4. Toda função registra em `audit_log` — garantido por `comContextoAdmin`.
//   5. Alterar este módulo exige revisão dedicada.
//
// Consulta nova só entra por necessidade explícita: na dúvida, caminho A.
// ---------------------------------------------------------------------------

export interface LinhaCoberturaRls {
  tabela: string
  rls_habilitada: boolean
  policies: number
  tem_trigger_auditoria: boolean
}

/**
 * Cobertura de RLS, tabela a tabela. Saída agregada e estrutural: nomes de
 * tabela e contagens, nenhum dado de pessoa — respeita a regra 3 por desenho,
 * não por disciplina de quem chama.
 *
 * A saída vai para `docs/runbook.md` a cada deploy de fase (plano §5.2).
 */
export async function adminQuery_verificarCoberturaRls(
  origem = 'job:verificacao-de-fase',
): Promise<LinhaCoberturaRls[]> {
  return comContextoAdmin(
    { origem, entidade: 'cobertura_rls', detalhe: { escopo: 'schema public' } },
    async (tx) => {
      const resultado = await tx.execute(sql`
        select
          c.relname::text                                as tabela,
          c.relrowsecurity                               as rls_habilitada,
          (select count(*) from pg_policy p
            where p.polrelid = c.oid)::int               as policies,
          exists (
            select 1 from pg_trigger t
             where t.tgrelid = c.oid
               and not t.tgisinternal
               and t.tgfoid = 'public.fn_audit()'::regprocedure
          )                                              as tem_trigger_auditoria
        from pg_class c
        where c.relnamespace = 'public'::regnamespace
          and c.relkind = 'r'
        order by c.relname
      `)

      return resultado as unknown as LinhaCoberturaRls[]
    },
  )
}

export interface LinhaResumoDizimo {
  competencia: string
  contribuintes: number
  total: string
}

/**
 * Total do dízimo por mês, para o Conselho Econômico (SDD 001, seção 7).
 *
 * Regra 3 por desenho: sem nome, código, lote ou forma. Total de um lote
 * pequeno, ou de uma forma que só uma pessoa usou, seria o valor dela.
 */
export async function adminQuery_resumoDizimo(
  atorId: string,
  ano: number,
): Promise<LinhaResumoDizimo[]> {
  return comContextoAdmin(
    { atorId, origem: 'app:resumo-dizimo', entidade: 'contribuicao', detalhe: { ano } },
    async (tx) => {
      const resultado = await tx.execute(sql`
        select to_char(c.competencia, 'YYYY-MM-DD')   as competencia,
               count(distinct c.dizimista_id)::int    as contribuintes,
               sum(c.valor)::text                     as total
          from public.contribuicao c
         where c.estornado_em is null
           and c.competencia >= make_date(${ano}::int, 1, 1)
           and c.competencia <  make_date(${ano}::int + 1, 1, 1)
         group by c.competencia
         order by c.competencia
      `)

      return resultado as unknown as LinhaResumoDizimo[]
    },
  )
}
