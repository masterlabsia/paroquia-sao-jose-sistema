-- =====================================================================
-- 0024 — O Conselho vê a auditoria sem os valores do Dízimo (DIZ-002-R06, #51)
-- =====================================================================
-- Exige revisão dedicada: muda quem lê a auditoria. Decisão em docs/adr/009.
--
-- O diff de uma contribuição traz valor, forma, lote e dizimista; o do lote, o
-- dinheiro contado. O registro continua inteiro, porque é prova: muda só a leitura
-- do Conselho. RLS filtra linha, e não coluna, por isso a função.

-- O que o Conselho lê inteiro. É a lista do que PODE: tabela nova nasce fechada.
create function public.auditoria_aberta_ao_conselho(p_entidade text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_entidade in ('paroquia', 'usuario_papel', 'conta', 'sessao', 'cobertura_rls');
$$;

revoke execute on function public.auditoria_aberta_ao_conselho(text)
  from public, anon, service_role;
grant execute on function public.auditoria_aberta_ao_conselho(text) to authenticated;

alter policy audit_log_leitura_autorizada on public.audit_log
  using (
    (select public.tem_papel(array['paroco', 'admin']::public.papel_sistema[]))
    or ((select public.tem_papel(array['conselho_economico']::public.papel_sistema[]))
        and public.auditoria_aberta_ao_conselho(entidade))
  );

-- Todos os registros, do mais novo para o mais antigo. Nos fechados, `payload_diff`
-- vem nulo, e `campos` diz o que mudou: é por ele que se reconhece um estorno.
create function public.auditoria_do_conselho(
  -- O `id` do último da página anterior.
  p_antes  bigint default null,
  p_limite integer default 100
)
returns table (
  id           bigint,
  ocorrido_em  timestamptz,
  ator_id      uuid,
  ator_papel   public.papel_sistema,
  ator_origem  text,
  acao         text,
  entidade     text,
  entidade_id  uuid,
  campos       text[],
  payload_diff jsonb,
  ip           inet,
  user_agent   text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.tem_papel(array['conselho_economico']::public.papel_sistema[]) then
    return;
  end if;

  return query
    select a.id, a.ocorrido_em, a.ator_id, a.ator_papel, a.ator_origem, a.acao, a.entidade,
           a.entidade_id,
           array(select jsonb_object_keys(coalesce(a.payload_diff, '{}'::jsonb))
                 union
                 select unnest(coalesce(a.campos_sensiveis_alterados, '{}'))
                 order by 1),
           case when public.auditoria_aberta_ao_conselho(a.entidade) then a.payload_diff end,
           a.ip, a.user_agent
      from public.audit_log a
     where p_antes is null or a.id < p_antes
     order by a.id desc
     limit least(greatest(coalesce(p_limite, 100), 1), 1000);
end;
$$;

revoke execute on function public.auditoria_do_conselho(bigint, integer)
  from public, anon, service_role;
grant execute on function public.auditoria_do_conselho(bigint, integer) to authenticated;

notify pgrst, 'reload schema';
