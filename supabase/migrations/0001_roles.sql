-- =====================================================================
-- 0001_roles.sql — inverter os default privileges do Supabase; role app_admin
-- =====================================================================
--
-- CORREÇÃO DE PREMISSA (plano §1.1). O system design manda criar `app_user sem
-- BYPASSRLS` para o caminho A. Não existe role do caminho A: ele não abre
-- conexão SQL nenhuma — fala HTTP com o PostgREST, que faz `SET LOCAL ROLE
-- authenticated` a partir do JWT. `anon` e `authenticated` já são nativos e já
-- não têm BYPASSRLS. Criar `app_user` seria role sem consumidor, dando falsa
-- sensação de proteção configurada.
--
-- O trabalho real deste arquivo é outro, e é urgente.
--
-- ---------------------------------------------------------------------
-- O QUE O BANCO REALMENTE FAZ (medido neste projeto, Postgres 17.6,
-- Supabase CLI 2.115.0 — não presumido a partir dos documentos)
-- ---------------------------------------------------------------------
--
-- Tabela nova criada por `postgres` em `public` nasce com:
--     anon=Dxtm  authenticated=Dxtm  service_role=Dxtm
--
--   D = TRUNCATE   x = REFERENCES   t = TRIGGER   m = MAINTAIN
--
-- Ou seja: nesta versão da imagem, tabela nova NÃO nasce legível nem gravável
-- por anônimo — o plano §1.1 descreve uma versão anterior, mais permissiva.
-- Mas nasce **truncável por visitante anônimo**, o que é pior do que parece:
-- TRUNCATE não é filtrado por RLS. `enable row level security` não segura um
-- TRUNCATE. Uma policy perfeita não segura um TRUNCATE. A única coisa que
-- segura é não conceder o privilégio — que é o que este arquivo faz.
--
-- Função nova nasce com `proacl` nulo, e ACL nula em função significa
-- **EXECUTE para PUBLIC**. Aqui o plano está exatamente certo: toda função
-- nova é chamável por RPC por `anon`, inclusive `security definer`. É o vetor
-- de escalada mais barato que existe neste stack.
--
-- Depois deste arquivo, o privilégio em `public` passa a ser allowlist: nada é
-- concedido sem uma linha explícita na migration que cria o objeto.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Inverter os default privileges
-- ---------------------------------------------------------------------
-- `for role postgres` é o que importa: as migrations rodam como `postgres`,
-- tanto no `db reset` local quanto no `db push` para a nuvem, então é o
-- default dele que decide o que as nossas tabelas herdam.

alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated, service_role;

alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated, service_role;

alter default privileges for role postgres in schema public
  revoke all on functions from anon, authenticated, service_role;

-- FUNÇÕES: NÃO DÁ PARA FECHAR POR DEFAULT PRIVILEGE. Medido, não presumido.
--
-- O default do PostgreSQL (não do Supabase) concede EXECUTE em toda função ao
-- pseudo-role PUBLIC. A linha que parece resolver é esta, e ela é um NO-OP:
--
--     alter default privileges for role postgres in schema public
--       revoke execute on functions from public;
--
-- Ela é aceita, retorna `ALTER DEFAULT PRIVILEGES`, e não muda nada: a entrada
-- em `pg_default_acl` continua `{postgres=X/postgres}` antes e depois, e a
-- função criada em seguida sai com `proacl` nulo — que em função significa
-- EXECUTE para PUBLIC. Verificado com `has_function_privilege('anon', ...)`,
-- que é o único teste que vale aqui: ler `proacl` engana, porque nulo parece
-- "sem privilégio" e significa o contrário.
--
-- Deixar a linha no arquivo seria pior do que não ter: alguém revisando o diff
-- marcaria o item como resolvido. É exatamente a "segurança decorativa" que o
-- system design nomeia.
--
-- O que funciona é o revoke nominal por função, e por isso ele é obrigatório em
-- TODA função criada daqui para a frente:
--
--     revoke execute on function public.<nome>(<args>) from public, anon;
--     grant  execute on function public.<nome>(<args>) to authenticated;   -- se for o caso
--
-- Esquecer essa linha publica um RPC para visitante anônimo, `security definer`
-- inclusive. Como convenção não segura isso, cada migration que cria função
-- termina com uma trava que relê `has_function_privilege` e falha se sobrou
-- alguma aberta (ver fim do 0002 e do 0003).

-- DELIBERADAMENTE NÃO REVOGADO: `on types`. O default concede USAGE em tipo ao
-- PUBLIC, e é disso que `authenticated` precisa para usar `public.papel_sistema`
-- em policy e em coluna. Revogar aqui derruba o login inteiro no 0002, com erro
-- que aponta para o lugar errado.

-- `service_role` também entra no revoke acima. É intencional: o caminho B é o
-- `app_admin`, e a service key nunca sai do servidor (anti-requisito nº 1 do
-- PRD). Role privilegiado sem consumidor é superfície de ataque de graça.

-- Tabelas criadas por `supabase_admin` em `public` herdam um default bem mais
-- permissivo (`anon=arwdDxtm`). Nada do nosso fluxo cria tabela com esse dono,
-- mas se `postgres` tiver como fechar também, fecha. Se não tiver, avisa em vez
-- de falhar: não é pré-requisito, e abortar a migration por isso seria pior.
do $$
begin
  execute 'alter default privileges for role supabase_admin in schema public '
          'revoke all on tables from anon, authenticated, service_role';
  execute 'alter default privileges for role supabase_admin in schema public '
          'revoke all on sequences from anon, authenticated, service_role';
  raise notice '0001: default privileges de supabase_admin em public também fechados.';
exception
  when insufficient_privilege or others then
    raise notice '0001: sem privilégio para alterar os defaults de supabase_admin. '
                 'Só importa se alguém criar tabela em public com esse dono.';
end $$;

-- PG15+ já não concede CREATE em `public` ao PUBLIC. Idempotente e barato.
revoke create on schema public from public;


-- ---------------------------------------------------------------------
-- 2. Role do caminho B
-- ---------------------------------------------------------------------
-- `app_admin` é o role do Drizzle + postgres-js (plano §3.7): relatório
-- agregado, conciliação e job. Ele abre conexão SQL de verdade, então precisa
-- de LOGIN — ao contrário de `anon`/`authenticated`, que são alvos de
-- `SET LOCAL ROLE` feito pelo PostgREST.
--
-- SEM BYPASSRLS, e isso não é detalhe: o alcance do caminho B vem de policy
-- explícita `to app_admin`, escrita tabela a tabela. É o que faz o revoke do
-- `audit_log` no 0002 ser garantia real e não decoração.
--
-- SEM SENHA AQUI, de propósito. A senha entra por `psql` no Dia 4 e vai para o
-- cofre, nunca para arquivo versionado:
--     alter role app_admin password '<gerada>';
-- Enquanto não tiver senha, o role existe mas não conecta — que é o estado
-- correto para um repositório público.

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'app_admin') then
    create role app_admin login;
  end if;
end $$;

-- NÃO dá para escrever `alter role app_admin nosuperuser nobypassrls` aqui:
-- `postgres` no Supabase não é superuser, e o Postgres só deixa superuser mexer
-- nos atributos SUPERUSER, BYPASSRLS e REPLICATION. A tentativa falha com
-- 42501 "Only roles with the SUPERUSER attribute may alter roles...".
--
-- Isso não é obstáculo — é a razão de a trava da seção 3 existir. O default do
-- `create role` já é NOSUPERUSER/NOBYPASSRLS/NOCREATEDB/NOCREATEROLE, e o que
-- garante que continue assim é a verificação, não o DDL. Se alguém com
-- superuser conceder BYPASSRLS ao `app_admin`, a próxima migration para de
-- aplicar e o CI fica vermelho — que é bem mais visível do que um `alter role`
-- silenciosamente redundante.
--
-- NOINHERIT não é atributo reservado a superuser, então este dá:
alter role app_admin noinherit login;

-- `authenticated` tem statement_timeout de 8s por padrão do Supabase. O caminho
-- B faz agregação e conciliação, que legitimamente passam disso — mas sem
-- limite nenhum um job travado segura conexão do pool indefinidamente.
alter role app_admin set statement_timeout = '30s';
alter role app_admin set idle_in_transaction_session_timeout = '60s';

grant usage on schema public to app_admin;
grant usage on schema extensions to app_admin;

-- Nada além de USAGE. Todo acesso a tabela do caminho B é grant nominal na
-- migration que cria a tabela, acompanhado de policy `to app_admin`.


-- ---------------------------------------------------------------------
-- 3. Trava
-- ---------------------------------------------------------------------
-- O anti-requisito "nunca conceder BYPASSRLS ao role do caminho A" deixou de
-- ser linha de DDL e virou verificação (plano §1.1). Aqui ela falha a migration;
-- em `tests/rls/cobertura.test.ts` ela falha o CI.
--
-- `postgres` e `service_role` TÊM bypassrls neste projeto e ficam fora da lista
-- de propósito — são roles de plataforma, não roles da aplicação. O plano §5.2
-- nomeia exatamente estes três.

do $$
declare
  v_infratores text;
begin
  select string_agg(rolname, ', ' order by rolname)
    into v_infratores
    from pg_roles
   where rolname in ('anon', 'authenticated', 'app_admin')
     and (rolbypassrls or rolsuper);

  if v_infratores is not null then
    raise exception
      'BYPASSRLS ou SUPERUSER em role da aplicação: %. A camada 2 da defesa em '
      'profundidade não existe com isso ligado.', v_infratores
      using errcode = '42501';
  end if;
end $$;

notify pgrst, 'reload schema';
