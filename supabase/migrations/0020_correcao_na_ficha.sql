-- =====================================================================
-- 0020 — Os pedidos de correção na ficha do dizimista (DIZ-004-R09)
-- =====================================================================
-- Quem aprova é o ator da mudança na auditoria. Sem o pedido ao lado, a ficha
-- atribuía a correção só a essa pessoa, sem quem pediu e sem o motivo.

-- O corpo é o do 0018, mais os pedidos na ficha.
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
      v_ids := v_ids || array(select c.id from public.contribuicao c where c.dizimista_id = p_id)
             || array(select p.id from public.correcao_pedida p
                       join public.contribuicao c on c.id = p.contribuicao_id
                       where p_id in (c.dizimista_id, p.dizimista_id));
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
