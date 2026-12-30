-- =====================================================================
-- 0017 — Indicar outra pessoa para conferir ou fechar (DIZ-004, R05, R06 e R09)
-- =====================================================================
-- Sem isto, um lote cuja dona perdeu o acesso não fecharia nunca, e quem foi
-- embora sem aprovar prenderia os outros.
--
-- Uma tabela para as duas indicações. Vale a última de cada caso, e as antigas
-- ficam: são o histórico.
--
-- Erros que a aplicação traduz:
--   PS014  essa pessoa não pode ser indicada
--   PS015  não falta a aprovação de quem seria substituído

create table public.lote_indicacao (
  id           uuid primary key default gen_random_uuid(),
  lote_id      uuid not null references public.lote_lancamento(id),
  -- Quem trabalhou no lote e será substituído. Nulo: a indicação é para fechar.
  no_lugar_de  uuid references auth.users(id),
  indicado     uuid not null references auth.users(id),
  motivo       text not null,
  indicado_por uuid not null references auth.users(id),
  -- `clock_timestamp`: com duas indicações na fila da trava, `now()` seria a hora
  -- em que cada uma começou a esperar, e a última poderia parecer a primeira.
  indicado_em  timestamptz not null default clock_timestamp(),

  constraint lote_indicacao_motivo check (length(btrim(motivo)) between 10 and 500)
);

create index lote_indicacao_lote on public.lote_indicacao (lote_id, no_lugar_de, indicado_em desc);

alter table public.lote_indicacao enable row level security;

create policy lote_indicacao_leitura
  on public.lote_indicacao for select to authenticated
  using (
    (select public.tem_papel(
      array['paroco', 'admin', 'tesouraria', 'pastoral_dizimo']::public.papel_sistema[]))
    or (
      (select public.secretaria_registra())
      and exists (select 1 from public.lote_lancamento l
                   where l.id = lote_id and l.aberto_por = (select auth.uid()))
    )
  );

-- Ninguém escreve direto: só as duas funções abaixo.
revoke all on public.lote_indicacao from public, anon, authenticated, service_role;
grant select on public.lote_indicacao to authenticated;

create trigger lote_indicacao_audit
  after insert or update or delete on public.lote_indicacao
  for each row execute function public.fn_audit('motivo');


-- ---------------------------------------------------------------------
-- 1. Quem fecha e quem confere
-- ---------------------------------------------------------------------
-- `security invoker`: pela API, valem as policies de quem chama.

create or replace function public.quem_fecha_o_lote(p_lote uuid)
returns uuid
language sql
stable
set search_path = ''
as $$
  select coalesce(
           (select i.indicado from public.lote_indicacao i
             where i.lote_id = p_lote and i.no_lugar_de is null
             order by i.indicado_em desc limit 1),
           l.aberto_por)
    from public.lote_lancamento l where l.id = p_lote;
$$;

-- Cada pessoa que trabalhou, menos quem fecha, e quem confere por ela: ela mesma,
-- ou a última indicada. Se a indicada passou a fechar, volta a ser ela mesma.
create or replace function public.conferentes_do_lote(p_lote uuid)
returns table (trabalhou uuid, confere uuid)
language sql
stable
set search_path = ''
as $$
  select q.pessoa,
         coalesce(
           (select nullif(i.indicado, f.pessoa) from public.lote_indicacao i
             where i.lote_id = p_lote and i.no_lugar_de = q.pessoa
             order by i.indicado_em desc limit 1),
           q.pessoa)
    from (select public.quem_fecha_o_lote(p_lote) as pessoa) f
    join public.quem_trabalhou_no_lote(p_lote) q on q.pessoa <> f.pessoa;
$$;

revoke execute on function public.quem_fecha_o_lote(uuid), public.conferentes_do_lote(uuid)
  from public, anon, service_role;
grant execute on function public.quem_fecha_o_lote(uuid), public.conferentes_do_lote(uuid)
  to authenticated;


-- Uma linha por pessoa, mesmo que ela confira por si e por outra.
create or replace function public.quem_aprova_o_lote(p_lote uuid)
returns table (pessoa uuid, aprovado_em timestamptz)
language sql
stable
set search_path = ''
as $$
  select distinct c.confere, a.aprovado_em
    from public.conferentes_do_lote(p_lote) c
    left join public.lote_aprovacao a
      on a.lote_id = p_lote and a.pessoa = c.confere and a.caiu_em is null;
$$;


-- O corpo é o do 0016. Muda quem é "quem fecha".
create or replace function public.fn_lote_regras()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ator   uuid := auth.uid();
  v_contou boolean;
  v_pediu  boolean;
  v_fecha  boolean;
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

  new.justificativa := nullif(btrim(new.justificativa), '');
  v_contou := (new.contado_dinheiro, new.contado_debito, new.contado_credito, new.justificativa)
              is distinct from
              (old.contado_dinheiro, old.contado_debito, old.contado_credito, old.justificativa);
  v_pediu := new.conferencia_pedida_em is distinct from old.conferencia_pedida_em;
  v_fecha := new.status <> 'aberto'::public.status_lote;

  if (v_contou or v_pediu or v_fecha) and v_ator <> public.quem_fecha_o_lote(old.id) then
    raise exception 'lote: só quem fecha conta e pede a conferência.'
      using errcode = 'PS009';
  end if;

  if v_fecha then
    -- A linha do lote já está travada pelo próprio update, e registrar, estornar
    -- e aprovar pedem a mesma trava. Nada muda depois destas duas conferências.
    if exists (select 1 from public.quem_aprova_o_lote(old.id) q
                where q.aprovado_em is null or v_contou or v_pediu) then
      raise exception 'lote: falta a aprovação de quem trabalhou nele.' using errcode = 'PS010';
    end if;
    new.status := case when public.lote_diverge(new) then 'divergente' else 'fechado' end;
    new.fechado_por := coalesce(v_ator, new.fechado_por);
    new.fechado_em := now();
    new.sem_conferencia := not exists (select 1 from public.quem_aprova_o_lote(old.id));
    return new;
  end if;

  if v_contou or v_pediu then
    if new.conferencia_pedida_em is null then
      raise exception 'lote: o contado entra com o pedido de conferência, que não se desfaz.'
        using errcode = '23514';
    end if;
    if not exists (select 1 from public.quem_aprova_o_lote(old.id)) then
      raise exception 'lote: não há a quem pedir a conferência.' using errcode = 'PS011';
    end if;
    perform public.lote_diverge(new);
    if old.conferencia_pedida_em is null or v_contou then
      new.conferencia_pedida_em := now();
      new.conferencia_pedida_por := coalesce(v_ator, new.conferencia_pedida_por);
      new.versao := old.versao + 1;
    else
      -- Pediu de novo, sem mudar nada: vale o pedido que já existe.
      new.conferencia_pedida_em := old.conferencia_pedida_em;
    end if;
  end if;

  if new.versao <> old.versao then
    update public.lote_aprovacao a set caiu_em = now()
     where a.lote_id = old.id and a.caiu_em is null;
  end if;
  return new;
end;
$$;


-- O corpo é o do 0016, mais quem pode ser indicado e a Secretaria.
create or replace function public.aprovar_lote(p_lote uuid, p_versao integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ator uuid := auth.uid();
  v_lote public.lote_lancamento;
begin
  select * into v_lote from public.lote_lancamento l where l.id = p_lote for no key update;
  if not found then
    raise exception 'lote: não encontrado.' using errcode = 'P0002';
  end if;
  -- A Secretaria aprova o lote que abriu, se o fechamento passou a outra pessoa.
  if not (
    public.tem_papel(array['pastoral_dizimo', 'paroco', 'admin']::public.papel_sistema[])
    or (public.secretaria_registra() and v_lote.aberto_por = v_ator)
  ) then
    raise exception 'lote: sem permissão para aprovar.' using errcode = '42501';
  end if;
  if v_lote.status <> 'aberto'::public.status_lote then
    raise exception 'lote: já foi fechado.' using errcode = 'PS003';
  end if;
  if v_ator = public.quem_fecha_o_lote(p_lote) then
    raise exception 'lote: quem fecha não aprova.' using errcode = 'PS012';
  end if;
  if not exists (select 1 from public.quem_aprova_o_lote(p_lote) q where q.pessoa = v_ator) then
    raise exception 'lote: só aprova quem trabalhou nele ou foi indicado.' using errcode = '42501';
  end if;
  if v_lote.conferencia_pedida_em is null then
    raise exception 'lote: a conferência ainda não foi pedida.' using errcode = 'PS011';
  end if;
  if p_versao is distinct from v_lote.versao then
    raise exception 'lote: mudou depois que a tela o mostrou.' using errcode = 'PS013';
  end if;
  perform public.lote_diverge(v_lote);

  insert into public.lote_aprovacao (lote_id, pessoa) values (p_lote, v_ator)
  on conflict (lote_id, pessoa) where caiu_em is null do nothing;
end;
$$;


-- ---------------------------------------------------------------------
-- 2. Indicar
-- ---------------------------------------------------------------------
-- `security definer` porque ninguém escreve em `lote_indicacao`.

-- A lista da tela. `fecha`: pode receber também o fechamento.
create or replace function public.quem_pode_ser_indicado()
returns table (id uuid, nome text, fecha boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, e.nome, public.tem_papel(array['pastoral_dizimo']::public.papel_sistema[], e.id)
    from public.nomes_da_equipe() e
   where public.tem_papel(
           array['pastoral_dizimo', 'paroco', 'admin']::public.papel_sistema[], e.id);
$$;

revoke execute on function public.quem_pode_ser_indicado() from public, anon, service_role;
grant execute on function public.quem_pode_ser_indicado() to authenticated;


create or replace function public.indicar_conferente(
  p_lote uuid, p_no_lugar_de uuid, p_indicado uuid, p_motivo text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ator  uuid := auth.uid();
  v_lote  public.lote_lancamento;
  v_fecha uuid;
begin
  select * into v_lote from public.lote_lancamento l where l.id = p_lote for no key update;
  v_fecha := public.quem_fecha_o_lote(p_lote);
  if not (
    public.tem_papel(array['paroco', 'admin']::public.papel_sistema[])
    or (coalesce(v_ator = v_fecha, false)
        and (public.tem_papel(array['pastoral_dizimo']::public.papel_sistema[])
             or public.secretaria_registra()))
  ) then
    raise exception 'lote: sem permissão para indicar.' using errcode = '42501';
  end if;
  if v_lote.id is null then
    raise exception 'lote: não encontrado.' using errcode = 'P0002';
  end if;
  if v_lote.status <> 'aberto'::public.status_lote then
    raise exception 'lote: já foi fechado.' using errcode = 'PS003';
  end if;
  if p_indicado = v_fecha then
    raise exception 'lote: quem fecha não confere.' using errcode = 'PS012';
  end if;
  if not public.tem_papel(
       array['pastoral_dizimo', 'paroco', 'admin']::public.papel_sistema[], p_indicado) then
    raise exception 'lote: essa pessoa não pode conferir.' using errcode = 'PS014';
  end if;
  if not exists (select 1 from public.quem_aprova_o_lote(p_lote) q
                  where q.pessoa = p_no_lugar_de and q.aprovado_em is null)
     or p_indicado = p_no_lugar_de then
    raise exception 'lote: não falta a aprovação dessa pessoa.' using errcode = 'PS015';
  end if;

  -- Quem sai pode estar conferindo por si e por outros: passa tudo.
  insert into public.lote_indicacao (lote_id, no_lugar_de, indicado, motivo, indicado_por)
  select p_lote, c.trabalhou, p_indicado, btrim(p_motivo), v_ator
    from public.conferentes_do_lote(p_lote) c
   where c.confere = p_no_lugar_de;
end;
$$;


create or replace function public.passar_fechamento(p_lote uuid, p_indicado uuid, p_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lote public.lote_lancamento;
begin
  if not public.tem_papel(array['paroco', 'admin']::public.papel_sistema[]) then
    raise exception 'lote: só o Pároco ou a Administração passa o fechamento.'
      using errcode = '42501';
  end if;
  select * into v_lote from public.lote_lancamento l where l.id = p_lote for no key update;
  if not found then
    raise exception 'lote: não encontrado.' using errcode = 'P0002';
  end if;
  if v_lote.status <> 'aberto'::public.status_lote then
    raise exception 'lote: já foi fechado.' using errcode = 'PS003';
  end if;
  if p_indicado = public.quem_fecha_o_lote(p_lote)
     or not public.tem_papel(array['pastoral_dizimo']::public.papel_sistema[], p_indicado) then
    raise exception 'lote: essa pessoa não pode receber o fechamento.' using errcode = 'PS014';
  end if;

  insert into public.lote_indicacao (lote_id, indicado, motivo, indicado_por)
  values (p_lote, p_indicado, btrim(p_motivo), auth.uid());
end;
$$;

revoke execute on function public.indicar_conferente(uuid, uuid, uuid, text),
  public.passar_fechamento(uuid, uuid, text) from public, anon, service_role;
grant execute on function public.indicar_conferente(uuid, uuid, uuid, text),
  public.passar_fechamento(uuid, uuid, text) to authenticated;


-- ---------------------------------------------------------------------
-- 3. O histórico
-- ---------------------------------------------------------------------
-- O corpo é o do 0016, mais as indicações.
create or replace function public.historico_do_registro(p_entidade text, p_id uuid)
returns table (ocorrido_em timestamptz, quem text, acao text, entidade text, campos text[],
               detalhe text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_ids uuid[];
begin
  if p_entidade = 'dizimista' then
    if not public.tem_papel(
      array['pastoral_dizimo', 'secretaria', 'paroco', 'admin']::public.papel_sistema[]) then
      return;
    end if;
    select array[d.id, d.pessoa_id] into v_ids from public.dizimista d where d.id = p_id;
    v_ids := v_ids || array(
      select c.id from public.cartao_aniversario c where c.dizimista_id = p_id);
    -- Que houve contribuição já é dado de contribuição: a Secretaria não vê.
    if public.tem_papel(array['pastoral_dizimo', 'paroco', 'admin']::public.papel_sistema[]) then
      v_ids := v_ids || array(select c.id from public.contribuicao c where c.dizimista_id = p_id);
    end if;

  elsif p_entidade = 'lote_lancamento' then
    if not (
      public.tem_papel(
        array['pastoral_dizimo', 'tesouraria', 'paroco', 'admin']::public.papel_sistema[])
      or (public.secretaria_registra() and exists (
        select 1 from public.lote_lancamento l where l.id = p_id and l.aberto_por = auth.uid()))
    ) then
      return;
    end if;
    v_ids := array[p_id] || array(select c.id from public.contribuicao c where c.lote_id = p_id)
             || array(select a.id from public.lote_aprovacao a where a.lote_id = p_id)
             || array(select i.id from public.lote_indicacao i where i.lote_id = p_id);

  else
    raise exception 'historico: registro sem histórico na tela.' using errcode = '22023';
  end if;

  return query
    select a.ocorrido_em,
           coalesce(nullif(btrim(u.raw_user_meta_data ->> 'nome'), ''), a.ator_origem, 'Sem nome'),
           -- Assinar e desfazer mudam as mesmas colunas. Como valor nenhum sai
           -- daqui, quem distingue os dois é a ação.
           case
             when a.entidade <> 'cartao_aniversario' then a.acao
             when a.payload_diff ? 'entregue_em' then
               case when a.payload_diff -> 'entregue_em' ->> 'depois' is null
                 then 'desfez_entrega' else 'entregou' end
             when a.payload_diff -> 'assinado_em' ->> 'depois' is null then 'desfez_assinatura'
             else 'assinou'
           end,
           a.entidade,
           array(select jsonb_object_keys(coalesce(a.payload_diff, '{}'::jsonb))
                 union
                 select unnest(coalesce(a.campos_sensiveis_alterados, '{}'))
                 order by 1),
           case a.entidade
             -- De quem era a aprovação: quem a derrubou é o ator da linha.
             when 'lote_aprovacao' then (
               select e.nome from public.lote_aprovacao x
                 join public.nomes_da_equipe() e on e.id = x.pessoa
                where x.id = a.entidade_id)
             -- O motivo sai aqui, e só ele: a SPEC pede que o histórico o conte.
             when 'lote_indicacao' then (
               select e.nome || coalesce(' para conferir no lugar de ' || f.nome, ' para fechar')
                      || ': ' || i.motivo
                 from public.lote_indicacao i
                 join public.nomes_da_equipe() e on e.id = i.indicado
                 left join public.nomes_da_equipe() f on f.id = i.no_lugar_de
                where i.id = a.entidade_id)
           end
      from public.audit_log a
      left join auth.users u on u.id = a.ator_id
     where a.entidade in ('dizimista', 'pessoa', 'contribuicao', 'lote_lancamento',
                          'cartao_aniversario', 'lote_aprovacao', 'lote_indicacao')
       and a.entidade_id = any (v_ids)
       and a.acao in ('insert', 'update')
     order by a.ocorrido_em desc, a.id desc;
end;
$$;

notify pgrst, 'reload schema';
