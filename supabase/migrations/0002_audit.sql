-- =====================================================================
-- 0002_audit.sql — papéis (enum + helpers) e audit_log imutável
-- =====================================================================
--
-- ORDEM CORRIGIDA (plano §2). Os documentos põem `audit_log` antes do enum
-- `papel_sistema` e dos helpers de papel. Não aplica: `audit_log.ator_papel` é
-- do tipo do enum, e as policies da tabela chamam `tem_papel()`. O enum e os
-- helpers sobem para cá, onde pertencem — são fundação de segurança, não
-- detalhe de um módulo.
--
-- DEPENDÊNCIA PARA A FRENTE, DE PROPÓSITO: os helpers leem
-- `public.usuario_papel`, criada só no 0003. Isso funciona porque eles são
-- `language plpgsql`, cujo corpo é guardado como texto e resolvido em tempo de
-- execução. Escritos em `language sql` a migration falharia aqui, com erro de
-- tabela inexistente. É o motivo de a escolha de linguagem não ser estética.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Enum de papéis
-- ---------------------------------------------------------------------
-- Os oito papéis da matriz RBAC do PRD §6. A ordem de declaração não carrega
-- semântica: a precedência é decidida em `papel_principal()`.

create type public.papel_sistema as enum (
  'admin',
  'paroco',
  'secretaria',
  'tesouraria',
  'pastoral_dizimo',
  'acao_social',
  'cantina',
  'conselho_economico'
);

-- USAGE em tipo é concedido ao PUBLIC por default do Postgres, e o 0001
-- deliberadamente não mexeu nos defaults de `types`. Explícito mesmo assim:
-- sem isso `authenticated` não consegue usar o enum em policy nem em coluna, e
-- o sintoma é o login inteiro cair com erro que aponta para outro lugar.
grant usage on type public.papel_sistema to authenticated, app_admin;


-- ---------------------------------------------------------------------
-- 2. Helpers de papel
-- ---------------------------------------------------------------------
-- DECISÃO: consulta ao banco, não claim no JWT (plano §2.1). Custom claim por
-- auth hook é mais rápido, mas abre janela de 5 a 60 minutos em que papel
-- revogado continua valendo. Um sistema cujo propósito declarado é servir de
-- prova em disputa financeira não pode ter essa janela. Se um dia migrar, só o
-- corpo de `papeis_do_usuario()` muda — nenhuma policy é reescrita. É por isso
-- que policy NUNCA faz `exists (select 1 from usuario_papel ...)` direto.
--
-- `security definer` NÃO é conveniência: é o que quebra a recursão 42P17. A
-- policy de `usuario_papel` chama `tem_papel()`, que lê `usuario_papel`. Como
-- definer, a leitura roda como o dono (`postgres`, que tem BYPASSRLS) e não
-- reentra na RLS. Sem definer, o login trava com "infinite recursion detected
-- in policy for relation usuario_papel".
--
-- `set search_path = ''` é o que impede escalada por schema shadowing: sem ele,
-- alguém que consiga criar `usuario_papel` num schema à frente no search_path
-- passa a decidir os papéis do sistema. O preço é qualificar tudo, inclusive os
-- casts de enum (`::public.papel_sistema`).

create or replace function public.papeis_do_usuario(p_user uuid default null)
returns public.papel_sistema[]
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user   uuid := coalesce(p_user, auth.uid());
  v_papeis public.papel_sistema[];
begin
  if v_user is null then
    return array[]::public.papel_sistema[];
  end if;

  select coalesce(array_agg(up.papel order by up.papel), array[]::public.papel_sistema[])
    into v_papeis
    from public.usuario_papel up
   where up.auth_user_id = v_user
     and up.status = 'aprovado'::public.status_papel;

  return v_papeis;
end;
$$;

comment on function public.papeis_do_usuario(uuid) is
  'Papéis aprovados do usuário. Único ponto que lê usuario_papel para autorização; '
  'migrar para claim de JWT no futuro reescreve só este corpo.';


create or replace function public.tem_papel(
  p_papeis public.papel_sistema[],
  p_user   uuid default null
)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := coalesce(p_user, auth.uid());
begin
  if v_user is null or p_papeis is null or cardinality(p_papeis) = 0 then
    return false;
  end if;

  return exists (
    select 1
      from public.usuario_papel up
     where up.auth_user_id = v_user
       and up.status = 'aprovado'::public.status_papel
       and up.papel = any (p_papeis)
  );
end;
$$;

comment on function public.tem_papel(public.papel_sistema[], uuid) is
  'Em policy, SEMPRE envelopado em subquery: (select public.tem_papel(...)). '
  'Solto, o planner avalia uma vez por linha e estoura o statement_timeout de 8s '
  'do role authenticated quando a tabela cresce — vira erro em produção, não lentidão.';


-- Precedência para ATRIBUIÇÃO em log e exibição. Nunca para autorização:
-- decisão de acesso é sempre `tem_papel()` com o conjunto explícito, porque um
-- usuário acumula papéis e reduzir isso a um só perde informação que a matriz
-- RBAC precisa. Ordem confirmada com a paróquia é pendência (ver relatório).
create or replace function public.papel_principal(p_user uuid default null)
returns public.papel_sistema
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user  uuid := coalesce(p_user, auth.uid());
  v_ordem public.papel_sistema[] := array[
    'paroco', 'admin', 'tesouraria', 'conselho_economico',
    'secretaria', 'pastoral_dizimo', 'acao_social', 'cantina'
  ]::public.papel_sistema[];
  v_papel public.papel_sistema;
begin
  if v_user is null then
    return null;
  end if;

  select up.papel
    into v_papel
    from public.usuario_papel up
   where up.auth_user_id = v_user
     and up.status = 'aprovado'::public.status_papel
   order by array_position(v_ordem, up.papel)
   limit 1;

  return v_papel;
end;
$$;

comment on function public.papel_principal(uuid) is
  'Só para atribuição em audit_log e exibição. Autorização usa tem_papel().';

revoke execute on function public.papeis_do_usuario(uuid) from public, anon;
revoke execute on function public.tem_papel(public.papel_sistema[], uuid) from public, anon;
revoke execute on function public.papel_principal(uuid) from public, anon;

grant execute on function public.papeis_do_usuario(uuid) to authenticated, app_admin;
grant execute on function public.tem_papel(public.papel_sistema[], uuid) to authenticated, app_admin;
grant execute on function public.papel_principal(uuid) to authenticated, app_admin;


-- ---------------------------------------------------------------------
-- 3. audit_log
-- ---------------------------------------------------------------------
-- Sem FK para auth.users de propósito (DBML): o log precisa sobreviver à
-- exclusão do usuário. Um log que some junto com o ator não serve de prova.

create table public.audit_log (
  id                         bigint generated always as identity primary key,
  ator_id                    uuid,
  ator_papel                 public.papel_sistema,
  -- Origem declarada pelo caminho B (`app.origem`): 'job:conciliacao', etc.
  -- Não está no DBML nem no PRD; entra porque o plano §2.2 exige que job sem
  -- humano seja identificável, e sem coluna própria isso viraria ator nulo
  -- silencioso. Ver §10.3: DBML e PRD são atualizados no mesmo commit.
  ator_origem                text,
  acao                       text not null,
  entidade                   text not null,
  entidade_id                uuid,
  payload_diff               jsonb,
  -- Marca de que campo vetado mudou, sem revelar valor (plano §2.2).
  campos_sensiveis_alterados text[],
  ip                         inet,
  user_agent                 text,
  ocorrido_em                timestamptz not null default now(),

  -- A whitelist no banco é a contrapartida da whitelist em audit_registrar():
  -- fecha a porta mesmo para quem escreva direto por conexão SQL.
  constraint audit_log_acao_valida check (
    acao in ('insert', 'update', 'delete', 'select_sensivel', 'login', 'login_falha', 'export')
  ),

  -- Escrita sem ator identificável é recusada. Vale para os dois caminhos:
  -- A preenche ator_id por auth.uid(); B preenche ator_origem por SET LOCAL.
  constraint audit_log_ator_identificavel check (
    ator_id is not null or ator_origem is not null
  )
);

comment on table public.audit_log is
  'Append only. update, delete e truncate bloqueados por trigger, para todo role, '
  'inclusive o dono e service_role. Log alterável não é log.';

create index idx_audit_entidade on public.audit_log (entidade, entidade_id, ocorrido_em desc);
create index idx_audit_ator     on public.audit_log (ator_id, ocorrido_em desc);
-- O Conselho Econômico tem leitura total e varre por período (PRD §6, "L total").
-- Sem este índice a tela dele é seq scan na tabela que mais cresce no sistema.
create index idx_audit_ocorrido on public.audit_log (ocorrido_em desc);

alter table public.audit_log enable row level security;

-- SEM `force row level security` aqui, e a razão é chata mas importa: `postgres`
-- (dono) tem BYPASSRLS neste projeto, e BYPASSRLS vence FORCE. Ligar FORCE não
-- mudaria nada para o dono e daria a impressão de uma barreira que não existe.
-- O que de fato segura update e delete é o trigger da seção 6 — trigger dispara
-- para dono, para service_role e para conexão direta.

-- PRD §6: Audit log é `L` para Pároco e Admin, `L total` para Conselho
-- Econômico, `X` para todos os outros.
create policy audit_log_leitura_autorizada
  on public.audit_log
  for select
  to authenticated
  using (
    (select public.tem_papel(array['paroco', 'conselho_economico', 'admin']::public.papel_sistema[]))
  );

-- Caminho B lê para relatório e conciliação. Alcance por policy explícita,
-- porque `app_admin` não tem BYPASSRLS — é isto que faz o revoke abaixo valer.
create policy audit_log_leitura_app_admin
  on public.audit_log
  for select
  to app_admin
  using (true);

-- O caminho B também registra a própria atividade (regra 4 do módulo admin).
-- O `with check` repete a constraint de propósito: policy é a camada 2, a
-- constraint é a camada que vale para quem entra por fora do PostgREST.
create policy audit_log_escrita_app_admin
  on public.audit_log
  for insert
  to app_admin
  with check (ator_id is not null or ator_origem is not null);

-- NUNCA existirá policy de update ou de delete nesta tabela, para role nenhum.

-- Camada 1 das três do plano §1.2. `revoke ... from public` sozinho NÃO basta:
-- ele só mexe no pseudo-role PUBLIC, e o Supabase concede nominalmente a `anon`,
-- `authenticated` e `service_role`. Sem os nomes na lista, um usuário logado
-- ainda faria PATCH /rest/v1/audit_log e só a ausência de policy o seguraria.
revoke all on public.audit_log from public, anon, authenticated, service_role;

-- Camada 2: grant mínimo explícito.
grant select          on public.audit_log to authenticated;
grant select, insert  on public.audit_log to app_admin;

-- E o dono também. `postgres` tem update, delete e truncate implícitos por ser
-- dono da tabela, e isso aparece em `information_schema.role_table_grants` —
-- o que reprova o sétimo assert do plano §5.2, "nenhum grant de update/delete
-- em audit_log para role algum". Não é só formalidade do teste: sem isto, um
-- script de manutenção rodando como `postgres` chega até o trigger. Com isto,
-- para antes, com "permission denied".
--
-- SELECT e INSERT ficam: `fn_audit()` e `audit_registrar()` são
-- `security definer` de dono `postgres` e é assim que escrevem no log.
--
-- Limite honesto: o dono pode se reconceder o privilégio a qualquer momento.
-- Por isso a garantia continua sendo o trigger da seção 6, não esta linha.
-- Aqui é camada, não fundo.
revoke update, delete, truncate on public.audit_log from postgres;


-- ---------------------------------------------------------------------
-- 4. Trigger genérico de auditoria
-- ---------------------------------------------------------------------
-- Recebe as COLUNAS VETADAS como argumentos do trigger. Elas nunca chegam ao
-- payload_diff — só a marca em `campos_sensiveis_alterados`.
--
-- Por que os vetados importam mais do que parecem: o Conselho Econômico lê
-- `audit_log` inteiro. Sem a lista, o diff de um update em `pessoa` entregaria
-- CPF de toda a paróquia ao Conselho pela porta dos fundos — contradizendo a
-- matriz RBAC, que lhes dá `X` em Pessoa. A partir da Fase 1: `cpf`, `rg`,
-- `token_hash`, `endereco`; na Fase 4, tudo de `familia_beneficiaria`.
--
-- `security definer` é obrigatório: `insert on audit_log` é revogado de
-- `authenticated`, então sem definer toda escrita de usuário falharia no log.
--
-- E NUNCA criar trigger de auditoria sobre `audit_log` — recursão infinita.

create or replace function public.fn_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_vetados     text[] := coalesce(tg_argv, array[]::text[]);
  v_ator        uuid;
  v_origem      text;
  v_papel       public.papel_sistema;
  v_velho       jsonb;
  v_novo        jsonb;
  v_diff        jsonb  := '{}'::jsonb;
  v_sensiveis   text[] := array[]::text[];
  v_chave       text;
  v_entidade_id uuid;
  v_ip          inet;
  v_ua          text;
begin
  ----------------------------------------------------------------
  -- Ator. Caminho A: auth.uid(). Caminho B: GUC de sessão.
  ----------------------------------------------------------------
  v_ator   := auth.uid();
  v_origem := nullif(current_setting('app.origem', true), '');

  if v_ator is null then
    begin
      v_ator := nullif(current_setting('app.ator_id', true), '')::uuid;
    exception when others then
      v_ator := null;
    end;
  end if;

  -- Falha alto e cedo. Se alguém escrever uma adminQuery_ fora de
  -- comContextoAdmin(), o erro aparece em desenvolvimento — não seis meses
  -- depois, numa auditoria, como uma linha de ator nulo que ninguém explica.
  if v_ator is null and v_origem is null then
    raise exception
      'audit: escrita em %.% sem ator identificável. Caminho A precisa de sessão '
      '(auth.uid()); caminho B precisa de comContextoAdmin() setando app.ator_id '
      'ou app.origem com SET LOCAL.',
      tg_table_schema, tg_table_name
      using errcode = '42501';
  end if;

  if v_ator is not null then
    v_papel := public.papel_principal(v_ator);
  end if;

  ----------------------------------------------------------------
  -- IP e user agent.
  -- `request.headers` traz o IP de egresso da Vercel e user agent `undici`,
  -- não os do usuário: as escritas saem de server action, não do browser.
  -- Auditar isso seria auditar a própria infraestrutura. O server client
  -- injeta x-ator-ip e x-ator-ua com os valores reais do headers() do Next.
  ----------------------------------------------------------------
  begin
    v_ip := nullif(current_setting('request.headers', true)::jsonb ->> 'x-ator-ip', '')::inet;
    v_ua := nullif(current_setting('request.headers', true)::jsonb ->> 'x-ator-ua', '');
  exception when others then
    v_ip := null;
    v_ua := null;
  end;

  ----------------------------------------------------------------
  -- Diff
  ----------------------------------------------------------------
  if tg_op <> 'INSERT' then v_velho := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then v_novo  := to_jsonb(new); end if;

  begin
    v_entidade_id := (coalesce(v_novo, v_velho) ->> 'id')::uuid;
  exception when others then
    v_entidade_id := null;   -- tabela com PK não-uuid: entidade_id fica nulo
  end;

  if tg_op = 'INSERT' then
    for v_chave in select * from jsonb_object_keys(v_novo) loop
      if v_novo -> v_chave <> 'null'::jsonb then
        if v_chave = any (v_vetados) then
          v_sensiveis := v_sensiveis || v_chave;
        else
          v_diff := v_diff || jsonb_build_object(
            v_chave, jsonb_build_object('depois', v_novo -> v_chave));
        end if;
      end if;
    end loop;

  elsif tg_op = 'UPDATE' then
    for v_chave in select * from jsonb_object_keys(v_novo) loop
      if v_novo -> v_chave is distinct from v_velho -> v_chave then
        if v_chave = any (v_vetados) then
          v_sensiveis := v_sensiveis || v_chave;
        else
          v_diff := v_diff || jsonb_build_object(
            v_chave,
            jsonb_build_object('antes', v_velho -> v_chave, 'depois', v_novo -> v_chave));
        end if;
      end if;
    end loop;

    -- Update no-op não vira ruído no log. Sem isto, um `save` que não mudou
    -- nada polui a tabela que o Conselho Econômico precisa conseguir ler.
    if v_diff = '{}'::jsonb and cardinality(v_sensiveis) = 0 then
      return null;
    end if;

  else  -- DELETE
    for v_chave in select * from jsonb_object_keys(v_velho) loop
      if v_velho -> v_chave <> 'null'::jsonb then
        if v_chave = any (v_vetados) then
          v_sensiveis := v_sensiveis || v_chave;
        else
          v_diff := v_diff || jsonb_build_object(
            v_chave, jsonb_build_object('antes', v_velho -> v_chave));
        end if;
      end if;
    end loop;
  end if;

  insert into public.audit_log (
    ator_id, ator_papel, ator_origem, acao, entidade, entidade_id,
    payload_diff, campos_sensiveis_alterados, ip, user_agent
  ) values (
    v_ator,
    v_papel,
    v_origem,
    lower(tg_op),
    tg_table_name,
    v_entidade_id,
    nullif(v_diff, '{}'::jsonb),
    nullif(v_sensiveis, array[]::text[]),
    v_ip,
    v_ua
  );

  return null;   -- AFTER trigger: retorno é ignorado
end;
$$;

comment on function public.fn_audit() is
  'Trigger genérico de auditoria. Argumentos do trigger = colunas vetadas, que '
  'nunca entram no payload_diff. Uso: '
  'create trigger x_audit after insert or update or delete on public.x '
  'for each row execute function public.fn_audit(''cpf'', ''rg'');';

revoke execute on function public.fn_audit() from public, anon;


-- ---------------------------------------------------------------------
-- 5. audit_registrar() — leitura sensível, login e export
-- ---------------------------------------------------------------------
-- Leitura, login e export não são escritas: não passam por trigger. Vêm por
-- aqui, e a whitelist é a defesa.
--
-- Dois detalhes carregam o peso:
--
-- 1. `insert`, `update` e `delete` NÃO estão na whitelist. São exclusivos do
--    trigger. Sem isso a aplicação poderia forjar um registro de escrita que
--    nunca aconteceu — ou, pior, deixar de forjar e o log parecer completo.
--
-- 2. `ator_id` vem de `auth.uid()`, NUNCA de parâmetro. É o que impede um
--    usuário autenticado de plantar entrada em nome de outro. Se o ator fosse
--    argumento, todo o valor probatório do log iria embora.

create or replace function public.audit_registrar(
  p_acao        text,
  p_entidade    text,
  p_entidade_id uuid  default null,
  p_detalhe     jsonb default null
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ator uuid := auth.uid();
  v_ip   inet;
  v_ua   text;
  v_id   bigint;
begin
  if v_ator is null then
    raise exception 'audit_registrar: exige sessão autenticada.'
      using errcode = '42501';
  end if;

  if p_acao not in ('select_sensivel', 'login', 'export') then
    raise exception
      'audit_registrar: ação "%" não permitida. insert, update e delete são '
      'exclusivos do trigger fn_audit — a aplicação não forja escrita.', p_acao
      using errcode = '22023';
  end if;

  if p_entidade is null or btrim(p_entidade) = '' then
    raise exception 'audit_registrar: entidade é obrigatória.'
      using errcode = '22023';
  end if;

  begin
    v_ip := nullif(current_setting('request.headers', true)::jsonb ->> 'x-ator-ip', '')::inet;
    v_ua := nullif(current_setting('request.headers', true)::jsonb ->> 'x-ator-ua', '');
  exception when others then
    v_ip := null;
    v_ua := null;
  end;

  insert into public.audit_log (
    ator_id, ator_papel, acao, entidade, entidade_id, payload_diff, ip, user_agent
  ) values (
    v_ator, public.papel_principal(v_ator), p_acao, p_entidade, p_entidade_id, p_detalhe, v_ip, v_ua
  )
  returning id into v_id;

  return v_id;
end;
$$;

-- `login_falha` fica FORA desta whitelist de propósito: ele acontece antes de
-- haver sessão, então `auth.uid()` é nulo e a primeira checagem recusaria. Ele
-- é escrito pela RPC de login do plano §3.6, com hash do e-mail e nunca o
-- e-mail. A ação já está na constraint da tabela, esperando essa RPC (Dia 2).

revoke execute on function public.audit_registrar(text, text, uuid, jsonb) from public, anon;
grant  execute on function public.audit_registrar(text, text, uuid, jsonb) to authenticated;


-- ---------------------------------------------------------------------
-- 6. Imutabilidade — a camada que realmente entrega a garantia
-- ---------------------------------------------------------------------
-- Camada 3 do plano §1.2. As duas primeiras (revoke nominal, grant mínimo) são
-- privilégio, e privilégio não alcança o dono da tabela nem quem tem BYPASSRLS.
-- Trigger alcança: dispara para `postgres`, para `service_role` e para conexão
-- direta por psql.
--
-- LIMITE HONESTO, que vai para o runbook: `supabase_admin` é superuser e pode
-- desabilitar o trigger. Defesa nesse nível é externa — backup em bucket com
-- object lock, conferência mensal de max(id) e count(*) pelo Conselho
-- Econômico, e credencial de superuser em cofre com o pároco.

create or replace function public.fn_audit_log_imutavel()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception
    'audit_log é append only: % recusado. Log alterável não é log.', tg_op
    using errcode = '42501',
          hint    = 'Correção de registro errado é uma NOVA linha, nunca a edição da antiga.';
end;
$$;

revoke execute on function public.fn_audit_log_imutavel() from public, anon;

create trigger audit_log_bloqueia_update
  before update on public.audit_log
  for each row execute function public.fn_audit_log_imutavel();

create trigger audit_log_bloqueia_delete
  before delete on public.audit_log
  for each row execute function public.fn_audit_log_imutavel();

create trigger audit_log_bloqueia_truncate
  before truncate on public.audit_log
  for each statement execute function public.fn_audit_log_imutavel();


-- ---------------------------------------------------------------------
-- 7. Travas
-- ---------------------------------------------------------------------
-- O 0001 registra por que estas existem: não há como fechar EXECUTE para
-- PUBLIC por default privilege, então a única proteção é o revoke nominal em
-- cada função — e convenção não segura isso. Aqui a migration falha; em
-- `tests/rls/cobertura.test.ts` o CI falha.

do $$
declare
  v_abertas text;
begin
  select string_agg(p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')',
                    ', ' order by p.proname)
    into v_abertas
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and has_function_privilege('anon', p.oid, 'execute');

  if v_abertas is not null then
    raise exception
      'Função em public executável por anon: %. Toda função precisa de '
      '"revoke execute ... from public, anon" na migration que a cria.', v_abertas
      using errcode = '42501';
  end if;
end;
$$;

do $$
declare
  v_mutaveis text;
begin
  select string_agg(p.proname, ', ' order by p.proname)
    into v_mutaveis
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.prosecdef
     and not exists (
       select 1 from unnest(coalesce(p.proconfig, array[]::text[])) c
        where c like 'search\_path=%'
     );

  if v_mutaveis is not null then
    raise exception
      'security definer com search_path mutável em public: %. É escalada por '
      'schema shadowing esperando acontecer.', v_mutaveis
      using errcode = '42501';
  end if;
end;
$$;

notify pgrst, 'reload schema';
