-- =====================================================================
-- 0011 — Aniversariantes do mês e situação do cartão (DIZ-001, R04 e R05)
-- =====================================================================
-- Os filtros ficam no banco: a API corta em mil linhas, e filtrar na tela
-- perderia gente sem dar erro.
--
-- `security invoker`: valem as policies de quem chama. Quem não lê `pessoa`
-- recebe lista vazia.

create or replace function public.aniversariantes_do_mes(
  p_ano        integer,
  p_mes        integer,
  p_situacao   text    default null,
  p_contribuiu boolean default false
)
returns table (
  id         uuid,
  codigo     integer,
  nome       text,
  dia        smallint,
  situacao   text,
  -- Nulo para quem não pode saber se a pessoa contribuiu.
  contribuiu boolean,
  -- Quantos fazem aniversário no mês, antes dos filtros.
  total      integer
)
language sql
stable
set search_path = ''
as $$
  with do_mes as (
    select d.id, d.codigo, p.nome, p.nascimento_dia as dia,
           case
             when c.assinado_em is null then 'a_preparar'
             when c.entregue_em is not null then 'entregue'
             -- 29/02 vale 28/02 no ano comum.
             when least(
                    make_date(p_ano, p_mes, 1) + (p.nascimento_dia - 1),
                    (make_date(p_ano, p_mes, 1) + interval '1 month - 1 day')::date
                  ) < public.hoje() then 'nao_retirado'
             else 'assinado'
           end as situacao,
           -- O papel é conferido aqui, e não só pela RLS: com a chave ligada, a
           -- Secretaria lê as contribuições dos próprios lotes.
           case when (select public.tem_papel(
                  array['pastoral_dizimo', 'paroco', 'admin']::public.papel_sistema[]))
             then exists (
               select 1 from public.contribuicao k
                where k.dizimista_id = d.id
                  and k.estornado_em is null
                  and k.competencia >=
                      (date_trunc('month', public.hoje()::timestamp) - interval '3 months')::date)
           end as contribuiu,
           (count(*) over ())::integer as total
      from public.pessoa p
      join public.dizimista d on d.pessoa_id = p.id
      left join public.cartao_aniversario c on c.dizimista_id = d.id and c.ano = p_ano
     where p.nascimento_mes = p_mes
       and d.status = 'ativo'::public.status_dizimista
  )
  select m.id, m.codigo, m.nome, m.dia, m.situacao, m.contribuiu, m.total
    from do_mes m
   where (p_situacao is null or m.situacao = p_situacao)
     -- `is not false`: para a Secretaria o indicador é nulo, e o filtro não age.
     and (not coalesce(p_contribuiu, false) or m.contribuiu is not false)
   order by m.codigo;
$$;

revoke execute on function public.aniversariantes_do_mes(integer, integer, text, boolean)
  from public, anon, service_role;
grant execute on function public.aniversariantes_do_mes(integer, integer, text, boolean)
  to authenticated;

notify pgrst, 'reload schema';
