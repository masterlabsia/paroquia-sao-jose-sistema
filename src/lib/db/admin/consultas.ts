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
  /** O dia 1 do mês. Mês sem lote não vem. */
  mes: string
  total: string
  /** Nulo abaixo de 5, que a tela escreve "menos de 5". O número não sai do banco. */
  contribuintes: number | null
}

/**
 * Total do dízimo por mês, para o Conselho Econômico (DIZ-002-R06). Pela data do
 * lote, como o Pároco vê em `resumo_dos_lotes`, e não pela competência.
 *
 * Regra 3 por desenho: sem nome, código, lote ou forma. Total de um lote
 * pequeno, ou de uma forma que só uma pessoa usou, seria o valor dela. O mês com um
 * só contribuinte também é, e a SPEC aceitou isso: o total aparece sempre.
 */
export async function adminQuery_resumoDizimo(
  atorId: string,
  ano: number,
): Promise<LinhaResumoDizimo[]> {
  return comContextoAdmin(
    { atorId, origem: 'app:resumo-dizimo', entidade: 'contribuicao', detalhe: { ano } },
    async (tx) => {
      const resultado = await tx.execute(sql`
        select to_char(l.data, 'YYYY-MM') || '-01'    as mes,
               coalesce(sum(c.valor), 0)::text        as total,
               case when count(distinct c.dizimista_id) >= 5
                    then count(distinct c.dizimista_id)::int
               end                                    as contribuintes
          from public.lote_lancamento l
          left join public.contribuicao c on c.lote_id = l.id and c.estornado_em is null
         where l.data >= make_date(${ano}::int, 1, 1)
           and l.data <  make_date(${ano}::int + 1, 1, 1)
         group by 1
         order by 1
      `)

      return resultado as unknown as LinhaResumoDizimo[]
    },
  )
}
