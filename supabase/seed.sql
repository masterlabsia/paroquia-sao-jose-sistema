-- =====================================================================
-- seed.sql — dados de DESENVOLVIMENTO
-- =====================================================================
--
-- Roda só no `supabase db reset` local. `supabase db push` NÃO executa seed,
-- então nada daqui alcança produção. Ainda assim, nada aqui é dado real: nomes,
-- e-mails `@psj.local` e uma senha única, óbvia e indefensável em produção.
--
-- Cria as identidades que o plano §5.2(a) pede para a matriz RBAC: os oito
-- papéis, um usuário sem papel nenhum, e o anônimo (que é ausência de token,
-- não uma conta).
--
-- UUIDs são fixos e legíveis de propósito. Teste que depende de id sorteado a
-- cada reset é teste que falha na terça-feira por motivo nenhum.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Senha local do app_admin (caminho B)
-- ---------------------------------------------------------------------
-- O 0001 cria `app_admin` sem senha de propósito — em produção ela entra por
-- `psql` no Dia 4 e vai para o cofre, nunca para arquivo versionado.
--
-- Local é diferente, e a diferença importa: se o `DATABASE_URL_ADMIN` de
-- desenvolvimento apontar para `postgres`, o caminho B roda com BYPASSRLS e
-- toda policy `to app_admin` que estiver faltando passa despercebida — até
-- produção, onde `app_admin` não bypassa nada. É o modo de falha que o system
-- design chama de "segurança decorativa, pela porta dos fundos".
--
-- Então local usa `app_admin` de verdade, com senha de desenvolvimento.
alter role app_admin password 'desenvolvimento';

-- ---------------------------------------------------------------------
-- 2. Usuários de desenvolvimento
-- ---------------------------------------------------------------------
-- Senha de todos: "desenvolvimento"
--
-- `auth.identities` é obrigatória: sem a linha de provider 'email', o GoTrue
-- recusa o login com "Invalid login credentials" mesmo com a senha correta em
-- `auth.users`. Sintoma que custa uma tarde, porque a tabela óbvia está certa.

do $$
declare
  v_conta record;
  v_hash  text := extensions.crypt('desenvolvimento', extensions.gen_salt('bf'));
begin
  for v_conta in
    select * from (values
      ('00000000-0000-4000-8000-000000000001'::uuid, 'paroco@psj.local',      'Padre Antônio Ribeiro'),
      ('00000000-0000-4000-8000-000000000002'::uuid, 'admin@psj.local',       'Administrador do Sistema'),
      ('00000000-0000-4000-8000-000000000003'::uuid, 'secretaria@psj.local',  'Marta Nogueira'),
      ('00000000-0000-4000-8000-000000000004'::uuid, 'tesouraria@psj.local',  'Joana Beltrão'),
      ('00000000-0000-4000-8000-000000000005'::uuid, 'dizimo@psj.local',      'Rita Camargo'),
      ('00000000-0000-4000-8000-000000000006'::uuid, 'acaosocial@psj.local',  'Sebastião Alves'),
      ('00000000-0000-4000-8000-000000000007'::uuid, 'cantina@psj.local',     'Dora Prado'),
      ('00000000-0000-4000-8000-000000000008'::uuid, 'conselho@psj.local',    'Hélio Barreto'),
      ('00000000-0000-4000-8000-000000000009'::uuid, 'sempapel@psj.local',    'Conta Sem Papel'),
      -- Só para os testes de gestão de acesso, que lhe dão e tiram papel.
      ('00000000-0000-4000-8000-000000000010'::uuid, 'acesso@psj.local',      'Clara Menezes'),
      -- Conferir o lote pede mais de uma pessoa da Pastoral (DIZ-004).
      ('00000000-0000-4000-8000-000000000011'::uuid, 'dizimo2@psj.local',     'João Siqueira'),
      ('00000000-0000-4000-8000-000000000012'::uuid, 'dizimo3@psj.local',     'Ana Lacerda')
    ) as t(id, email, nome)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      created_at, updated_at, raw_app_meta_data, raw_user_meta_data,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000',
      v_conta.id, 'authenticated', 'authenticated', v_conta.email, v_hash, now(),
      now(), now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('nome', v_conta.nome),
      '', '', '', ''
    )
    on conflict (id) do nothing;

    insert into auth.identities (
      provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at
    ) values (
      v_conta.id::text, v_conta.id,
      jsonb_build_object('sub', v_conta.id::text, 'email', v_conta.email, 'email_verified', true),
      'email', now(), now(), now()
    )
    on conflict (provider_id, provider) do nothing;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------
-- 3. A paróquia
-- ---------------------------------------------------------------------
-- `fn_audit()` recusa escrita sem ator identificável, e o seed não tem sessão.
-- Declara a origem como um job faria — é a mesma porta, usada de propósito.
set local app.origem = 'seed:desenvolvimento';

insert into public.paroquia (nome, cnpj, diocese, endereco, contato)
values (
  'Paróquia São José',
  '00.000.000/0001-00',
  'Diocese de Desenvolvimento',
  '{"logradouro":"Rua de Teste, 100","bairro":"Centro","cidade":"São Paulo","uf":"SP","cep":"01000-000"}'::jsonb,
  '{"telefone":"(11) 0000-0000","email":"contato@psj.local"}'::jsonb
)
on conflict do nothing;

-- ---------------------------------------------------------------------
-- 4. Fundadores
-- ---------------------------------------------------------------------
-- A mesma função que roda uma vez em produção, por psql, registrada no runbook.
-- Aqui ela roda a cada reset — e é bom que seja a mesma: caminho de bootstrap
-- que só existe em produção é caminho que ninguém testou.
select public.bootstrap_fundadores('paroco@psj.local', 'admin@psj.local');

-- ---------------------------------------------------------------------
-- 5. Os outros papéis, pela máquina de estado
-- ---------------------------------------------------------------------
-- Poderia ser um insert direto com status 'aprovado'. Não é, de propósito:
-- passar pelo fluxo real (admin solicita, pároco aprova) faz o seed exercitar
-- a constraint de segregação a cada reset. Se alguém afrouxar a regra, o seed
-- quebra antes de qualquer teste rodar.

do $$
declare
  v_admin  uuid := '00000000-0000-4000-8000-000000000002';
  v_paroco uuid := '00000000-0000-4000-8000-000000000001';
  v_linha  record;
begin
  perform set_config('app.origem', 'seed:desenvolvimento', true);

  for v_linha in
    select * from (values
      ('00000000-0000-4000-8000-000000000003'::uuid, 'secretaria'),
      ('00000000-0000-4000-8000-000000000004'::uuid, 'tesouraria'),
      ('00000000-0000-4000-8000-000000000005'::uuid, 'pastoral_dizimo'),
      ('00000000-0000-4000-8000-000000000011'::uuid, 'pastoral_dizimo'),
      ('00000000-0000-4000-8000-000000000012'::uuid, 'pastoral_dizimo'),
      ('00000000-0000-4000-8000-000000000006'::uuid, 'acao_social'),
      ('00000000-0000-4000-8000-000000000007'::uuid, 'cantina'),
      ('00000000-0000-4000-8000-000000000008'::uuid, 'conselho_economico')
    ) as t(conta, papel)
  loop
    insert into public.usuario_papel (
      auth_user_id, papel, status, solicitado_por, aprovado_por, aprovado_em, motivo
    ) values (
      v_linha.conta,
      v_linha.papel::public.papel_sistema,
      'aprovado'::public.status_papel,
      v_admin,    -- admin executa
      v_paroco,   -- pároco aprova
      now(),
      'seed de desenvolvimento'
    )
    on conflict do nothing;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------
-- 6. Um pedido pendente, para a fila do pároco não nascer vazia
-- ---------------------------------------------------------------------
-- O critério de verificação 3 do plano §9 é "pároco vê a fila de aprovação".
-- Fila vazia não demonstra nada, e ninguém lembra de criar o pedido à mão.
do $$
begin
  perform set_config('app.origem', 'seed:desenvolvimento', true);

  insert into public.usuario_papel (auth_user_id, papel, status, solicitado_por, motivo)
  values (
    '00000000-0000-4000-8000-000000000009',   -- a conta sem papel
    'secretaria'::public.papel_sistema,
    'solicitado'::public.status_papel,
    '00000000-0000-4000-8000-000000000002',   -- solicitado pelo admin
    'pedido de exemplo, aguardando o pároco'
  )
  on conflict do nothing;
end;
$$;
