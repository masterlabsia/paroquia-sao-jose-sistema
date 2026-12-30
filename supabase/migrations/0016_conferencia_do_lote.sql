-- =====================================================================
-- 0016 — Conferência do lote (DIZ-004, R02 a R04, R07 e R09)
-- =====================================================================
--   aberto  ->  em conferência  ->  fechado ou divergente
--
-- "Em conferência" é o lote aberto com o pedido feito: continua recebendo
-- contribuição. Quem abriu conta e pede; cada pessoa que trabalhou aprova; e só
-- então fecha. Mudou o dinheiro, as aprovações caem.
--
-- Tudo passa pela trava da linha do lote. Por isso `fn_contribuicao_regras`
-- deixa de pedir `for share`: dois registros juntos, os dois com ela, travariam
-- um ao outro na hora de derrubar as aprovações.
--
-- Erros que a aplicação traduz:
--   PS010  falta aprovação
--   PS011  não há conferência: ninguém a pediu, ou não há a quem pedir
--   PS012  quem fecha não aprova
--   PS013  o lote mudou depois que a tela o mostrou

-- ---------------------------------------------------------------------
-- 1. O pedido, no lote
-- ---------------------------------------------------------------------

alter table public.lote_lancamento
  add column conferencia_pedida_em  timestamptz,
  add column conferencia_pedida_por uuid references auth.users(id),
  -- Sobe quando o dinheiro muda durante a conferência. Quem aprova diz qual viu.
  add column versao integer not null default 1,
  add constraint lote_conferencia_completa check (
    (conferencia_pedida_em is null) = (conferencia_pedida_por is null)
  ),
  drop constraint lote_situacao_coerente,
  add constraint lote_situacao_coerente check (
    case
      when status <> 'aberto'::public.status_lote then
        fechado_por is not null and fechado_em is not null
        and (contado_dinheiro is not null or origem = 'pix_direto')
        and (status <> 'divergente' or length(btrim(justificativa)) >= 10)
      when conferencia_pedida_em is not null then
        fechado_por is null and fechado_em is null
        and (contado_dinheiro is not null or origem = 'pix_direto')
      else
        fechado_por is null and fechado_em is null and justificativa is null
        and contado_dinheiro is null and contado_debito is null and contado_credito is null
    end
  );

-- Entra só para dizer "peça", como `status`. A hora e o autor são do trigger.
grant update (conferencia_pedida_em) on public.lote_lancamento to authenticated;


-- ---------------------------------------------------------------------
-- 2. lote_aprovacao
-- ---------------------------------------------------------------------
-- Aprovação que caiu continua na tabela: `caiu_em` diz quando.

create table public.lote_aprovacao (
  id          uuid primary key default gen_random_uuid(),
  lote_id     uuid not null references public.lote_lancamento(id),
  pessoa      uuid not null references auth.users(id),
  aprovado_em timestamptz not null default now(),
  caiu_em     timestamptz
);

create unique index lote_aprovacao_uma_valendo on public.lote_aprovacao (lote_id, pessoa)
  where caiu_em is null;
create index lote_aprovacao_lote on public.lote_aprovacao (lote_id);

alter table public.lote_aprovacao enable row level security;

create policy lote_aprovacao_leitura
  on public.lote_aprovacao for select to authenticated
  using (
    (select public.tem_papel(
      array['paroco', 'admin', 'tesouraria', 'pastoral_dizimo']::public.papel_sistema[]))
    or (
      (select public.secretaria_registra())
      and exists (select 1 from public.lote_lancamento l
                   where l.id = lote_id and l.aberto_por = (select auth.uid()))
    )
  );

-- Ninguém escreve direto: só `aprovar_lote` e a queda, em `fn_lote_regras`.
revoke all on public.lote_aprovacao from public, anon, authenticated, service_role;
grant select on public.lote_aprovacao to authenticated;

create trigger lote_aprovacao_audit
  after insert or update or delete on public.lote_aprovacao
  for each row execute function public.fn_audit();


-- Quem precisa aprovar, e quando aprovou. Vazio: só quem fecha trabalhou no lote.
-- `security invoker`: pela API, valem as policies de quem chama.
create or replace function public.quem_aprova_o_lote(p_lote uuid)
returns table (pessoa uuid, aprovado_em timestamptz)
language sql
stable
set search_path = ''
as $$
  select q.pessoa, a.aprovado_em
    from public.quem_trabalhou_no_lote(p_lote) q
    join public.lote_lancamento l on l.id = p_lote and l.aberto_por <> q.pessoa
    left join public.lote_aprovacao a
      on a.lote_id = p_lote and a.pessoa = q.pessoa and a.caiu_em is null;
$$;

revoke execute on function public.quem_aprova_o_lote(uuid) from public, anon, service_role;
grant execute on function public.quem_aprova_o_lote(uuid) to authenticated;


-- ---------------------------------------------------------------------
-- 3. As regras do lote
-- ---------------------------------------------------------------------

-- Se o contado difere do registrado. Diferença sem justificativa é erro. Quem
-- chama já travou o lote.
create or replace function public.lote_diverge(p_lote public.lote_lancamento)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_dinheiro numeric(12,2);
  v_debito   numeric(12,2);
  v_credito  numeric(12,2);
begin
  if p_lote.origem <> 'pix_direto' and p_lote.contado_dinheiro is null then
    raise exception 'lote: informe o dinheiro contado.' using errcode = '23514';
  end if;

  select coalesce(sum(c.valor) filter (where c.forma = 'dinheiro'), 0),
         coalesce(sum(c.valor) filter (where c.forma = 'debito'), 0),
         coalesce(sum(c.valor) filter (where c.forma = 'credito'), 0)
    into v_dinheiro, v_debito, v_credito
    from public.contribuicao c
   where c.lote_id = p_lote.id and c.estornado_em is null;

  if coalesce(p_lote.contado_dinheiro <> v_dinheiro, false)
     or coalesce(p_lote.contado_debito <> v_debito, false)
     or coalesce(p_lote.contado_credito <> v_credito, false) then
    if coalesce(length(btrim(p_lote.justificativa)), 0) < 10 then
      raise exception 'lote: o contado não bate com o registrado. Falta a justificativa.'
        using errcode = 'PS002';
    end if;
    return true;
  end if;
  return false;
end;
$$;

revoke execute on function public.lote_diverge(public.lote_lancamento)
  from public, anon, authenticated, service_role;


-- O dinheiro do lote mudou. Quem chama já o travou.
create or replace function public.lote_mudou(p_lote public.lote_lancamento)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.lote_lancamento l set versao = l.versao + 1
   where l.id = p_lote.id and l.status = 'aberto' and l.conferencia_pedida_em is not null;
$$;

revoke execute on function public.lote_mudou(public.lote_lancamento)
  from public, anon, authenticated, service_role;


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

  if (v_contou or v_pediu or v_fecha) and v_ator is not null and v_ator <> old.aberto_por then
    raise exception 'lote: só quem abriu conta, pede a conferência e fecha.'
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


-- O corpo é o do 0007, com a trava nova e o aviso de que o lote mudou.
create or replace function public.fn_contribuicao_regras()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ator     uuid := auth.uid();
  v_lote     public.lote_lancamento;
  v_original public.contribuicao;
begin
  if tg_op = 'UPDATE' then
    if old.estornado_em is not null then
      raise exception 'contribuicao: já foi estornada.' using errcode = 'PS004';
    end if;
    -- Compara a linha inteira, menos o estorno: coluna nova nasce protegida.
    if to_jsonb(new) - array['motivo_estorno', 'estornado_por', 'estornado_em']
       is distinct from
       to_jsonb(old) - array['motivo_estorno', 'estornado_por', 'estornado_em'] then
      raise exception 'contribuicao: não se altera. Estorne e registre de novo.'
        using errcode = '42501';
    end if;
    -- A mesma trava do registro: estorno no meio do fechamento mudaria a soma.
    select * into v_lote from public.lote_lancamento l
     where l.id = old.lote_id for no key update;
    new.motivo_estorno := btrim(new.motivo_estorno);
    new.estornado_por := coalesce(v_ator, new.estornado_por);
    new.estornado_em := now();
    perform public.lote_mudou(v_lote);
    return new;
  end if;

  -- Espera um fechamento em curso terminar e então enxerga o lote já fechado.
  select * into v_lote from public.lote_lancamento l
   where l.id = new.lote_id for no key update;
  if not found then
    raise exception 'contribuicao: lote inexistente.' using errcode = '23503';
  end if;

  if new.substitui_id is not null then
    select * into v_original from public.contribuicao c where c.id = new.substitui_id;
    if v_original.estornado_em is null or v_original.lote_id <> new.lote_id then
      raise exception 'contribuicao: só substitui uma estornada do mesmo lote.'
        using errcode = '23514';
    end if;
  elsif v_lote.status <> 'aberto'::public.status_lote then
    raise exception 'contribuicao: o lote já foi fechado.' using errcode = 'PS003';
  end if;

  if v_lote.origem = 'pix_direto' and new.forma <> 'pix' then
    raise exception 'contribuicao: lote de PIX direto só recebe PIX.' using errcode = '23514';
  end if;
  if new.data_pagamento > public.hoje() then
    raise exception 'contribuicao: a data não pode ser futura.' using errcode = '23514';
  end if;

  if v_ator is not null then new.lancado_por := v_ator; end if;
  new.lancado_em := now();
  new.estornado_por := null;
  new.estornado_em := null;
  new.motivo_estorno := null;
  perform public.lote_mudou(v_lote);
  return new;
end;
$$;


-- ---------------------------------------------------------------------
-- 4. Pedir, aprovar e fechar
-- ---------------------------------------------------------------------

-- `security invoker`: valem as policies de quem chama.
create or replace function public.pedir_conferencia(
  p_lote          uuid,
  p_dinheiro      numeric default null,
  p_debito        numeric default null,
  p_credito       numeric default null,
  p_justificativa text    default null
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  update public.lote_lancamento
     set conferencia_pedida_em = now(),
         contado_dinheiro = p_dinheiro,
         contado_debito = p_debito,
         contado_credito = p_credito,
         justificativa = p_justificativa
   where id = p_lote;
  if not found then
    raise exception 'lote: não encontrado.' using errcode = 'P0002';
  end if;
end;
$$;

revoke execute on function public.pedir_conferencia(uuid, numeric, numeric, numeric, text)
  from public, anon, service_role;
grant execute on function public.pedir_conferencia(uuid, numeric, numeric, numeric, text)
  to authenticated;


-- `security definer` porque ninguém escreve em `lote_aprovacao`. `p_versao` é a
-- que a tela mostrava: ninguém aprova o que não viu.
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
  if not public.tem_papel(array['pastoral_dizimo']::public.papel_sistema[]) then
    raise exception 'lote: sem permissão para aprovar.' using errcode = '42501';
  end if;

  select * into v_lote from public.lote_lancamento l where l.id = p_lote for no key update;
  if not found then
    raise exception 'lote: não encontrado.' using errcode = 'P0002';
  end if;
  if v_lote.status <> 'aberto'::public.status_lote then
    raise exception 'lote: já foi fechado.' using errcode = 'PS003';
  end if;
  if v_ator = v_lote.aberto_por then
    raise exception 'lote: quem fecha não aprova.' using errcode = 'PS012';
  end if;
  if not exists (select 1 from public.quem_aprova_o_lote(p_lote) q where q.pessoa = v_ator) then
    raise exception 'lote: só aprova quem trabalhou nele.' using errcode = '42501';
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

revoke execute on function public.aprovar_lote(uuid, integer) from public, anon, service_role;
grant execute on function public.aprovar_lote(uuid, integer) to authenticated;


-- O corpo é o do 0007. O que não for informado fica como foi contado no pedido.
create or replace function public.fechar_lote(
  p_lote          uuid,
  p_dinheiro      numeric default null,
  p_debito        numeric default null,
  p_credito       numeric default null,
  p_justificativa text    default null
)
returns public.status_lote
language plpgsql
set search_path = ''
as $$
declare
  v_status public.status_lote;
begin
  update public.lote_lancamento
     set status = 'fechado',
         contado_dinheiro = coalesce(p_dinheiro, contado_dinheiro),
         contado_debito = coalesce(p_debito, contado_debito),
         contado_credito = coalesce(p_credito, contado_credito),
         justificativa = coalesce(p_justificativa, justificativa)
   where id = p_lote
  returning status into v_status;

  if v_status is null then
    raise exception 'lote: não encontrado.' using errcode = 'P0002';
  end if;
  return v_status;
end;
$$;


-- ---------------------------------------------------------------------
-- 5. O histórico e a lista
-- ---------------------------------------------------------------------
-- O tipo de retorno dos dois mudou: `replace` não aceita.

drop function public.historico_do_registro(text, uuid);

-- O corpo é o do 0012, mais as aprovações.
create function public.historico_do_registro(p_entidade text, p_id uuid)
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
             || array(select a.id from public.lote_aprovacao a where a.lote_id = p_id);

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
           -- De quem era a aprovação: quem a derrubou é o ator da linha.
           (select e.nome from public.lote_aprovacao x
              join public.nomes_da_equipe() e on e.id = x.pessoa
             where a.entidade = 'lote_aprovacao' and x.id = a.entidade_id)
      from public.audit_log a
      left join auth.users u on u.id = a.ator_id
     where a.entidade in ('dizimista', 'pessoa', 'contribuicao', 'lote_lancamento',
                          'cartao_aniversario', 'lote_aprovacao')
       and a.entidade_id = any (v_ids)
       and a.acao in ('insert', 'update')
     order by a.ocorrido_em desc, a.id desc;
end;
$$;

revoke execute on function public.historico_do_registro(text, uuid)
  from public, anon, service_role;
grant execute on function public.historico_do_registro(text, uuid) to authenticated;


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
  em_conferencia  boolean
)
language sql
stable
set search_path = ''
as $$
  select l.id, l.origem, l.data, l.horario, l.status,
         count(c.id)::integer, coalesce(sum(c.valor), 0),
         l.sem_conferencia,
         l.status = 'aberto'::public.status_lote and l.conferencia_pedida_em is not null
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
