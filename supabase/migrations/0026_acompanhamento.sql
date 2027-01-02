-- =====================================================================
-- 0026 — A última contribuição de cada dizimista ativo (DIZ-003-R02, #59)
-- =====================================================================
-- Exige revisão dedicada: diz quem deixou de contribuir, que é dado sensível.
--
-- A função entrega os fatos; quem decide é `dominio/acompanhamento.ts`. Sem valor,
-- quantidade nem total de meses: a tela não mostra (R03), e por isso não saem daqui.
--
-- O papel é conferido aqui, e não só pela RLS, como na 0011: com a chave ligada, a
-- Secretaria lê as contribuições dos próprios lotes, e a Tesouraria lê todas.
-- `security invoker`: as policies de quem chama continuam valendo.

create function public.ultima_contribuicao_dos_ativos()
returns table (
  id                  uuid,
  codigo              integer,
  nome                text,
  telefone            text,
  preferencia_contato text,
  observacao_contato  text,
  mirim               boolean,
  responsavel_nome    text,
  inscrito_em         date,
  -- Nulo: nenhuma que valha.
  ultima_competencia  date
)
language sql
stable
set search_path = ''
as $$
  select d.id, d.codigo, p.nome, p.telefone, p.preferencia_contato, p.observacao_contato,
         d.mirim,
         -- Pode ter sido informado só pelo código de dizimista dele.
         coalesce(d.responsavel_nome, pr.nome),
         (d.criado_em at time zone 'America/Sao_Paulo')::date,
         (select max(k.competencia)
            from public.contribuicao k
           where k.dizimista_id = d.id
             and k.estornado_em is null)
    from public.dizimista d
    join public.pessoa p on p.id = d.pessoa_id
    left join public.dizimista dr on dr.id = d.responsavel_dizimista_id
    left join public.pessoa pr on pr.id = dr.pessoa_id
   where d.status = 'ativo'::public.status_dizimista
     and (select public.tem_papel(
           array['pastoral_dizimo', 'paroco', 'admin']::public.papel_sistema[]))
   order by d.codigo;
$$;

revoke execute on function public.ultima_contribuicao_dos_ativos()
  from public, anon, service_role;
grant execute on function public.ultima_contribuicao_dos_ativos() to authenticated;

notify pgrst, 'reload schema';
