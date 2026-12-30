-- =====================================================================
-- 0010 — A Administração também escreve o cadastro de dizimista
-- =====================================================================
-- Pedido do responsável em 29/12/2026: a Pastoral e a Administração editam. Muda
-- só quem pode chamar as três funções; o corpo é o do 0007. Lote, contribuição e
-- cartão continuam como estavam: a Administração lê e não registra.
--
-- `create or replace` mantém os grants: `authenticated` chama, `anon` não.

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
  if not public.tem_papel(array['pastoral_dizimo', 'secretaria', 'admin']::public.papel_sistema[]) then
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

create or replace function public.atualizar_dizimista(p_id uuid, p_dados jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.tem_papel(array['pastoral_dizimo', 'secretaria', 'admin']::public.papel_sistema[]) then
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
  if not public.tem_papel(array['pastoral_dizimo', 'secretaria', 'admin']::public.papel_sistema[]) then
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

notify pgrst, 'reload schema';
