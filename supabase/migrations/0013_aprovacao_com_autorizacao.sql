-- =====================================================================
-- 0013 — A administração aprova papel com a autorização do pároco
-- =====================================================================
-- A regra 6.1.6 do PRD ("administração pede, pároco aprova") ganha uma segunda
-- via: a administração registra que o pároco autorizou, quando e como. Decisão
-- em docs/adr/008-aprovacao-com-autorizacao-do-paroco.md.
--
-- O registro nunca diz que o pároco aprovou no sistema: `aprovado_por` é a conta
-- da administração, e `autorizacao` guarda o que ela declarou.
--
-- Continuam só com o pároco: retirar acesso, conceder o papel de pároco e
-- aprovar papel para a própria conta da administração.
--
-- Erro que a aplicação traduz: PS008, a autorização não vale para este caso.

alter table public.usuario_papel
  add column autorizado_em date,
  add column autorizacao   text,
  add constraint usuario_papel_autorizacao_completa check (
    (autorizacao is null) = (autorizado_em is null)
    and (autorizacao is null or length(btrim(autorizacao)) >= 10)
  ),
  -- Autorização só existe em papel que foi aprovado.
  add constraint usuario_papel_autorizacao_so_aprovado check (
    autorizacao is null or aprovado_por is not null
  ),
  -- Quem pediu só aprova se documentar a autorização.
  drop constraint usuario_papel_segregacao_funcao,
  add constraint usuario_papel_segregacao_funcao check (
    aprovado_por is null or aprovado_por <> solicitado_por or autorizacao is not null
  );

comment on table public.usuario_papel is
  'Concessão de papel: a administração pede e o pároco aprova, ou a administração '
  'aprova documentando a autorização dele (autorizado_em, autorizacao).';


-- `security definer` porque a policy de update continua só do pároco: por fora
-- desta função, a administração não aprova nada.
create or replace function public.aprovar_com_autorizacao(
  p_usuario       uuid,
  p_papeis        public.papel_sistema[],
  p_autorizado_em date,
  p_autorizacao   text
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_feitos integer;
begin
  if not public.tem_papel(array['admin']::public.papel_sistema[]) then
    raise exception 'usuario_papel: só a administração registra a autorização.'
      using errcode = '42501';
  end if;

  if p_usuario = auth.uid() or 'paroco'::public.papel_sistema = any (p_papeis) then
    raise exception 'usuario_papel: este caso só o pároco aprova.' using errcode = 'PS008';
  end if;

  if coalesce(cardinality(p_papeis), 0) = 0
     or p_autorizado_em is null or p_autorizado_em > public.hoje()
     or length(btrim(coalesce(p_autorizacao, ''))) < 10 then
    raise exception 'usuario_papel: a autorização precisa de data e de como foi dada.'
      using errcode = '22023';
  end if;

  -- O papel que já tem pedido aguardando aproveita o pedido, e quem pediu
  -- continua registrado.
  insert into public.usuario_papel (auth_user_id, papel, solicitado_por)
  select distinct p_usuario, papel, auth.uid()
    from unnest(p_papeis) as papel
   order by papel
  on conflict (auth_user_id, papel)
    where status in ('solicitado'::public.status_papel, 'aprovado'::public.status_papel)
    do nothing;

  update public.usuario_papel up
     set status        = 'aprovado'::public.status_papel,
         autorizado_em = p_autorizado_em,
         autorizacao   = btrim(p_autorizacao)
   where up.auth_user_id = p_usuario
     and up.papel = any (p_papeis)
     and up.status = 'solicitado'::public.status_papel;
  get diagnostics v_feitos = row_count;
  return v_feitos;
end;
$$;

comment on function public.aprovar_com_autorizacao(uuid, public.papel_sistema[], date, text) is
  'A administração aprova papel de outra pessoa documentando quando e como o '
  'pároco autorizou. Devolve quantos papéis passaram a valer.';

revoke execute on function
  public.aprovar_com_autorizacao(uuid, public.papel_sistema[], date, text)
  from public, anon, service_role;
grant execute on function
  public.aprovar_com_autorizacao(uuid, public.papel_sistema[], date, text)
  to authenticated;


-- ---------------------------------------------------------------------
-- A autorização é imutável
-- ---------------------------------------------------------------------
-- Entra no instante da aprovação, pela função acima, e nunca mais muda: retirar o
-- papel não apaga quem disse que o pároco autorizou.
--
-- NÃO é `security definer` de propósito: `current_user` separa a escrita direta
-- (`authenticated`) da que vem da função. Sem isso, quem acumula pároco e
-- administração aprovaria o próprio pedido preenchendo a coluna à mão.
create or replace function public.fn_usuario_papel_autorizacao()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.autorizacao is distinct from old.autorizacao
      or new.autorizado_em is distinct from old.autorizado_em)
     and (current_user = 'authenticated'
          or old.status <> 'solicitado'::public.status_papel) then
    raise exception 'usuario_papel: a autorização só entra na aprovação e não muda depois.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke execute on function public.fn_usuario_papel_autorizacao()
  from public, anon, authenticated, service_role;

create trigger usuario_papel_autorizacao
  before update on public.usuario_papel
  for each row execute function public.fn_usuario_papel_autorizacao();

notify pgrst, 'reload schema';
