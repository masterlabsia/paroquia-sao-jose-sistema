-- =====================================================================
-- 0015 — Só quem abriu o lote fecha (DIZ-004-R01 e R08)
-- =====================================================================
-- Até aqui, qualquer pessoa da Pastoral fechava qualquer lote. O registro, a
-- correção e o horário da missa continuam com toda a mesa.
--
-- Erro que a aplicação traduz: PS009, quem tentou fechar não é quem abriu.

-- Falso nos que já fecharam: eles são de antes da regra e não ganham a marca.
alter table public.lote_lancamento
  add column sem_conferencia boolean not null default false;

comment on column public.lote_lancamento.sem_conferencia is
  'Só quem fechou trabalhou no lote: não houve segunda conferência. Carimbado no fechamento.';


-- Quem mexeu no dinheiro: registrou, corrigiu ou estornou, mesmo que nada do que
-- fez tenha ficado. Mudar o horário e entregar cartão não contam.
--
-- `security invoker`: pela API, valem as policies de quem chama.
create or replace function public.quem_trabalhou_no_lote(p_lote uuid)
returns table (pessoa uuid)
language sql
stable
set search_path = ''
as $$
  select c.lancado_por from public.contribuicao c where c.lote_id = p_lote
  union
  select c.estornado_por from public.contribuicao c
   where c.lote_id = p_lote and c.estornado_por is not null;
$$;

revoke execute on function public.quem_trabalhou_no_lote(uuid) from public, anon, service_role;
grant execute on function public.quem_trabalhou_no_lote(uuid) to authenticated;


-- O corpo é o do 0007, mais a conferência de quem fecha e a marca.
create or replace function public.fn_lote_regras()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ator     uuid := auth.uid();
  v_dinheiro numeric(12,2);
  v_debito   numeric(12,2);
  v_credito  numeric(12,2);
begin
  if new.data > public.hoje() then
    raise exception 'lote: a data não pode ser futura.' using errcode = '23514';
  end if;

  if tg_op = 'INSERT' then
    if v_ator is not null then new.aberto_por := v_ator; end if;
    new.aberto_em := now();
    new.status := 'aberto';
    return new;
  end if;

  if old.status <> 'aberto'::public.status_lote then
    raise exception 'lote: já foi fechado e não muda mais.' using errcode = 'PS003';
  end if;
  if new.origem is distinct from old.origem
     or new.aberto_por is distinct from old.aberto_por
     or new.aberto_em is distinct from old.aberto_em then
    raise exception 'lote: origem e autoria não mudam.' using errcode = '42501';
  end if;

  if new.status = 'aberto'::public.status_lote then
    return new;
  end if;

  if v_ator is not null and v_ator <> old.aberto_por then
    raise exception 'lote: só quem abriu fecha.' using errcode = 'PS009';
  end if;

  -- Neste ponto a linha do lote já está travada pelo próprio update, e
  -- `fn_contribuicao_regras` pede a mesma trava. Nada entra depois desta soma.
  select coalesce(sum(c.valor) filter (where c.forma = 'dinheiro'), 0),
         coalesce(sum(c.valor) filter (where c.forma = 'debito'), 0),
         coalesce(sum(c.valor) filter (where c.forma = 'credito'), 0)
    into v_dinheiro, v_debito, v_credito
    from public.contribuicao c
   where c.lote_id = old.id and c.estornado_em is null;

  if new.origem <> 'pix_direto' and new.contado_dinheiro is null then
    raise exception 'lote: informe o dinheiro contado.' using errcode = '23514';
  end if;

  new.justificativa := nullif(btrim(new.justificativa), '');
  if (new.origem <> 'pix_direto' and new.contado_dinheiro <> v_dinheiro)
     or new.contado_debito <> v_debito
     or new.contado_credito <> v_credito then
    if coalesce(length(new.justificativa), 0) < 10 then
      raise exception 'lote: o contado não bate com o registrado. Justifique para fechar.'
        using errcode = 'PS002';
    end if;
    new.status := 'divergente';
  else
    new.status := 'fechado';
  end if;

  new.fechado_por := coalesce(v_ator, new.fechado_por);
  new.fechado_em := now();
  new.sem_conferencia := not exists (
    select 1 from public.quem_trabalhou_no_lote(old.id) q where q.pessoa <> new.fechado_por);
  return new;
end;
$$;


-- O do 0009, mais a marca. O tipo de retorno mudou: `replace` não aceita.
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
  sem_conferencia boolean
)
language sql
stable
set search_path = ''
as $$
  select l.id, l.origem, l.data, l.horario, l.status,
         count(c.id)::integer, coalesce(sum(c.valor), 0),
         l.sem_conferencia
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
