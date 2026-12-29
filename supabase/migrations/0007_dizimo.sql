-- =====================================================================
-- 0007_dizimo.sql — dizimista, lote, contribuição e cartão de aniversário
-- =====================================================================
-- SDD 001, seções 6 a 10. O sistema substitui o papel, então o que antes era
-- rubrica agora é `auth.uid()`: autoria e horário são SEMPRE carimbados aqui,
-- nunca aceitos de quem chama.
--
-- Erros que a aplicação traduz (errcode):
--   PS002  lote com diferença e sem justificativa
--   PS003  lote já fechado
--   PS004  contribuição já estornada
-- =====================================================================

create type public.origem_lote as enum ('missa', 'secretaria', 'pix_direto');
create type public.status_lote as enum ('aberto', 'fechado', 'divergente');
create type public.forma_contribuicao as enum ('dinheiro', 'debito', 'credito', 'pix');
create type public.status_dizimista as enum ('ativo', 'inativo');

grant usage on type public.origem_lote, public.status_lote,
  public.forma_contribuicao, public.status_dizimista to authenticated, app_admin;


-- ---------------------------------------------------------------------
-- 1. A chave da Secretaria
-- ---------------------------------------------------------------------
-- Começa desligada: a Secretaria entrega o papel e a Pastoral registra. Depois
-- do treinamento o pároco liga, e ligar é a aprovação dele (SDD, D7).

alter table public.paroquia
  add column secretaria_registra_dizimo boolean not null default false;

-- A policy de `paroquia` também deixa o admin alterar. Policy não enxerga
-- coluna; o trigger enxerga.
create or replace function public.fn_paroquia_chave_secretaria()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.secretaria_registra_dizimo
       is distinct from (case when tg_op = 'UPDATE' then old.secretaria_registra_dizimo else false end)
     and auth.uid() is not null
     and not public.tem_papel(array['paroco']::public.papel_sistema[])
  then
    raise exception 'paroquia: só o pároco decide se a Secretaria registra o dízimo.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke execute on function public.fn_paroquia_chave_secretaria()
  from public, anon, authenticated, service_role;

create trigger paroquia_chave_secretaria
  before insert or update on public.paroquia
  for each row execute function public.fn_paroquia_chave_secretaria();

-- Papel e chave num lugar só, para nenhuma policy esquecer a segunda metade.
create or replace function public.secretaria_registra()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.tem_papel(array['secretaria']::public.papel_sistema[])
     and exists (select 1 from public.paroquia p where p.secretaria_registra_dizimo);
$$;

revoke execute on function public.secretaria_registra() from public, anon, service_role;
grant execute on function public.secretaria_registra() to authenticated;


-- ---------------------------------------------------------------------
-- 2. dizimista
-- ---------------------------------------------------------------------

create table public.dizimista (
  id           uuid primary key default gen_random_uuid(),

  -- A "matrícula". `generated always` porque duas mesas inscrevem ao mesmo
  -- tempo: quem numera é a sequência, e número usado não volta.
  codigo       integer generated always as identity unique,

  pessoa_id    uuid not null unique references public.pessoa(id),

  mirim                    boolean not null default false,
  responsavel_nome         text,
  responsavel_parentesco   text,
  responsavel_dizimista_id uuid references public.dizimista(id),

  missa_habitual  text,
  pastorais       text,
  dizimista_desde date,

  status            public.status_dizimista not null default 'ativo',
  inativado_em      timestamptz,
  inativado_por     uuid references auth.users(id),
  motivo_inativacao text,

  -- O que a importação deixou a conferir (SDD §11).
  pendencias       text[] not null default '{}',
  importacao_chave text unique,

  criado_em      timestamptz not null default now(),
  criado_por     uuid references auth.users(id),
  atualizado_em  timestamptz,
  atualizado_por uuid references auth.users(id),

  constraint dizimista_responsavel_so_de_mirim check (
    mirim or (responsavel_nome is null and responsavel_parentesco is null
              and responsavel_dizimista_id is null)
  ),
  constraint dizimista_responsavel_outro check (responsavel_dizimista_id <> id),
  constraint dizimista_situacao_coerente check (
    case status
      when 'ativo'::public.status_dizimista then
        inativado_em is null and inativado_por is null and motivo_inativacao is null
      else inativado_em is not null and length(btrim(motivo_inativacao)) > 0
    end
  ),
  constraint dizimista_pendencias_conhecidas check (
    pendencias <@ array['ddd_presumido', 'telefone_invalido', 'sem_telefone', 'possivel_repetido']
  ),
  constraint dizimista_textos_curtos check (
    length(responsavel_nome) <= 150 and length(responsavel_parentesco) <= 40
    and length(missa_habitual) <= 40 and length(pastorais) <= 200
    and length(motivo_inativacao) <= 300
  )
);

comment on column public.dizimista.codigo is
  'Matrícula. Única, gerada pelo banco e nunca reaproveitada. O nome pode repetir.';

create index dizimista_responsavel on public.dizimista (responsavel_dizimista_id)
  where responsavel_dizimista_id is not null;

alter table public.dizimista enable row level security;

create policy dizimista_leitura
  on public.dizimista for select to authenticated
  using ((select public.tem_papel(
    array['paroco', 'admin', 'secretaria', 'pastoral_dizimo']::public.papel_sistema[])));

create policy pessoa_leitura_pastoral
  on public.pessoa for select to authenticated
  using (
    (select public.tem_papel(array['pastoral_dizimo']::public.papel_sistema[]))
    and exists (select 1 from public.dizimista d where d.pessoa_id = pessoa.id)
  );

revoke all on public.dizimista from public, anon, authenticated, service_role;
grant select on public.dizimista to authenticated;

create trigger dizimista_audit
  after insert or update or delete on public.dizimista
  for each row execute function public.fn_audit(
    'codigo', 'mirim', 'responsavel_nome', 'responsavel_parentesco',
    'responsavel_dizimista_id', 'missa_habitual', 'pastorais', 'motivo_inativacao',
    'importacao_chave'
  );


-- ---------------------------------------------------------------------
-- 3. lote_lancamento
-- ---------------------------------------------------------------------

create table public.lote_lancamento (
  id           uuid primary key default gen_random_uuid(),
  origem       public.origem_lote not null,
  data         date not null,
  horario      time,

  -- O que foi contado na mesa. O total registrado não mora aqui: é soma das
  -- linhas, e coluna somada à mão pode discordar delas.
  contado_dinheiro numeric(12,2),
  contado_debito   numeric(12,2),
  contado_credito  numeric(12,2),

  -- Quem recebeu na Secretaria, quando a Pastoral registra a partir do papel.
  recebido_por  text,

  status        public.status_lote not null default 'aberto',
  justificativa text,

  aberto_por  uuid not null references auth.users(id),
  aberto_em   timestamptz not null default now(),
  fechado_por uuid references auth.users(id),
  fechado_em  timestamptz,

  constraint lote_horario_so_de_missa check ((origem = 'missa') = (horario is not null)),
  constraint lote_recebido_so_na_secretaria check (origem = 'secretaria' or recebido_por is null),
  constraint lote_contado_valido check (
    contado_dinheiro >= 0 and contado_debito >= 0 and contado_credito >= 0
  ),
  constraint lote_pix_sem_caixa check (
    origem <> 'pix_direto'
    or (contado_dinheiro is null and contado_debito is null and contado_credito is null)
  ),
  constraint lote_textos_curtos check (
    length(recebido_por) <= 150 and length(justificativa) <= 500
  ),
  constraint lote_situacao_coerente check (
    case status
      when 'aberto'::public.status_lote then
        fechado_por is null and fechado_em is null and justificativa is null
        and contado_dinheiro is null and contado_debito is null and contado_credito is null
      else
        fechado_por is not null and fechado_em is not null
        and (contado_dinheiro is not null or origem = 'pix_direto')
        and (status <> 'divergente' or length(btrim(justificativa)) >= 10)
    end
  )
);

-- Uma missa, um lote: as duas mesas trabalham no mesmo.
create unique index lote_uma_missa on public.lote_lancamento (data, horario)
  where origem = 'missa';
create index lote_por_data on public.lote_lancamento (data desc);
create index lote_abertos on public.lote_lancamento (aberto_em) where status = 'aberto';

alter table public.lote_lancamento enable row level security;

create policy lote_leitura
  on public.lote_lancamento for select to authenticated
  using (
    (select public.tem_papel(
      array['paroco', 'admin', 'tesouraria', 'pastoral_dizimo']::public.papel_sistema[]))
    or (aberto_por = (select auth.uid()) and (select public.secretaria_registra()))
  );

create policy lote_abertura
  on public.lote_lancamento for insert to authenticated
  with check (
    aberto_por = (select auth.uid())
    and (
      (select public.tem_papel(array['pastoral_dizimo']::public.papel_sistema[]))
      or (origem = 'secretaria' and (select public.secretaria_registra()))
    )
  );

create policy lote_fechamento
  on public.lote_lancamento for update to authenticated
  using (
    (select public.tem_papel(array['pastoral_dizimo']::public.papel_sistema[]))
    or (aberto_por = (select auth.uid()) and (select public.secretaria_registra()))
  )
  with check (
    (select public.tem_papel(array['pastoral_dizimo']::public.papel_sistema[]))
    or (aberto_por = (select auth.uid()) and (select public.secretaria_registra()))
  );

revoke all on public.lote_lancamento from public, anon, authenticated, service_role;
grant select on public.lote_lancamento to authenticated;
grant insert (origem, data, horario, recebido_por) on public.lote_lancamento to authenticated;
-- `status` entra só para dizer "feche". Quem decide entre fechado e divergente é
-- o trigger, somando as linhas.
grant update (status, data, horario, recebido_por, contado_dinheiro, contado_debito,
              contado_credito, justificativa) on public.lote_lancamento to authenticated;

create trigger lote_lancamento_audit
  after insert or update or delete on public.lote_lancamento
  for each row execute function public.fn_audit('justificativa', 'recebido_por');


-- ---------------------------------------------------------------------
-- 4. contribuicao
-- ---------------------------------------------------------------------

create table public.contribuicao (
  id             uuid primary key default gen_random_uuid(),
  lote_id        uuid not null references public.lote_lancamento(id),
  dizimista_id   uuid not null references public.dizimista(id),
  competencia    date not null,
  valor          numeric(12,2) not null,
  forma          public.forma_contribuicao not null,
  data_pagamento date not null,

  -- Gerado pela tela uma vez por registro. Junta os meses pagos de uma vez, e é
  -- o que barra o clique duplo e o reenvio de internet ruim.
  envio_id     uuid not null,
  substitui_id uuid unique references public.contribuicao(id),

  lancado_por uuid not null references auth.users(id),
  lancado_em  timestamptz not null default now(),

  estornado_por  uuid references auth.users(id),
  estornado_em   timestamptz,
  motivo_estorno text,

  constraint contribuicao_envio_unico unique (envio_id, competencia),
  constraint contribuicao_competencia_dia_1 check (extract(day from competencia) = 1),
  constraint contribuicao_valor_positivo check (valor > 0),
  constraint contribuicao_estorno_completo check (
    (estornado_por is null and estornado_em is null and motivo_estorno is null)
    or (estornado_por is not null and estornado_em is not null
        and length(btrim(motivo_estorno)) between 10 and 500)
  )
);

create index contribuicao_competencia on public.contribuicao (competencia, dizimista_id)
  where estornado_em is null;
create index contribuicao_dizimista on public.contribuicao (dizimista_id, competencia desc);
create index contribuicao_lote on public.contribuicao (lote_id);

alter table public.contribuicao enable row level security;

create policy contribuicao_leitura
  on public.contribuicao for select to authenticated
  using (
    (select public.tem_papel(
      array['paroco', 'admin', 'tesouraria', 'pastoral_dizimo']::public.papel_sistema[]))
    or (
      (select public.secretaria_registra())
      and exists (select 1 from public.lote_lancamento l
                   where l.id = lote_id and l.aberto_por = (select auth.uid()))
    )
  );

create policy contribuicao_registro
  on public.contribuicao for insert to authenticated
  with check (
    lancado_por = (select auth.uid())
    and (
      (select public.tem_papel(array['pastoral_dizimo']::public.papel_sistema[]))
      or (
        (select public.secretaria_registra())
        and exists (select 1 from public.lote_lancamento l
                     where l.id = lote_id and l.aberto_por = (select auth.uid()))
      )
    )
  );

create policy contribuicao_estorno
  on public.contribuicao for update to authenticated
  using (
    (select public.tem_papel(array['pastoral_dizimo']::public.papel_sistema[]))
    or (
      (select public.secretaria_registra())
      and exists (select 1 from public.lote_lancamento l
                   where l.id = lote_id and l.aberto_por = (select auth.uid()))
    )
  );

-- O resumo do Conselho sai pelo caminho B, só com totais.
create policy contribuicao_leitura_app_admin
  on public.contribuicao for select to app_admin using (true);

revoke all on public.contribuicao from public, anon, authenticated, service_role;
grant select on public.contribuicao to authenticated, app_admin;
grant insert (lote_id, dizimista_id, competencia, valor, forma, data_pagamento, envio_id,
              substitui_id) on public.contribuicao to authenticated;
-- Contribuição não se altera: a única coisa que recebe depois é o estorno.
grant update (motivo_estorno) on public.contribuicao to authenticated;

create trigger contribuicao_audit
  after insert or update or delete on public.contribuicao
  for each row execute function public.fn_audit('motivo_estorno');


-- ---------------------------------------------------------------------
-- 5. As regras do lote e da contribuição
-- ---------------------------------------------------------------------
-- `security definer` para somar todas as linhas, mesmo as que quem chama não
-- vê, e para travar o lote sem dar update dele a mais ninguém.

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
  return new;
end;
$$;

revoke execute on function public.fn_lote_regras()
  from public, anon, authenticated, service_role;

create trigger lote_lancamento_regras
  before insert or update on public.lote_lancamento
  for each row execute function public.fn_lote_regras();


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
    perform 1 from public.lote_lancamento l where l.id = old.lote_id for share;
    new.motivo_estorno := btrim(new.motivo_estorno);
    new.estornado_por := coalesce(v_ator, new.estornado_por);
    new.estornado_em := now();
    return new;
  end if;

  -- Espera um fechamento em curso terminar e então enxerga o lote já fechado.
  select * into v_lote from public.lote_lancamento l where l.id = new.lote_id for share;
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
  return new;
end;
$$;

revoke execute on function public.fn_contribuicao_regras()
  from public, anon, authenticated, service_role;

create trigger contribuicao_regras
  before insert or update on public.contribuicao
  for each row execute function public.fn_contribuicao_regras();


-- `security invoker`: valem as policies de quem chama.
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
         contado_dinheiro = p_dinheiro,
         contado_debito = p_debito,
         contado_credito = p_credito,
         justificativa = p_justificativa
   where id = p_lote
  returning status into v_status;

  if v_status is null then
    raise exception 'lote: não encontrado.' using errcode = 'P0002';
  end if;
  return v_status;
end;
$$;

revoke execute on function public.fechar_lote(uuid, numeric, numeric, numeric, text)
  from public, anon, service_role;
grant execute on function public.fechar_lote(uuid, numeric, numeric, numeric, text) to authenticated;


-- Estorno e novo registro juntos: se o segundo falhar, o primeiro não fica.
create or replace function public.corrigir_contribuicao(
  p_contribuicao uuid,
  p_motivo       text,
  p_envio        uuid,
  p_dizimista    uuid,
  p_competencia  date,
  p_valor        numeric,
  p_forma        public.forma_contribuicao
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_antiga public.contribuicao;
  v_nova   uuid;
begin
  update public.contribuicao set motivo_estorno = p_motivo
   where id = p_contribuicao
  returning * into v_antiga;

  if v_antiga.id is null then
    raise exception 'contribuicao: não encontrada.' using errcode = 'P0002';
  end if;

  insert into public.contribuicao (lote_id, dizimista_id, competencia, valor, forma,
                                   data_pagamento, envio_id, substitui_id)
  values (v_antiga.lote_id, p_dizimista, p_competencia, p_valor, p_forma,
          v_antiga.data_pagamento, p_envio, v_antiga.id)
  returning id into v_nova;
  return v_nova;
end;
$$;

revoke execute on function public.corrigir_contribuicao(uuid, text, uuid, uuid, date, numeric, public.forma_contribuicao)
  from public, anon, service_role;
grant execute on function public.corrigir_contribuicao(uuid, text, uuid, uuid, date, numeric, public.forma_contribuicao)
  to authenticated;


-- ---------------------------------------------------------------------
-- 6. Inscrição e cadastro
-- ---------------------------------------------------------------------
-- `security definer` porque ninguém tem escrita direta em `pessoa`. O papel é
-- conferido na primeira linha.

create or replace function public.inscrever_dizimista(p_dados jsonb)
returns table (id uuid, codigo integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_paroquia  uuid;
  v_pessoa    uuid;
  v_dizimista public.dizimista;
begin
  if not public.tem_papel(array['pastoral_dizimo', 'secretaria']::public.papel_sistema[]) then
    raise exception 'dizimista: sem permissão para inscrever.' using errcode = '42501';
  end if;
  if nullif(btrim(p_dados ->> 'telefone'), '') is null then
    raise exception 'dizimista: o telefone é obrigatório.' using errcode = '23502';
  end if;

  select p.id into v_paroquia from public.paroquia p limit 1;

  insert into public.pessoa (paroquia_id, nome, telefone, criado_por)
  values (v_paroquia, btrim(p_dados ->> 'nome'), btrim(p_dados ->> 'telefone'), auth.uid())
  returning pessoa.id into v_pessoa;

  insert into public.dizimista (pessoa_id, criado_por)
  values (v_pessoa, auth.uid())
  returning * into v_dizimista;

  perform public.gravar_dizimista(v_dizimista.id, p_dados);

  return query select v_dizimista.id, v_dizimista.codigo;
end;
$$;


-- Altera só as chaves presentes em `p_dados`; chave com null limpa o campo.
create or replace function public.gravar_dizimista(p_id uuid, p_dados jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_chaves constant text[] := array[
    'nome', 'nome_preferido', 'telefone', 'telefone_whatsapp', 'telefone_secundario',
    'email', 'preferencia_contato', 'observacao_contato', 'endereco', 'nascimento_dia',
    'nascimento_mes', 'nascimento_ano', 'casamento_em', 'aviso_versao', 'mirim',
    'responsavel_nome', 'responsavel_parentesco', 'responsavel_dizimista_id',
    'missa_habitual', 'pastorais', 'dizimista_desde', 'pendencias_resolvidas'];
  v_d  public.dizimista;
  v_p  public.pessoa;
  v_p0 public.pessoa;
  v_d0 public.dizimista;
  v_limpo jsonb;
begin
  if jsonb_typeof(p_dados) is distinct from 'object' or p_dados - c_chaves <> '{}'::jsonb then
    raise exception 'dizimista: campo desconhecido.' using errcode = '22023';
  end if;

  select * into v_d0 from public.dizimista d where d.id = p_id for update;
  if not found then
    raise exception 'dizimista: não encontrado.' using errcode = 'P0002';
  end if;
  select * into v_p0 from public.pessoa p where p.id = v_d0.pessoa_id for update;

  -- Texto vazio é ausência. Sem isto o formulário gravaria '' em todo opcional.
  select coalesce(jsonb_object_agg(e.key, case
           when jsonb_typeof(e.value) = 'string'
             then to_jsonb(nullif(btrim(e.value #>> '{}'), ''))
           else e.value end), '{}'::jsonb)
    into v_limpo
    from jsonb_each(p_dados - 'pendencias_resolvidas') e;

  -- Colunas `not null` com default: null no formulário quer dizer "não".
  if v_limpo ? 'mirim' then
    v_limpo := v_limpo || jsonb_build_object('mirim', coalesce((v_limpo ->> 'mirim')::boolean, false));
  end if;
  if v_limpo ? 'telefone_whatsapp' then
    v_limpo := v_limpo || jsonb_build_object('telefone_whatsapp',
      coalesce((v_limpo ->> 'telefone_whatsapp')::boolean, false));
  end if;
  if v_limpo ? 'endereco' then
    v_limpo := v_limpo || jsonb_build_object('endereco', (
      select coalesce(jsonb_object_agg(e.key, btrim(e.value)), '{}'::jsonb)
        from jsonb_each_text(coalesce(nullif(v_limpo -> 'endereco', 'null'::jsonb), '{}'::jsonb)) e
       where btrim(e.value) <> ''));
  end if;

  v_p := jsonb_populate_record(v_p0, v_limpo);
  v_d := jsonb_populate_record(v_d0, v_limpo);

  if v_p.telefone is null and v_p0.telefone is not null then
    raise exception 'dizimista: o telefone é obrigatório.' using errcode = '23502';
  end if;
  if make_date(v_p.nascimento_ano, v_p.nascimento_mes, v_p.nascimento_dia) > public.hoje() then
    raise exception 'dizimista: nascimento no futuro.' using errcode = '23514';
  end if;

  -- Deixou de ser mirim: os dados do responsável perdem a finalidade.
  if not v_d.mirim then
    v_d.responsavel_nome := null;
    v_d.responsavel_parentesco := null;
    v_d.responsavel_dizimista_id := null;
  end if;

  v_d.pendencias := array(
    select x from unnest(v_d.pendencias) x
     where not (v_p.telefone is distinct from v_p0.telefone
                and x in ('ddd_presumido', 'telefone_invalido', 'sem_telefone'))
       and not coalesce(p_dados -> 'pendencias_resolvidas' ? x, false));

  if v_p.aviso_versao is distinct from v_p0.aviso_versao and v_p.aviso_versao is not null then
    v_p.aviso_em := now();
    v_p.aviso_por := auth.uid();
  else
    v_p.aviso_versao := v_p0.aviso_versao;
  end if;

  update public.pessoa p set
    nome = v_p.nome, nome_preferido = v_p.nome_preferido, telefone = v_p.telefone,
    telefone_whatsapp = v_p.telefone_whatsapp, telefone_secundario = v_p.telefone_secundario,
    email = v_p.email, preferencia_contato = v_p.preferencia_contato,
    observacao_contato = v_p.observacao_contato, endereco = v_p.endereco,
    nascimento_dia = v_p.nascimento_dia, nascimento_mes = v_p.nascimento_mes,
    nascimento_ano = v_p.nascimento_ano, casamento_em = v_p.casamento_em,
    aviso_versao = v_p.aviso_versao, aviso_em = v_p.aviso_em, aviso_por = v_p.aviso_por,
    atualizado_em = now(), atualizado_por = auth.uid()
  where p.id = v_p0.id;

  update public.dizimista d set
    mirim = v_d.mirim, responsavel_nome = v_d.responsavel_nome,
    responsavel_parentesco = v_d.responsavel_parentesco,
    responsavel_dizimista_id = v_d.responsavel_dizimista_id,
    missa_habitual = v_d.missa_habitual, pastorais = v_d.pastorais,
    dizimista_desde = v_d.dizimista_desde, pendencias = v_d.pendencias,
    atualizado_em = now(), atualizado_por = auth.uid()
  where d.id = p_id;
end;
$$;

create or replace function public.atualizar_dizimista(p_id uuid, p_dados jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.tem_papel(array['pastoral_dizimo', 'secretaria']::public.papel_sistema[]) then
    raise exception 'dizimista: sem permissão para alterar.' using errcode = '42501';
  end if;
  perform public.gravar_dizimista(p_id, p_dados);
end;
$$;

create or replace function public.mudar_situacao_dizimista(
  p_id uuid, p_ativo boolean, p_motivo text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.tem_papel(array['pastoral_dizimo', 'secretaria']::public.papel_sistema[]) then
    raise exception 'dizimista: sem permissão para alterar.' using errcode = '42501';
  end if;
  update public.dizimista d set
    status = case when p_ativo then 'ativo' else 'inativo' end::public.status_dizimista,
    inativado_em = case when p_ativo then null else now() end,
    inativado_por = case when p_ativo then null else auth.uid() end,
    motivo_inativacao = case when p_ativo then null else btrim(p_motivo) end,
    atualizado_em = now(), atualizado_por = auth.uid()
  where d.id = p_id;
  if not found then
    raise exception 'dizimista: não encontrado.' using errcode = 'P0002';
  end if;
end;
$$;

-- `gravar_dizimista` não confere papel: é interna, e ninguém a chama por RPC.
revoke execute on function public.gravar_dizimista(uuid, jsonb)
  from public, anon, authenticated, service_role;
revoke execute on function public.inscrever_dizimista(jsonb),
  public.atualizar_dizimista(uuid, jsonb),
  public.mudar_situacao_dizimista(uuid, boolean, text) from public, anon, service_role;
grant execute on function public.inscrever_dizimista(jsonb),
  public.atualizar_dizimista(uuid, jsonb),
  public.mudar_situacao_dizimista(uuid, boolean, text) to authenticated;


-- ---------------------------------------------------------------------
-- 7. Leituras restritas
-- ---------------------------------------------------------------------

-- A Tesouraria vê de quem é a contribuição, e nada além.
create or replace function public.dizimistas_basico()
returns table (id uuid, codigo integer, nome text)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id, d.codigo, p.nome
    from public.dizimista d
    join public.pessoa p on p.id = d.pessoa_id
   where (select public.tem_papel(
     array['tesouraria', 'pastoral_dizimo', 'paroco', 'admin']::public.papel_sistema[]))
   order by d.codigo;
$$;

-- "Registrado por Ana": troca o id pelo nome, sem abrir a lista de contas.
create or replace function public.nomes_da_equipe()
returns table (id uuid, nome text)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id, coalesce(nullif(btrim(u.raw_user_meta_data ->> 'nome'), ''), 'Sem nome')
    from auth.users u
   where (select public.tem_papel(array['pastoral_dizimo', 'secretaria', 'tesouraria',
                                        'paroco', 'admin']::public.papel_sistema[]))
     and exists (select 1 from public.usuario_papel up
                  where up.auth_user_id = u.id and up.aprovado_por is not null);
$$;

-- O histórico na tela. Diz quem, quando e QUE CAMPO mudou; valor nenhum sai
-- daqui, porque a Pastoral não lê o `audit_log` e não deve passar a ler.
create or replace function public.historico_do_registro(p_entidade text, p_id uuid)
returns table (ocorrido_em timestamptz, quem text, acao text, entidade text, campos text[])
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
    v_ids := array[p_id] || array(select c.id from public.contribuicao c where c.lote_id = p_id);

  else
    raise exception 'historico: registro sem histórico na tela.' using errcode = '22023';
  end if;

  return query
    select a.ocorrido_em,
           coalesce(nullif(btrim(u.raw_user_meta_data ->> 'nome'), ''), a.ator_origem, 'Sem nome'),
           a.acao, a.entidade,
           array(select jsonb_object_keys(coalesce(a.payload_diff, '{}'::jsonb))
                 union
                 select unnest(coalesce(a.campos_sensiveis_alterados, '{}'))
                 order by 1)
      from public.audit_log a
      left join auth.users u on u.id = a.ator_id
     where a.entidade in ('dizimista', 'pessoa', 'contribuicao', 'lote_lancamento')
       and a.entidade_id = any (v_ids)
       and a.acao in ('insert', 'update')
     order by a.ocorrido_em desc, a.id desc;
end;
$$;

revoke execute on function public.dizimistas_basico(), public.nomes_da_equipe(),
  public.historico_do_registro(text, uuid) from public, anon, service_role;
grant execute on function public.dizimistas_basico(), public.nomes_da_equipe(),
  public.historico_do_registro(text, uuid) to authenticated;


-- ---------------------------------------------------------------------
-- 8. cartao_aniversario
-- ---------------------------------------------------------------------
-- O cartão é físico. A linha nasce quando o padre assina; sem linha, falta
-- preparar. Não existe terceiro estado para esquecer de atualizar.

create table public.cartao_aniversario (
  id           uuid primary key default gen_random_uuid(),
  dizimista_id uuid not null references public.dizimista(id),
  ano          smallint not null check (ano between 2020 and 2100),
  -- Quem marcou na tela, não quem assinou o cartão.
  assinado_por uuid not null references auth.users(id),
  assinado_em  timestamptz not null default now(),
  entregue_por uuid references auth.users(id),
  entregue_em  timestamptz,

  constraint cartao_um_por_ano unique (dizimista_id, ano),
  constraint cartao_entrega_completa check ((entregue_por is null) = (entregue_em is null))
);

alter table public.cartao_aniversario enable row level security;

create policy cartao_leitura
  on public.cartao_aniversario for select to authenticated
  using ((select public.tem_papel(
    array['pastoral_dizimo', 'secretaria', 'paroco', 'admin']::public.papel_sistema[])));

create policy cartao_assinatura
  on public.cartao_aniversario for insert to authenticated
  with check (
    (select public.tem_papel(array['pastoral_dizimo']::public.papel_sistema[]))
    and assinado_por = (select auth.uid())
  );

create policy cartao_entrega
  on public.cartao_aniversario for update to authenticated
  using (
    (select public.tem_papel(array['pastoral_dizimo']::public.papel_sistema[]))
    or (select public.secretaria_registra())
  );

revoke all on public.cartao_aniversario from public, anon, authenticated, service_role;
grant select on public.cartao_aniversario to authenticated;
grant insert (dizimista_id, ano) on public.cartao_aniversario to authenticated;
grant update (entregue_em) on public.cartao_aniversario to authenticated;

create or replace function public.fn_cartao_regras()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.assinado_por := coalesce(auth.uid(), new.assinado_por);
    new.assinado_em := now();
    new.entregue_por := null;
    new.entregue_em := null;
    return new;
  end if;
  if old.entregue_em is not null then
    raise exception 'cartao: já foi entregue.' using errcode = '42501';
  end if;
  new.entregue_por := coalesce(auth.uid(), new.entregue_por);
  new.entregue_em := now();
  return new;
end;
$$;

revoke execute on function public.fn_cartao_regras()
  from public, anon, authenticated, service_role;

create trigger cartao_aniversario_regras
  before insert or update on public.cartao_aniversario
  for each row execute function public.fn_cartao_regras();

create trigger cartao_aniversario_audit
  after insert or update or delete on public.cartao_aniversario
  for each row execute function public.fn_audit();

notify pgrst, 'reload schema';
