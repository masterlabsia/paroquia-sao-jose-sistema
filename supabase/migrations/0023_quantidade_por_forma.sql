-- =====================================================================
-- 0023 — Quantas contribuições em cada forma (DIZ-002-R01 e R04)
-- =====================================================================
-- "10x PIX", ao lado do valor. Sai na mesma consulta das somas, pelo motivo do 0021.
-- As quatro quantidades somam `contribuicoes`: cada mês registrado é uma contribuição.

-- O corpo é o do 0021, mais as quatro contagens. Colunas novas pedem `drop`.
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
  pix           numeric,
  quantas_dinheiro integer,
  quantas_debito   integer,
  quantas_credito  integer,
  quantas_pix      integer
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
         coalesce(sum(c.valor) filter (where c.forma = 'pix'), 0),
         (count(c.id) filter (where c.forma = 'dinheiro'))::integer,
         (count(c.id) filter (where c.forma = 'debito'))::integer,
         (count(c.id) filter (where c.forma = 'credito'))::integer,
         (count(c.id) filter (where c.forma = 'pix'))::integer
    from public.lote_lancamento l
    left join public.contribuicao c on c.lote_id = l.id and c.estornado_em is null
   where case when p_inicio is null then l.status = 'aberto'::public.status_lote
              else l.data between p_inicio and p_fim end
   group by l.id
   order by l.data desc, l.horario desc nulls last, l.aberto_em desc;
$$;

revoke execute on function public.resumo_dos_lotes(date, date) from public, anon, service_role;
grant execute on function public.resumo_dos_lotes(date, date) to authenticated;


-- O corpo é o do 0008, mais `quantas`. Extrato já emitido não tem o campo, e fica como saiu.
create or replace function public.totais_dos_lotes(p_lotes uuid[])
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'contribuicoes', count(*),
    'dizimistas', count(distinct c.dizimista_id),
    'dinheiro', coalesce(sum(c.valor) filter (where c.forma = 'dinheiro'), 0),
    'debito',   coalesce(sum(c.valor) filter (where c.forma = 'debito'), 0),
    'credito',  coalesce(sum(c.valor) filter (where c.forma = 'credito'), 0),
    'pix',      coalesce(sum(c.valor) filter (where c.forma = 'pix'), 0),
    'total',    coalesce(sum(c.valor), 0),
    'quantas', jsonb_build_object(
      'dinheiro', count(*) filter (where c.forma = 'dinheiro'),
      'debito',   count(*) filter (where c.forma = 'debito'),
      'credito',  count(*) filter (where c.forma = 'credito'),
      'pix',      count(*) filter (where c.forma = 'pix')))
    from public.contribuicao c
   where c.lote_id = any (p_lotes) and c.estornado_em is null;
$$;

revoke execute on function public.totais_dos_lotes(uuid[])
  from public, anon, authenticated, service_role;

notify pgrst, 'reload schema';
