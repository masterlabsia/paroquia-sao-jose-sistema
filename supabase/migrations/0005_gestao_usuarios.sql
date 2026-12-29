-- =====================================================================
-- 0005_gestao_usuarios.sql — o que a tela de Usuários e acessos exige
-- =====================================================================
-- Nenhuma tabela nova. Uma leitura de `auth.users`, que o PostgREST não expõe,
-- e a trava de transição de `usuario_papel`.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. usuarios_do_sistema() — quem tem conta
-- ---------------------------------------------------------------------
-- `security definer` porque `authenticated` não lê o schema `auth`, e não deve
-- passar a ler: a função devolve quatro colunas, a tabela tem hash de senha.
-- O filtro de papel está DENTRO dela. Quem não é pároco nem admin recebe zero
-- linhas, como em qualquer tabela com RLS.

create or replace function public.usuarios_do_sistema()
returns table (id uuid, nome text, email text, ultimo_acesso timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id,
         nullif(btrim(u.raw_user_meta_data ->> 'nome'), ''),
         u.email::text,
         u.last_sign_in_at
    from auth.users u
   where (select public.tem_papel(array['paroco', 'admin']::public.papel_sistema[]))
     and u.deleted_at is null
   order by 2 nulls last, 3;
$$;

comment on function public.usuarios_do_sistema() is
  'Contas para a gestão de usuários. Só pároco e admin recebem linhas (PRD §6).';

revoke execute on function public.usuarios_do_sistema()
  from public, anon, service_role;
grant execute on function public.usuarios_do_sistema() to authenticated;


-- ---------------------------------------------------------------------
-- 2. Transição de usuario_papel
-- ---------------------------------------------------------------------
-- A policy de update diz QUEM altera a linha (pároco), não O QUE. Sem isto, um
-- pároco falando direto com o PostgREST podia gravar `aprovado_por` de outra
-- pessoa, trocar o `solicitado_por` para escapar da constraint de segregação,
-- ou mudar o papel de um pedido já aprovado. O valor probatório da tabela
-- depende de o carimbo vir do banco, não de quem chama.

create or replace function public.fn_usuario_papel_transicao()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ator uuid := auth.uid();
begin
  if new.id             is distinct from old.id
     or new.auth_user_id   is distinct from old.auth_user_id
     or new.papel          is distinct from old.papel
     or new.solicitado_por is distinct from old.solicitado_por
     or new.solicitado_em  is distinct from old.solicitado_em
  then
    raise exception 'usuario_papel: o pedido é imutável; só o status muda.'
      using errcode = '42501';
  end if;

  -- Manutenção por psql não tem sessão. Os carimbos ficam por conta de quem
  -- roda, e `fn_audit` já exige `app.origem`.
  if old.status = 'solicitado'::public.status_papel
     and new.status = 'aprovado'::public.status_papel then
    if v_ator is not null then
      new.aprovado_por := v_ator;
      new.aprovado_em  := now();
    end if;

  elsif old.status = 'solicitado'::public.status_papel
     and new.status = 'rejeitado'::public.status_papel then
    if v_ator is not null then
      new.rejeitado_por := v_ator;
      new.rejeitado_em  := now();
    end if;

  elsif old.status = 'aprovado'::public.status_papel
     and new.status = 'revogado'::public.status_papel then
    -- Quem aprovou continua sendo quem aprovou.
    new.aprovado_por := old.aprovado_por;
    new.aprovado_em  := old.aprovado_em;
    if v_ator is not null then
      new.revogado_por := v_ator;
      new.revogado_em  := now();
    end if;

    -- Sem pároco ninguém aprova; sem admin ninguém pede. Nos dois casos a
    -- única saída seria psql com credencial de owner.
    if old.papel in ('paroco'::public.papel_sistema, 'admin'::public.papel_sistema) then
      -- Serializa revogações simultâneas: sem a trava, duas transações veriam
      -- uma à outra como "ainda resta um" e as duas passariam.
      perform pg_advisory_xact_lock(hashtext('usuario_papel:ultimo:' || old.papel::text));
      if not exists (
        select 1 from public.usuario_papel up
         where up.papel = old.papel
           and up.status = 'aprovado'::public.status_papel
           and up.id <> old.id
      ) then
        raise exception 'usuario_papel: não se retira o último % do sistema.', old.papel
          using errcode = 'PS001';
      end if;
    end if;

  else
    raise exception 'usuario_papel: transição inválida, de % para %.', old.status, new.status
      using errcode = '42501';
  end if;

  return new;
end;
$$;

comment on function public.fn_usuario_papel_transicao() is
  'Pedido imutável, transições válidas, carimbo de autoria vindo de auth.uid() '
  'e proteção do último pároco e do último admin (errcode PS001).';

revoke execute on function public.fn_usuario_papel_transicao()
  from public, anon, authenticated, service_role;

create trigger usuario_papel_transicao
  before update on public.usuario_papel
  for each row execute function public.fn_usuario_papel_transicao();


-- ---------------------------------------------------------------------
-- 3. Trava (idêntica à do 0002 — ver o 0001 para o porquê)
-- ---------------------------------------------------------------------
do $$
declare
  v_abertas text;
begin
  select string_agg(p.proname, ', ' order by p.proname)
    into v_abertas
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and has_function_privilege('anon', p.oid, 'execute');

  if v_abertas is not null then
    raise exception 'Função em public executável por anon: %.', v_abertas
      using errcode = '42501';
  end if;
end;
$$;

notify pgrst, 'reload schema';
