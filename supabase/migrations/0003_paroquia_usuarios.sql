-- =====================================================================
-- 0003_paroquia_usuarios.sql — paroquia, usuario_papel e bootstrap
-- =====================================================================
--
-- CORREÇÃO DE PREMISSA (plano §1.3). O PRD e o DBML dão a `usuario_papel` uma
-- coluna `concedido_por` para implementar a regra 6.1.6, "admin executa, pároco
-- aprova, ambos registrados". Com uma coluna só, ou grava o admin e perde o
-- pároco, ou o inverso — e não existe estado "aguardando" que a tela do pároco
-- possa listar. A regra fica sem implementação e ninguém percebe.
--
-- Isso não é detalhe de modelagem. É a ÚNICA segregação de função que a Fase 0
-- entrega, e é a defesa contra o risco R9 (disputa financeira usando o sistema
-- como prova). Se um admin pode se autoconceder `tesouraria` sozinho, o resto
-- do modelo de segurança é teatro.
--
-- Aqui a tabela ganha máquina de estado — `status`, `solicitado_por`,
-- `aprovado_por`, `revogado_por` — e `concedido_por`/`concedido_em`/`ativo`
-- viram colunas geradas, para PRD e DBML continuarem verdadeiros sem manter
-- dado duplicado à mão.
-- =====================================================================


create type public.status_papel as enum (
  'solicitado',   -- admin pediu; aparece na fila do pároco
  'aprovado',     -- pároco aprovou; é o único estado que concede acesso
  'rejeitado',    -- pároco recusou
  'revogado'      -- foi aprovado e depois retirado
);

grant usage on type public.status_papel to authenticated, app_admin;


-- ---------------------------------------------------------------------
-- 1. paroquia
-- ---------------------------------------------------------------------
-- Registro único na prática, sem constraint que force isso: o DBML diz que a
-- tabela existe "para deixar a porta encostada para multi-paróquia sem pagar o
-- custo de RLS por tenant agora". Um `unique index on ((true))` fecharia essa
-- porta, então fica de fora de propósito.

create table public.paroquia (
  id       uuid primary key default gen_random_uuid(),
  nome     text not null,
  cnpj     text,
  diocese  text,
  endereco jsonb,
  contato  jsonb,
  logo_url text
);

comment on table public.paroquia is
  'Registro único. Multi-paróquia não é escopo da v1, mas o id existe para não '
  'exigir reescrita de FK depois.';

alter table public.paroquia enable row level security;

-- FORCE aqui é seguro — `paroquia` não é lida por helper de policy, então não
-- há recursão possível (compare com o comentário de `usuario_papel` abaixo).
--
-- Nota honesta sobre o que FORCE entrega: `postgres`, dono da tabela, tem
-- BYPASSRLS neste projeto, e BYPASSRLS vence FORCE. Então FORCE não muda nada
-- para o dono — o que é bom, porque é o que deixa `seed.sql` e a criação
-- manual do registro em produção funcionarem. O valor dele é vincular qualquer
-- dono futuro sem BYPASSRLS e registrar a intenção no schema.
alter table public.paroquia force row level security;

-- Leitura liberada a todo usuário autenticado: a casca de 280px mostra nome e
-- logo em toda tela, e não há dado pessoal aqui. `anon` fica de fora — a tela
-- de login usa arte estática (public/imagens/), não o banco.
create policy paroquia_leitura
  on public.paroquia
  for select
  to authenticated
  using (true);

-- A matriz RBAC do PRD §6 não tem linha "Paróquia": é configuração
-- institucional, não módulo. Tratada como o vizinho mais próximo, "Gestão de
-- usuários" — pároco e admin. Confirmar com a paróquia (ver relatório).
create policy paroquia_escrita
  on public.paroquia
  for insert
  to authenticated
  with check (
    (select public.tem_papel(array['paroco', 'admin']::public.papel_sistema[]))
  );

create policy paroquia_atualizacao
  on public.paroquia
  for update
  to authenticated
  using (
    (select public.tem_papel(array['paroco', 'admin']::public.papel_sistema[]))
  )
  with check (
    (select public.tem_papel(array['paroco', 'admin']::public.papel_sistema[]))
  );

-- Sem policy de delete: a paróquia não se apaga pela aplicação.

create policy paroquia_leitura_app_admin
  on public.paroquia
  for select
  to app_admin
  using (true);

revoke all on public.paroquia from public, anon, authenticated, service_role;
grant select, insert, update on public.paroquia to authenticated;
grant select                 on public.paroquia to app_admin;

-- `contato` é vetado do diff. É jsonb com telefone e e-mail de pessoas
-- identificáveis da secretaria, e o Conselho Econômico lê `audit_log` inteiro
-- (PRD §6, "L total"). Sem o veto, o histórico de alterações entregaria esses
-- contatos a quem a matriz dá `X` em Pessoa.
create trigger paroquia_audit
  after insert or update or delete on public.paroquia
  for each row execute function public.fn_audit('contato');


-- ---------------------------------------------------------------------
-- 2. usuario_papel — a máquina de estado
-- ---------------------------------------------------------------------

create table public.usuario_papel (
  id             uuid primary key default gen_random_uuid(),
  auth_user_id   uuid not null references auth.users(id) on delete cascade,
  papel          public.papel_sistema not null,
  status         public.status_papel  not null default 'solicitado',

  -- Quem pediu. `not null`: pedido sem autor não existe.
  solicitado_por uuid        not null references auth.users(id),
  solicitado_em  timestamptz not null default now(),

  -- Quem aprovou. Pároco.
  aprovado_por   uuid references auth.users(id),
  aprovado_em    timestamptz,

  rejeitado_por  uuid references auth.users(id),
  rejeitado_em   timestamptz,

  revogado_por   uuid references auth.users(id),
  revogado_em    timestamptz,

  motivo         text,

  -- Compatibilidade com o PRD §5.2 e o DBML, sem dado duplicado à mão.
  -- Geradas, então não há como ficarem fora de sincronia com o status.
  concedido_por  uuid        generated always as (aprovado_por) stored,
  concedido_em   timestamptz generated always as (aprovado_em)  stored,
  ativo          boolean     generated always as (status = 'aprovado'::public.status_papel) stored,

  -- ---------------------------------------------------------------
  -- A regra 6.1.6 do PRD, como constraint.
  --
  -- Sem isto, um admin insere a própria linha com status 'aprovado' e vira
  -- tesouraria sozinho. Nenhuma policy pega esse caso: ele estaria agindo
  -- dentro do papel que já tem. Só a constraint pega, e por isso ela é a
  -- defesa e não a policy.
  -- ---------------------------------------------------------------
  constraint usuario_papel_segregacao_funcao check (
    aprovado_por is null or aprovado_por <> solicitado_por
  ),

  -- Estado e carimbos não se contradizem. Barato agora, impagável quando o
  -- log for usado como prova e alguém perguntar "quem aprovou isso?".
  constraint usuario_papel_estado_coerente check (
    case status
      when 'solicitado'::public.status_papel then
        aprovado_por is null and rejeitado_por is null and revogado_por is null
      when 'aprovado'::public.status_papel then
        aprovado_por is not null and aprovado_em is not null
        and rejeitado_por is null and revogado_por is null
      when 'rejeitado'::public.status_papel then
        rejeitado_por is not null and rejeitado_em is not null
        and aprovado_por is null and revogado_por is null
      when 'revogado'::public.status_papel then
        revogado_por is not null and revogado_em is not null
        and aprovado_por is not null
    end
  )
);

comment on table public.usuario_papel is
  'Concessão de papel: admin solicita, pároco aprova. Nunca a mesma pessoa nos '
  'dois lados — constraint usuario_papel_segregacao_funcao.';

-- O DBML pede `unique (auth_user_id, papel)` sem condição. Não serve: com a
-- máquina de estado, um papel rejeitado ou revogado precisa poder ser
-- solicitado de novo, e o unique cheio bloquearia para sempre. Parcial nos
-- estados vigentes dá a mesma garantia sem esse efeito.
create unique index usuario_papel_unico_vigente
  on public.usuario_papel (auth_user_id, papel)
  where status in ('solicitado'::public.status_papel, 'aprovado'::public.status_papel);

-- Serve `papeis_do_usuario()`, `tem_papel()` e `papel_principal()`, que rodam
-- em toda policy do sistema. É o índice mais quente da instalação.
create index usuario_papel_aprovados
  on public.usuario_papel (auth_user_id)
  where status = 'aprovado'::public.status_papel;

-- A fila de aprovação do pároco (critério de verificação 3 do plano §9).
create index usuario_papel_fila_aprovacao
  on public.usuario_papel (solicitado_em)
  where status = 'solicitado'::public.status_papel;

alter table public.usuario_papel enable row level security;

-- ---------------------------------------------------------------------
-- NUNCA `force row level security` NESTA TABELA.
--
-- Daqui a seis meses, "vou forçar RLS em tudo para ficar consistente" vai
-- parecer boa ideia. Não é, e o modo de falha é ruim: as policies abaixo
-- chamam `tem_papel()`, que lê `usuario_papel`. `tem_papel()` é
-- `security definer` e roda como `postgres`, que tem BYPASSRLS — é isso que
-- corta o ciclo. FORCE submete o dono à RLS, o BYPASSRLS deixa de valer, a
-- policy volta a chamar a função que lê a tabela que dispara a policy, e o
-- Postgres devolve 42P17 "infinite recursion detected in policy for relation
-- usuario_papel". Sintoma: ninguém mais consegue logar. Inclusive você.
--
-- Em `paroquia` o FORCE é seguro e está ligado, porque nenhum helper de policy
-- lê `paroquia`. A assimetria é intencional.
-- ---------------------------------------------------------------------

-- Cada um enxerga os próprios papéis; pároco e admin enxergam todos, porque
-- precisam operar a fila de aprovação.
create policy usuario_papel_leitura
  on public.usuario_papel
  for select
  to authenticated
  using (
    auth_user_id = (select auth.uid())
    or (select public.tem_papel(array['paroco', 'admin']::public.papel_sistema[]))
  );

-- Admin executa: só cria pedido, e só em nome próprio como solicitante.
-- `status = 'solicitado'` no with check impede que a inserção já nasça
-- aprovada — que seria a forma óbvia de contornar a segregação.
create policy usuario_papel_solicitacao
  on public.usuario_papel
  for insert
  to authenticated
  with check (
    (select public.tem_papel(array['admin']::public.papel_sistema[]))
    and solicitado_por = (select auth.uid())
    and status = 'solicitado'::public.status_papel
  );

-- Pároco aprova. Só ele muda status — aprovar, rejeitar e revogar são atos de
-- aprovação, e concentrá-los aqui é o que mantém a segregação legível.
create policy usuario_papel_aprovacao
  on public.usuario_papel
  for update
  to authenticated
  using (
    (select public.tem_papel(array['paroco']::public.papel_sistema[]))
  )
  with check (
    (select public.tem_papel(array['paroco']::public.papel_sistema[]))
  );

-- Sem policy de delete: revogação é mudança de status, nunca sumiço de linha.
-- Histórico de quem teve qual acesso e quando é justamente o que o log precisa.

create policy usuario_papel_leitura_app_admin
  on public.usuario_papel
  for select
  to app_admin
  using (true);

revoke all on public.usuario_papel from public, anon, authenticated, service_role;
grant select, insert, update on public.usuario_papel to authenticated;
grant select                 on public.usuario_papel to app_admin;

create trigger usuario_papel_audit
  after insert or update or delete on public.usuario_papel
  for each row execute function public.fn_audit();


-- ---------------------------------------------------------------------
-- 3. bootstrap_fundadores — o problema que trava na terça-feira
-- ---------------------------------------------------------------------
-- Não existe pároco para aprovar o primeiro admin, nem admin para solicitar o
-- primeiro pároco. Sem uma saída explícita, a instalação para aqui.
--
-- Roda UMA vez, por `psql`, com credencial de owner, e é registrada no runbook
-- com data, hora e as duas contas. Não é chamável pela aplicação: o revoke no
-- fim tira `authenticated`, `anon` e `service_role`.

create or replace function public.bootstrap_fundadores(
  p_email_paroco text,
  p_email_admin  text
)
returns table (papel public.papel_sistema, conta uuid, email text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email_paroco text := lower(btrim(coalesce(p_email_paroco, '')));
  v_email_admin  text := lower(btrim(coalesce(p_email_admin,  '')));
  v_paroco uuid;
  v_admin  uuid;
begin
  if v_email_paroco = '' or v_email_admin = '' then
    raise exception 'bootstrap_fundadores: os dois e-mails são obrigatórios.'
      using errcode = '22023';
  end if;

  -- A tentação de acumular os dois papéis "só no começo" destrói a segregação
  -- de função de forma permanente, porque ninguém volta para desfazer.
  if v_email_paroco = v_email_admin then
    raise exception
      'bootstrap_fundadores: pároco e admin não podem ser a mesma conta. '
      'A segregação de função é a única defesa da Fase 0 contra o risco R9.'
      using errcode = '22023';
  end if;

  if exists (
    select 1 from public.usuario_papel
     where status = 'aprovado'::public.status_papel
  ) then
    raise exception
      'bootstrap_fundadores: já existe papel aprovado. O bootstrap roda uma vez '
      'só. Concessão depois disso é admin solicita, pároco aprova.'
      using errcode = '22023';
  end if;

  select u.id into v_paroco from auth.users u where lower(u.email) = v_email_paroco;
  if v_paroco is null then
    raise exception 'bootstrap_fundadores: não há conta em auth.users com e-mail %.',
      v_email_paroco using errcode = '22023';
  end if;

  select u.id into v_admin from auth.users u where lower(u.email) = v_email_admin;
  if v_admin is null then
    raise exception 'bootstrap_fundadores: não há conta em auth.users com e-mail %.',
      v_email_admin using errcode = '22023';
  end if;

  -- `fn_audit` recusa escrita sem ator, e aqui não há sessão: a chamada vem de
  -- `psql`. Declara a origem, do mesmo jeito que um job faz.
  perform set_config('app.origem', 'bootstrap_fundadores', true);

  -- Admin solicita os dois, pároco aprova os dois. A segregação é respeitada
  -- (solicitante <> aprovador em ambas as linhas). O pároco aprova a própria
  -- nomeação, o que é inevitável no primeiro registro — e é exatamente por
  -- isso que esta função roda uma vez, fica no log e vai para o runbook.
  insert into public.usuario_papel (
    auth_user_id, papel, status, solicitado_por, aprovado_por, aprovado_em, motivo
  ) values
    (v_paroco, 'paroco'::public.papel_sistema, 'aprovado'::public.status_papel,
     v_admin, v_paroco, now(), 'bootstrap da Fase 0'),
    (v_admin,  'admin'::public.papel_sistema,  'aprovado'::public.status_papel,
     v_admin, v_paroco, now(), 'bootstrap da Fase 0');

  return query
    select up.papel, up.auth_user_id, u.email::text
      from public.usuario_papel up
      join auth.users u on u.id = up.auth_user_id
     where up.motivo = 'bootstrap da Fase 0'
     order by up.papel;
end;
$$;

comment on function public.bootstrap_fundadores(text, text) is
  'Roda uma vez, por psql, com credencial de owner. Recusa e-mails iguais e '
  'recusa rodar se já houver papel aprovado. Registrar no runbook.';

revoke execute on function public.bootstrap_fundadores(text, text)
  from public, anon, authenticated, service_role;


-- ---------------------------------------------------------------------
-- 4. Travas (idênticas às do 0002 — ver o 0001 para o porquê)
-- ---------------------------------------------------------------------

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
      'security definer com search_path mutável em public: %.', v_mutaveis
      using errcode = '42501';
  end if;
end;
$$;

-- Toda tabela em `public` com RLS ligada, ao menos uma policy, e trigger de
-- auditoria — exceto `audit_log`, que não pode auditar a si mesma sob pena de
-- recursão infinita. É a regra "nenhuma tabela sobe sem isso no mesmo arquivo"
-- verificada em vez de confiada.
do $$
declare
  v_falhas text;
begin
  select string_agg(format('%s (%s)', c.relname, motivo), '; ' order by c.relname)
    into v_falhas
    from pg_class c
    join lateral (
      select case
        when not c.relrowsecurity then 'RLS desligada'
        when not exists (select 1 from pg_policy p where p.polrelid = c.oid) then 'sem policy'
        when c.relname <> 'audit_log'
             and not exists (
               select 1 from pg_trigger t
                where t.tgrelid = c.oid and not t.tgisinternal
                  and t.tgfoid = 'public.fn_audit()'::regprocedure
             ) then 'sem trigger de auditoria'
      end as motivo
    ) m on m.motivo is not null
   where c.relnamespace = 'public'::regnamespace
     and c.relkind = 'r';

  if v_falhas is not null then
    raise exception 'Tabela em public fora do padrão de segurança: %', v_falhas
      using errcode = '42501';
  end if;
end;
$$;

notify pgrst, 'reload schema';
