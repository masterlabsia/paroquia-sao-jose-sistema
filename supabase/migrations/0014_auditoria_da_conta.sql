-- =====================================================================
-- 0014 — Troca de senha e de e-mail entram na auditoria
-- =====================================================================
-- As duas são gravadas pelo Supabase Auth, fora do schema `public`, e nenhum
-- gatilho as via. Aqui, no banco, vale para todo caminho: a tela Minha conta, a
-- API chamada direto e o painel do Supabase.
--
-- Só o fato, nunca o valor: o Conselho Econômico lê `audit_log` inteiro. O Auth
-- não informa quem fez, então `ator_id` fica nulo e a origem é declarada;
-- `entidade_id` é a conta que mudou.

create or replace function public.fn_audit_conta()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.audit_log
    (ator_origem, acao, entidade, entidade_id, campos_sensiveis_alterados)
  values (
    'supabase_auth', 'update', 'conta', new.id,
    array_remove(array[
      case when new.encrypted_password is distinct from old.encrypted_password then 'senha' end,
      case when new.email is distinct from old.email then 'email' end
    ], null)
  );
  return null;
end;
$$;

comment on function public.fn_audit_conta() is
  'Registra que a senha ou o e-mail de uma conta mudou, sem o valor.';

revoke execute on function public.fn_audit_conta()
  from public, anon, authenticated, service_role;

create trigger conta_audit
  after update of encrypted_password, email on auth.users
  for each row
  when (new.encrypted_password is distinct from old.encrypted_password
        or new.email is distinct from old.email)
  execute function public.fn_audit_conta();
