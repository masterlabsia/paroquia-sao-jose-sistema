-- =====================================================================
-- 0018 — Corrigir lote fechado com a aprovação de outra pessoa (DIZ-004-R10 e R09)
-- =====================================================================
-- Até aqui, quem opera a mesa corrigia e estornava em lote fechado na hora,
-- sozinho. Agora vira um pedido, e a contribuição só muda quando outra pessoa o
-- aprova. O lote não reabre, e o recibo de entrega não muda. Lote aberto
-- continua como era.
--
-- Erros que a aplicação traduz:
--   PS016  lote fechado: só com pedido aprovado
--   PS017  este registro já tem pedido em espera
--   PS018  quem pediu não decide
--   PS019  o pedido já foi decidido
--   PS020  lote aberto: corrige-se direto

create table public.correcao_pedida (
  id              uuid primary key default gen_random_uuid(),
  contribuicao_id uuid not null references public.contribuicao(id),
  lote_id         uuid not null references public.lote_lancamento(id),

  -- O que entra no lugar. Tudo nulo: é só o estorno.
  dizimista_id uuid references public.dizimista(id),
  competencia  date,
  valor        numeric(12,2),
  forma        public.forma_contribuicao,
  envio_id     uuid,

  motivo     text not null,
  pedido_por uuid not null references auth.users(id),
  pedido_em  timestamptz not null default now(),

  -- Nulo: esperando.
  aprovada      boolean,
  decidido_por  uuid references auth.users(id),
  decidido_em   timestamptz,
  motivo_recusa text,

  constraint correcao_completa_ou_estorno check (
    num_nonnulls(dizimista_id, competencia, valor, forma, envio_id) in (0, 5)
  ),
  constraint correcao_valida check (valor > 0 and extract(day from competencia) = 1),
  constraint correcao_motivo check (length(btrim(motivo)) between 10 and 500),
  constraint correcao_decisao check (
    case
      when aprovada is null then
        decidido_por is null and decidido_em is null and motivo_recusa is null
      else
        decidido_por is not null and decidido_em is not null and decidido_por <> pedido_por
        and case when aprovada then motivo_recusa is null
              else coalesce(length(btrim(motivo_recusa)), 0) between 10 and 500 end
    end
  )
);

create unique index correcao_uma_em_espera on public.correcao_pedida (contribuicao_id)
  where aprovada is null;
-- `fn_contribuicao_regras` procura a aprovada; e a segunda nunca existe.
create unique index correcao_uma_aprovada on public.correcao_pedida (contribuicao_id)
  where aprovada;
create index correcao_lote on public.correcao_pedida (lote_id);

alter table public.correcao_pedida enable row level security;

create policy correcao_leitura
  on public.correcao_pedida for select to authenticated
  using (
    (select public.tem_papel(
      array['paroco', 'admin', 'tesouraria', 'pastoral_dizimo']::public.papel_sistema[]))
    or (
      (select public.secretaria_registra())
      and exists (select 1 from public.lote_lancamento l
                   where l.id = lote_id and l.aberto_por = (select auth.uid()))
    )
  );

-- Ninguém escreve direto: só as duas funções abaixo.
revoke all on public.correcao_pedida from public, anon, authenticated, service_role;
grant select on public.correcao_pedida to authenticated;

create trigger correcao_pedida_audit
  after insert or update or delete on public.correcao_pedida
  for each row execute function public.fn_audit('motivo', 'motivo_recusa');


-- O corpo é o do 0016. Em lote fechado, só passa o que foi aprovado.
create or replace function public.fn_contribuicao_regras()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ator     uuid := auth.uid();
  v_lote     public.lote_lancamento;
  v_original public.contribuicao;
  v_pedido   public.correcao_pedida;
begin
  if tg_op = 'UPDATE' then
    if old.estornado_em is not null then
      raise exception 'contribuicao: já foi estornada.' using errcode = 'PS004';
    end if;
    -- Compara a linha inteira, menos o estorno: coluna nova nasce protegida.
    if to_jsonb(new) - array['motivo_estorno', 'estornado_por', 'estornado_em']
       is distinct from
       to_jsonb(old) - array['motivo_estorno', 'estornado_por', 'estornado_em'] then
      raise exception 'contribuicao: não se altera. Estorne e registre de novo.'
        using errcode = '42501';
    end if;
    -- A mesma trava do registro: estorno no meio do fechamento mudaria a soma.
    select * into v_lote from public.lote_lancamento l
     where l.id = old.lote_id for no key update;
    if v_lote.status <> 'aberto'::public.status_lote then
      -- Só `decidir_correcao` chega aqui com o pedido aprovado e a contribuição
      -- ainda valendo. A autoria é de quem pediu; quem aprovou está no pedido.
      select * into v_pedido from public.correcao_pedida p
       where p.contribuicao_id = old.id and p.aprovada;
      if not found then
        raise exception 'contribuicao: o lote já fechou. Peça a correção.' using errcode = 'PS016';
      end if;
      v_ator := v_pedido.pedido_por;
    end if;
    new.motivo_estorno := btrim(new.motivo_estorno);
    new.estornado_por := coalesce(v_ator, new.estornado_por);
    new.estornado_em := now();
    perform public.lote_mudou(v_lote);
    return new;
  end if;

  -- Espera um fechamento em curso terminar e então enxerga o lote já fechado.
  select * into v_lote from public.lote_lancamento l
   where l.id = new.lote_id for no key update;
  if not found then
    raise exception 'contribuicao: lote inexistente.' using errcode = '23503';
  end if;

  if new.substitui_id is not null then
    select * into v_original from public.contribuicao c where c.id = new.substitui_id;
    if v_original.estornado_em is null or v_original.lote_id <> new.lote_id then
      raise exception 'contribuicao: só substitui uma estornada do mesmo lote.'
        using errcode = '23514';
    end if;
    if v_lote.status <> 'aberto'::public.status_lote then
      select * into v_pedido from public.correcao_pedida p
       where p.contribuicao_id = v_original.id and p.aprovada and p.envio_id = new.envio_id;
      if not found then
        raise exception 'contribuicao: o lote já fechou. Peça a correção.' using errcode = 'PS016';
      end if;
      v_ator := v_pedido.pedido_por;
    end if;
  elsif v_lote.status <> 'aberto'::public.status_lote then
    raise exception 'contribuicao: o lote já foi fechado.' using errcode = 'PS003';
  end if;

  if v_lote.origem = 'pix_direto' and new.forma <> 'pix' then
    raise exception 'contribuicao: lote de PIX direto só recebe PIX.' using errcode = '23514';
  end if;
  if new.data_pagamento > public.hoje() then
    raise exception 'contribuicao: a data não pode ser futura.' using errcode = '23514';
  end if;

  if v_ator is not null then new.lancado_por := v_ator; end if;
  new.lancado_em := now();
  new.estornado_por := null;
  new.estornado_em := null;
  new.motivo_estorno := null;
  perform public.lote_mudou(v_lote);
  return new;
end;
$$;


-- Sem os cinco últimos: pede o estorno.
create or replace function public.pedir_correcao(
  p_contribuicao uuid,
  p_motivo       text,
  p_envio        uuid    default null,
  p_dizimista    uuid    default null,
  p_competencia  date    default null,
  p_valor        numeric default null,
  p_forma        public.forma_contribuicao default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ator   uuid := auth.uid();
  v_antiga public.contribuicao;
  v_lote   public.lote_lancamento;
  v_id     uuid;
begin
  -- Trava a contribuição: a decisão de um pedido anterior pode estar em curso.
  select * into v_antiga from public.contribuicao c where c.id = p_contribuicao for no key update;
  select * into v_lote from public.lote_lancamento l where l.id = v_antiga.lote_id;
  if not (
    public.tem_papel(array['pastoral_dizimo']::public.papel_sistema[])
    or (public.secretaria_registra() and coalesce(v_lote.aberto_por = v_ator, false))
  ) then
    raise exception 'correcao: sem permissão para pedir.' using errcode = '42501';
  end if;
  if v_antiga.id is null then
    raise exception 'correcao: contribuição não encontrada.' using errcode = 'P0002';
  end if;
  if v_lote.status = 'aberto'::public.status_lote then
    raise exception 'correcao: o lote está aberto. Corrija direto.' using errcode = 'PS020';
  end if;
  if v_antiga.estornado_em is not null then
    raise exception 'correcao: a contribuição já foi estornada.' using errcode = 'PS004';
  end if;
  if v_lote.origem = 'pix_direto' and p_forma <> 'pix' then
    raise exception 'correcao: lote de PIX direto só recebe PIX.' using errcode = '23514';
  end if;
  if exists (select 1 from public.correcao_pedida p
              where p.contribuicao_id = v_antiga.id and p.aprovada is null) then
    raise exception 'correcao: este registro já tem pedido em espera.' using errcode = 'PS017';
  end if;

  insert into public.correcao_pedida (contribuicao_id, lote_id, dizimista_id, competencia, valor,
                                      forma, envio_id, motivo, pedido_por)
  values (v_antiga.id, v_lote.id, p_dizimista, p_competencia, p_valor,
          p_forma, p_envio, btrim(p_motivo), v_ator)
  returning id into v_id;
  return v_id;
end;
$$;


create or replace function public.decidir_correcao(
  p_pedido uuid, p_aprova boolean, p_motivo text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ator   uuid := auth.uid();
  v_pedido public.correcao_pedida;
begin
  if not public.tem_papel(array['pastoral_dizimo', 'paroco', 'admin']::public.papel_sistema[]) then
    raise exception 'correcao: sem permissão para decidir.' using errcode = '42501';
  end if;
  select * into v_pedido from public.correcao_pedida p where p.id = p_pedido;
  if not found or p_aprova is null then
    raise exception 'correcao: pedido não encontrado.' using errcode = 'P0002';
  end if;
  if v_pedido.pedido_por = v_ator then
    raise exception 'correcao: quem pediu não decide.' using errcode = 'PS018';
  end if;

  -- A mesma ordem de travas de `pedir_correcao`: contribuição, depois pedido.
  perform 1 from public.contribuicao c where c.id = v_pedido.contribuicao_id for no key update;
  update public.correcao_pedida p
     set aprovada = p_aprova, decidido_por = v_ator, decidido_em = now(),
         motivo_recusa = case when p_aprova then null else btrim(p_motivo) end
   where p.id = p_pedido and p.aprovada is null;
  if not found then
    raise exception 'correcao: o pedido já foi decidido.' using errcode = 'PS019';
  end if;
  if not p_aprova then
    return;
  end if;

  update public.contribuicao set motivo_estorno = v_pedido.motivo
   where id = v_pedido.contribuicao_id;
  if v_pedido.valor is not null then
    insert into public.contribuicao (lote_id, dizimista_id, competencia, valor, forma,
                                     data_pagamento, envio_id, substitui_id)
    select c.lote_id, v_pedido.dizimista_id, v_pedido.competencia, v_pedido.valor, v_pedido.forma,
           c.data_pagamento, v_pedido.envio_id, c.id
      from public.contribuicao c where c.id = v_pedido.contribuicao_id;
  end if;
end;
$$;

revoke execute on function
  public.pedir_correcao(uuid, text, uuid, uuid, date, numeric, public.forma_contribuicao),
  public.decidir_correcao(uuid, boolean, text) from public, anon, service_role;
grant execute on function
  public.pedir_correcao(uuid, text, uuid, uuid, date, numeric, public.forma_contribuicao),
  public.decidir_correcao(uuid, boolean, text) to authenticated;


-- O corpo é o do 0017, mais os pedidos de correção.
create or replace function public.historico_do_registro(p_entidade text, p_id uuid)
returns table (ocorrido_em timestamptz, quem text, acao text, entidade text, campos text[],
               detalhe text)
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
    v_ids := array[p_id] || array(select c.id from public.contribuicao c where c.lote_id = p_id)
             || array(select a.id from public.lote_aprovacao a where a.lote_id = p_id)
             || array(select i.id from public.lote_indicacao i where i.lote_id = p_id)
             || array(select p.id from public.correcao_pedida p where p.lote_id = p_id);

  else
    raise exception 'historico: registro sem histórico na tela.' using errcode = '22023';
  end if;

  return query
    select a.ocorrido_em,
           coalesce(nullif(btrim(u.raw_user_meta_data ->> 'nome'), ''), a.ator_origem, 'Sem nome'),
           -- Assinar e desfazer mudam as mesmas colunas. Como valor nenhum sai
           -- daqui, quem distingue os dois é a ação.
           case
             when a.entidade = 'correcao_pedida' then
               case when a.acao = 'insert' then 'pediu'
                 else (select case when p.aprovada then 'aprovou' else 'recusou' end
                         from public.correcao_pedida p where p.id = a.entidade_id)
               end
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
                 order by 1),
           case a.entidade
             -- De quem era a aprovação: quem a derrubou é o ator da linha.
             when 'lote_aprovacao' then (
               select e.nome from public.lote_aprovacao x
                 join public.nomes_da_equipe() e on e.id = x.pessoa
                where x.id = a.entidade_id)
             -- O motivo sai aqui, e só ele: a SPEC pede que o histórico o conte.
             when 'lote_indicacao' then (
               select e.nome || coalesce(' para conferir no lugar de ' || f.nome, ' para fechar')
                      || ': ' || i.motivo
                 from public.lote_indicacao i
                 join public.nomes_da_equipe() e on e.id = i.indicado
                 left join public.nomes_da_equipe() f on f.id = i.no_lugar_de
                where i.id = a.entidade_id)
             when 'correcao_pedida' then (
               select case when p.valor is null then 'o estorno' else 'a correção' end
                      || case when a.acao = 'insert' then ' de uma contribuição: ' || p.motivo
                           else case when p.valor is null then ' pedido por ' else ' pedida por ' end
                                || e.nome || ': ' || coalesce(p.motivo_recusa, p.motivo)
                         end
                 from public.correcao_pedida p
                 join public.nomes_da_equipe() e on e.id = p.pedido_por
                where p.id = a.entidade_id)
           end
      from public.audit_log a
      left join auth.users u on u.id = a.ator_id
     where a.entidade in ('dizimista', 'pessoa', 'contribuicao', 'lote_lancamento',
                          'cartao_aniversario', 'lote_aprovacao', 'lote_indicacao', 'correcao_pedida')
       and a.entidade_id = any (v_ids)
       and a.acao in ('insert', 'update')
     order by a.ocorrido_em desc, a.id desc;
end;
$$;

notify pgrst, 'reload schema';
