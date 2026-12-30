-- =====================================================================
-- 0021 — O resumo dos lotes, também por forma (DIZ-002-R01)
-- =====================================================================
-- A prestação de contas soma o período por forma. A soma sai na mesma consulta da
-- lista de lotes: em duas, uma contribuição no meio faria o total não bater com ela.
-- Sem `security definer`: a RLS continua decidindo que lotes cada papel soma.

-- O corpo é o do 0016, mais as quatro formas. Colunas novas pedem `drop`.
drop function public.resumo_dos_lotes(date, date);

create function public.resumo_dos_lotes(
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
  total         numeric,
  sem_conferencia boolean,
  em_conferencia  boolean,
  dinheiro      numeric,
  debito        numeric,
  credito       numeric,
  pix           numeric
)
language sql
stable
set search_path = ''
as $$
  select l.id, l.origem, l.data, l.horario, l.status,
         count(c.id)::integer, coalesce(sum(c.valor), 0),
         l.sem_conferencia,
         l.status = 'aberto'::public.status_lote and l.conferencia_pedida_em is not null,
         coalesce(sum(c.valor) filter (where c.forma = 'dinheiro'), 0),
         coalesce(sum(c.valor) filter (where c.forma = 'debito'), 0),
         coalesce(sum(c.valor) filter (where c.forma = 'credito'), 0),
         coalesce(sum(c.valor) filter (where c.forma = 'pix'), 0)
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
