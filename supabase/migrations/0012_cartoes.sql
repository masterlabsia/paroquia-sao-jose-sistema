-- =====================================================================
-- 0012 — Assinar, entregar e desfazer cartões (DIZ-001, R07 a R09 e R11)
-- =====================================================================
--   a preparar  ->  assinado  ->  entregue
--
-- Cada passo é uma função que confere o papel e carimba autor e hora. A escrita
-- direta na tabela acaba. Nada é apagado: desfazer a assinatura deixa a linha
-- vazia, que volta a valer "a preparar".
--
-- Erros que a aplicação traduz (errcode):
--   PS005  fora do prazo de assinar
--   PS006  cartão ainda não assinado
--   PS007  o cartão não está na situação que se quer desfazer

-- ---------------------------------------------------------------------
-- 1. A tabela
-- ---------------------------------------------------------------------

alter table public.cartao_aniversario
  alter column assinado_por drop not null,
  alter column assinado_em  drop not null,
  alter column assinado_em  drop default,
  add constraint cartao_assinatura_completa check ((assinado_por is null) = (assinado_em is null)),
  add constraint cartao_so_entrega_assinado check (entregue_em is null or assinado_em is not null);

drop policy cartao_assinatura on public.cartao_aniversario;
drop policy cartao_entrega on public.cartao_aniversario;
revoke insert (dizimista_id, ano), update (entregue_em)
  on public.cartao_aniversario from authenticated;

-- Carimbava a escrita direta, que não existe mais.
drop trigger cartao_aniversario_regras on public.cartao_aniversario;
drop function public.fn_cartao_regras();


-- ---------------------------------------------------------------------
-- 2. Os três passos
-- ---------------------------------------------------------------------
-- `security definer` porque ninguém escreve na tabela.

-- Devolve quantos passaram a "assinado" agora. Quem já estava, ficou inativo ou
-- mudou de data desde que a lista abriu fica de fora, sem erro.
create or replace function public.assinar_cartoes(p_dizimistas uuid[], p_ano integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_mes_atual integer := extract(year from public.hoje())::integer * 12
                         + extract(month from public.hoje())::integer;
  v_feitos    integer;
begin
  if not public.tem_papel(array['pastoral_dizimo']::public.papel_sistema[]) then
    raise exception 'cartao: só a Pastoral do Dízimo assina.' using errcode = '42501';
  end if;

  -- Em ordem, para duas listas iguais ao mesmo tempo esperarem uma pela outra em
  -- vez de se travarem. Quem chega depois não muda a autoria.
  insert into public.cartao_aniversario as c (dizimista_id, ano, assinado_por, assinado_em)
  select d.id, p_ano, auth.uid(), now()
    from public.dizimista d
    join public.pessoa p on p.id = d.pessoa_id
   where d.id = any (p_dizimistas)
     and d.status = 'ativo'::public.status_dizimista
     -- Do mês anterior ao do aniversário até o fim do mês seguinte.
     and abs(p_ano * 12 + p.nascimento_mes - v_mes_atual) <= 1
   order by d.id
  on conflict (dizimista_id, ano) do update
     set assinado_por = excluded.assinado_por, assinado_em = excluded.assinado_em
   where c.assinado_em is null;
  get diagnostics v_feitos = row_count;

  -- Só é erro quando a lista inteira está fora do prazo.
  if v_feitos = 0 and not exists (
    select 1 from public.dizimista d
      join public.pessoa p on p.id = d.pessoa_id
     where d.id = any (p_dizimistas)
       and abs(p_ano * 12 + p.nascimento_mes - v_mes_atual) <= 1
  ) then
    raise exception 'cartao: fora do prazo de assinar.' using errcode = 'PS005';
  end if;
  return v_feitos;
end;
$$;


-- `agora` falso: já tinha sido entregue, por `quem` e `em`. Nada é gravado.
create or replace function public.entregar_cartao(p_dizimista uuid, p_ano integer)
returns table (agora boolean, quem text, em timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cartao public.cartao_aniversario;
  v_agora  boolean;
begin
  if not (public.tem_papel(array['pastoral_dizimo']::public.papel_sistema[])
          -- A Secretaria só opera a mesa dos próprios lotes (R08).
          or (public.secretaria_registra() and exists (
            select 1 from public.lote_lancamento l
             where l.aberto_por = auth.uid() and l.status = 'aberto'::public.status_lote))) then
    raise exception 'cartao: sem permissão para entregar.' using errcode = '42501';
  end if;

  select * into v_cartao from public.cartao_aniversario c
   where c.dizimista_id = p_dizimista and c.ano = p_ano
     for update;
  if v_cartao.assinado_em is null then
    raise exception 'cartao: ainda não foi assinado.' using errcode = 'PS006';
  end if;

  v_agora := v_cartao.entregue_em is null;
  if v_agora then
    update public.cartao_aniversario c
       set entregue_por = auth.uid(), entregue_em = now()
     where c.id = v_cartao.id
    returning * into v_cartao;
  end if;

  return query
    select v_agora,
           coalesce(nullif(btrim(u.raw_user_meta_data ->> 'nome'), ''), 'Sem nome'),
           v_cartao.entregue_em
      from auth.users u
     where u.id = v_cartao.entregue_por;
end;
$$;


-- Um passo por vez. `p_situacao` é a que a tela mostrava: sem ela, um clique
-- repetido desfaria a entrega e, em seguida, a assinatura.
create or replace function public.desfazer_cartao(p_dizimista uuid, p_ano integer, p_situacao text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.tem_papel(array['pastoral_dizimo']::public.papel_sistema[]) then
    raise exception 'cartao: só a Pastoral do Dízimo desfaz.' using errcode = '42501';
  end if;

  if p_situacao = 'entregue' then
    update public.cartao_aniversario c
       set entregue_por = null, entregue_em = null
     where c.dizimista_id = p_dizimista and c.ano = p_ano and c.entregue_em is not null;
  elsif p_situacao = 'assinado' then
    update public.cartao_aniversario c
       set assinado_por = null, assinado_em = null
     where c.dizimista_id = p_dizimista and c.ano = p_ano
       and c.assinado_em is not null and c.entregue_em is null;
  else
    raise exception 'cartao: só se desfaz a entrega ou a assinatura.' using errcode = '22023';
  end if;

  if not found then
    raise exception 'cartao: a situação já mudou.' using errcode = 'PS007';
  end if;
end;
$$;

revoke execute on function public.assinar_cartoes(uuid[], integer),
  public.entregar_cartao(uuid, integer),
  public.desfazer_cartao(uuid, integer, text) from public, anon, service_role;
grant execute on function public.assinar_cartoes(uuid[], integer),
  public.entregar_cartao(uuid, integer),
  public.desfazer_cartao(uuid, integer, text) to authenticated;


-- ---------------------------------------------------------------------
-- 3. O histórico do dizimista mostra os cartões
-- ---------------------------------------------------------------------
-- O corpo é o do 0007, mais os cartões. Os grants continuam.

create or replace function public.historico_do_registro(p_entidade text, p_id uuid)
returns table (ocorrido_em timestamptz, quem text, acao text, entidade text, campos text[])
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_ids uuid[];
begin
  if p_entidade = 'dizimista' then
    if not public.tem_papel(
      array['pastoral_dizimo', 'secretaria', 'paroco', 'admin']::public.papel_sistema[]) then
      return;
    end if;
    select array[d.id, d.pessoa_id] into v_ids from public.dizimista d where d.id = p_id;
    v_ids := v_ids || array(
      select c.id from public.cartao_aniversario c where c.dizimista_id = p_id);
    -- Que houve contribuição já é dado de contribuição: a Secretaria não vê.
    if public.tem_papel(array['pastoral_dizimo', 'paroco', 'admin']::public.papel_sistema[]) then
      v_ids := v_ids || array(select c.id from public.contribuicao c where c.dizimista_id = p_id);
    end if;

  elsif p_entidade = 'lote_lancamento' then
    if not (
      public.tem_papel(
        array['pastoral_dizimo', 'tesouraria', 'paroco', 'admin']::public.papel_sistema[])
      or (public.secretaria_registra() and exists (
        select 1 from public.lote_lancamento l where l.id = p_id and l.aberto_por = auth.uid()))
    ) then
      return;
    end if;
    v_ids := array[p_id] || array(select c.id from public.contribuicao c where c.lote_id = p_id);

  else
    raise exception 'historico: registro sem histórico na tela.' using errcode = '22023';
  end if;

  return query
    select a.ocorrido_em,
           coalesce(nullif(btrim(u.raw_user_meta_data ->> 'nome'), ''), a.ator_origem, 'Sem nome'),
           -- Assinar e desfazer mudam as mesmas colunas. Como valor nenhum sai
           -- daqui, quem distingue os dois é a ação.
           case
             when a.entidade <> 'cartao_aniversario' then a.acao
             when a.payload_diff ? 'entregue_em' then
               case when a.payload_diff -> 'entregue_em' ->> 'depois' is null
                 then 'desfez_entrega' else 'entregou' end
             when a.payload_diff -> 'assinado_em' ->> 'depois' is null then 'desfez_assinatura'
             else 'assinou'
           end,
           a.entidade,
           array(select jsonb_object_keys(coalesce(a.payload_diff, '{}'::jsonb))
                 union
                 select unnest(coalesce(a.campos_sensiveis_alterados, '{}'))
                 order by 1)
      from public.audit_log a
      left join auth.users u on u.id = a.ator_id
     where a.entidade in ('dizimista', 'pessoa', 'contribuicao', 'lote_lancamento',
                          'cartao_aniversario')
       and a.entidade_id = any (v_ids)
       and a.acao in ('insert', 'update')
     order by a.ocorrido_em desc, a.id desc;
end;
$$;

notify pgrst, 'reload schema';
