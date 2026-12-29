-- =====================================================================
-- 0008_recibo.sql — o emissor de recibos
-- =====================================================================
-- SDD 001, seção 6. O conteúdo é montado AQUI, a partir das linhas gravadas, e
-- não recebido de quem chama: recibo que aceita valor do navegador é recibo que
-- se falsifica pelo console.
-- =====================================================================

create type public.modelo_recibo as enum (
  'devolucao',         -- R1: para o dizimista, com cupom da procissão opcional
  'entrega_especie',   -- R2: acompanha o dinheiro à Sacristia
  'extrato_lote',      -- R3
  'extrato_periodo'    -- R4: fim de semana ou mês
);
grant usage on type public.modelo_recibo to authenticated;

alter table public.paroquia
  add column recibo_cabecalho text check (length(recibo_cabecalho) <= 200),
  add column recibo_mensagem  text check (length(recibo_mensagem) <= 300);

create table public.recibo (
  id       uuid primary key default gen_random_uuid(),
  numero   bigint generated always as identity unique,
  modelo   public.modelo_recibo not null,

  envio_id       uuid,
  lote_id        uuid references public.lote_lancamento(id),
  periodo_inicio date,
  periodo_fim    date,

  -- Como foi impresso. Mudar o nome da pessoa não muda recibo antigo.
  conteudo jsonb not null,
  via_de   uuid references public.recibo(id),

  emitido_por uuid not null references auth.users(id),
  emitido_em  timestamptz not null default now(),

  constraint recibo_origem_coerente check (
    case modelo
      when 'devolucao'::public.modelo_recibo then
        envio_id is not null and lote_id is not null and periodo_inicio is null and periodo_fim is null
      when 'extrato_periodo'::public.modelo_recibo then
        envio_id is null and lote_id is null and periodo_inicio is not null
        and periodo_fim >= periodo_inicio
      else envio_id is null and lote_id is not null and periodo_inicio is null and periodo_fim is null
    end
  )
);

-- Um original por contribuição e por entrega. O que vier depois é 2ª via: dois
-- originais da mesma entrega seriam dois malotes no papel e um no cofre.
create unique index recibo_devolucao_original on public.recibo (envio_id)
  where modelo = 'devolucao' and via_de is null;
create unique index recibo_entrega_original on public.recibo (lote_id)
  where modelo = 'entrega_especie' and via_de is null;
create index recibo_por_lote on public.recibo (lote_id);

alter table public.recibo enable row level security;

create or replace function public.pode_recibo(p_modelo public.modelo_recibo, p_lote uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.tem_papel(array['pastoral_dizimo']::public.papel_sistema[])
      or (p_modelo <> 'devolucao'
          and public.tem_papel(array['tesouraria']::public.papel_sistema[]))
      or (p_modelo in ('extrato_lote', 'extrato_periodo')
          and public.tem_papel(array['paroco', 'admin']::public.papel_sistema[]))
      or (p_modelo <> 'extrato_periodo' and public.secretaria_registra()
          and exists (select 1 from public.lote_lancamento l
                       where l.id = p_lote and l.aberto_por = auth.uid()));
$$;

revoke execute on function public.pode_recibo(public.modelo_recibo, uuid)
  from public, anon, service_role;
grant execute on function public.pode_recibo(public.modelo_recibo, uuid) to authenticated;

create policy recibo_leitura
  on public.recibo for select to authenticated
  using (public.pode_recibo(modelo, lote_id));

revoke all on public.recibo from public, anon, authenticated, service_role;
grant select on public.recibo to authenticated;

create trigger recibo_audit
  after insert or update or delete on public.recibo
  for each row execute function public.fn_audit('conteudo');

create or replace function public.fn_recibo_imutavel()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'recibo: não se altera. Emita uma 2ª via.' using errcode = '42501';
end;
$$;

revoke execute on function public.fn_recibo_imutavel()
  from public, anon, authenticated, service_role;

create trigger recibo_imutavel
  before update on public.recibo
  for each row execute function public.fn_recibo_imutavel();


-- Totais de um conjunto de lotes. Sem nome nenhum: é o que vai para o grupo.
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
    'total',    coalesce(sum(c.valor), 0))
    from public.contribuicao c
   where c.lote_id = any (p_lotes) and c.estornado_em is null;
$$;

revoke execute on function public.totais_dos_lotes(uuid[])
  from public, anon, authenticated, service_role;


create or replace function public.emitir_recibo(
  p_modelo public.modelo_recibo,
  p_envio  uuid default null,
  p_lote   uuid default null,
  p_inicio date default null,
  p_fim    date default null,
  p_cupom  boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lote     public.lote_lancamento;
  v_paroquia public.paroquia;
  v_conteudo jsonb;
  v_quem     text;
  v_id       uuid;
begin
  if p_modelo = 'devolucao' then
    select c.lote_id into p_lote from public.contribuicao c where c.envio_id = p_envio limit 1;
  elsif p_modelo = 'extrato_periodo' then
    p_lote := null;
  end if;

  -- Uma mensagem só para "não existe" e "não é seu".
  if not coalesce(public.pode_recibo(p_modelo, p_lote), false)
     or (p_modelo <> 'extrato_periodo' and p_lote is null) then
    raise exception 'recibo: sem permissão ou origem inexistente.' using errcode = '42501';
  end if;

  select * into v_paroquia from public.paroquia limit 1;
  select * into v_lote from public.lote_lancamento l where l.id = p_lote;
  select e.nome into v_quem from public.nomes_da_equipe() e where e.id = auth.uid();

  case p_modelo
    when 'devolucao' then
      select jsonb_build_object(
               'codigo', d.codigo, 'nome', p.nome, 'forma', min(c.forma),
               'data', min(c.data_pagamento), 'total', sum(c.valor),
               'meses', jsonb_agg(jsonb_build_object('competencia', c.competencia, 'valor', c.valor)
                                  order by c.competencia),
               'cupom', p_cupom)
        into v_conteudo
        from public.contribuicao c
        join public.dizimista d on d.id = c.dizimista_id
        join public.pessoa p on p.id = d.pessoa_id
       where c.envio_id = p_envio and c.estornado_em is null
       group by d.codigo, p.nome;
      if v_conteudo is null then
        raise exception 'recibo: a contribuição foi estornada.' using errcode = 'PS004';
      end if;

    when 'entrega_especie' then
      if v_lote.status = 'aberto' then
        raise exception 'recibo: feche o lote antes de entregar o dinheiro.'
          using errcode = '23514';
      end if;
      if coalesce(v_lote.contado_dinheiro, 0) = 0 then
        raise exception 'recibo: não há dinheiro em espécie neste lote.' using errcode = '23514';
      end if;
      v_conteudo := jsonb_build_object('origem', v_lote.origem, 'data', v_lote.data,
        'horario', v_lote.horario, 'dinheiro', v_lote.contado_dinheiro);

    when 'extrato_lote' then
      v_conteudo := public.totais_dos_lotes(array[p_lote]) || jsonb_build_object(
        'origem', v_lote.origem, 'data', v_lote.data, 'horario', v_lote.horario,
        'situacao', v_lote.status, 'contado_dinheiro', v_lote.contado_dinheiro,
        'contado_debito', v_lote.contado_debito, 'contado_credito', v_lote.contado_credito);

    when 'extrato_periodo' then
      if p_inicio is null or p_fim is null or p_fim < p_inicio or p_fim - p_inicio > 366 then
        raise exception 'recibo: período inválido.' using errcode = '22023';
      end if;
      select public.totais_dos_lotes(coalesce(array_agg(l.id), '{}')) || jsonb_build_object(
               'inicio', p_inicio, 'fim', p_fim, 'lotes', count(*),
               'lotes_abertos', count(*) filter (where l.status = 'aberto'))
        into v_conteudo
        from public.lote_lancamento l
       where l.data between p_inicio and p_fim;
  end case;

  v_conteudo := v_conteudo || jsonb_build_object(
    'emitido_por', v_quem, 'paroquia', v_paroquia.nome,
    'cabecalho', v_paroquia.recibo_cabecalho, 'mensagem', v_paroquia.recibo_mensagem);

  insert into public.recibo (modelo, envio_id, lote_id, periodo_inicio, periodo_fim,
                             conteudo, emitido_por)
  values (p_modelo,
          case when p_modelo = 'devolucao' then p_envio end,
          p_lote,
          case when p_modelo = 'extrato_periodo' then p_inicio end,
          case when p_modelo = 'extrato_periodo' then p_fim end,
          v_conteudo, auth.uid())
  returning recibo.id into v_id;
  return v_id;
end;
$$;

-- 2ª via: cópia fiel do que saiu, com número próprio e registro de quem tirou.
create or replace function public.reimprimir_recibo(p_recibo uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_original public.recibo;
  v_id       uuid;
begin
  select o.* into v_original
    from public.recibo r
    join public.recibo o on o.id = coalesce(r.via_de, r.id)
   where r.id = p_recibo;

  if v_original.id is null
     or not coalesce(public.pode_recibo(v_original.modelo, v_original.lote_id), false) then
    raise exception 'recibo: sem permissão ou inexistente.' using errcode = '42501';
  end if;

  insert into public.recibo (modelo, envio_id, lote_id, periodo_inicio, periodo_fim,
                             conteudo, via_de, emitido_por)
  values (v_original.modelo, v_original.envio_id, v_original.lote_id, v_original.periodo_inicio,
          v_original.periodo_fim, v_original.conteudo, v_original.id, auth.uid())
  returning recibo.id into v_id;
  return v_id;
end;
$$;

revoke execute on function
  public.emitir_recibo(public.modelo_recibo, uuid, uuid, date, date, boolean),
  public.reimprimir_recibo(uuid) from public, anon, service_role;
grant execute on function
  public.emitir_recibo(public.modelo_recibo, uuid, uuid, date, date, boolean),
  public.reimprimir_recibo(uuid) to authenticated;


-- ---------------------------------------------------------------------
-- Travas (idênticas às do 0003 — ver o 0001 para o porquê)
-- ---------------------------------------------------------------------
do $$
declare
  v_falhas text;
begin
  select string_agg(p.proname, ', ' order by p.proname) into v_falhas
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and (has_function_privilege('anon', p.oid, 'execute')
          or (p.prosecdef and not exists (
                select 1 from unnest(coalesce(p.proconfig, array[]::text[])) c
                 where c like 'search\_path=%')));
  if v_falhas is not null then
    raise exception 'Função aberta a anon ou com search_path mutável: %.', v_falhas
      using errcode = '42501';
  end if;

  select string_agg(c.relname, ', ' order by c.relname) into v_falhas
    from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
     and (not c.relrowsecurity
          or not exists (select 1 from pg_policy p where p.polrelid = c.oid)
          or (c.relname <> 'audit_log' and not exists (
                select 1 from pg_trigger t
                 where t.tgrelid = c.oid and not t.tgisinternal
                   and t.tgfoid = 'public.fn_audit()'::regprocedure)));
  if v_falhas is not null then
    raise exception 'Tabela em public fora do padrão de segurança: %.', v_falhas
      using errcode = '42501';
  end if;
end;
$$;

notify pgrst, 'reload schema';
