-- =====================================================================
-- 0009 — Resumo dos lotes (SDD 001, etapa 3)
-- =====================================================================
-- A soma sai do banco porque a API devolve no máximo mil linhas: somar na
-- aplicação as contribuições de um mês cheio perderia as que passassem disso,
-- sem erro nenhum.
--
-- `security invoker`: valem as policies de quem chama. A Secretaria, com a
-- chave ligada, recebe só os próprios lotes.

create or replace function public.resumo_dos_lotes(
  -- Sem período: os que estão abertos, de qualquer data.
  p_inicio date default null,
  p_fim    date default null
)
returns table (
  id            uuid,
  origem        public.origem_lote,
  data          date,
  horario       time,
  status        public.status_lote,
  contribuicoes integer,
  total         numeric
)
language sql
stable
set search_path = ''
as $$
  select l.id, l.origem, l.data, l.horario, l.status,
         count(c.id)::integer, coalesce(sum(c.valor), 0)
    from public.lote_lancamento l
    left join public.contribuicao c on c.lote_id = l.id and c.estornado_em is null
   where case when p_inicio is null then l.status = 'aberto'::public.status_lote
              else l.data between p_inicio and p_fim end
   group by l.id
   order by l.data desc, l.horario desc nulls last, l.aberto_em desc;
$$;

revoke execute on function public.resumo_dos_lotes(date, date) from public, anon, service_role;
grant execute on function public.resumo_dos_lotes(date, date) to authenticated;

notify pgrst, 'reload schema';
