-- =====================================================================
-- 0019 — A marca "Sem segunda conferência", depois da passagem (DIZ-004-R08)
-- =====================================================================
-- Só João registrou, Ana aprovou no lugar dele, e o fechamento passou a João. O
-- lote fechava como se ninguém tivesse conferido.

-- O corpo é o do 0017. Muda só a marca.
create or replace function public.fn_lote_regras()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ator   uuid := auth.uid();
  v_contou boolean;
  v_pediu  boolean;
  v_fecha  boolean;
begin
  if new.data > public.hoje() then
    raise exception 'lote: a data não pode ser futura.' using errcode = '23514';
  end if;

  if tg_op = 'INSERT' then
    if v_ator is not null then new.aberto_por := v_ator; end if;
    new.aberto_em := now();
    new.status := 'aberto';
    return new;
  end if;

  if old.status <> 'aberto'::public.status_lote then
    raise exception 'lote: já foi fechado e não muda mais.' using errcode = 'PS003';
  end if;
  if new.origem is distinct from old.origem
     or new.aberto_por is distinct from old.aberto_por
     or new.aberto_em is distinct from old.aberto_em then
    raise exception 'lote: origem e autoria não mudam.' using errcode = '42501';
  end if;

  new.justificativa := nullif(btrim(new.justificativa), '');
  v_contou := (new.contado_dinheiro, new.contado_debito, new.contado_credito, new.justificativa)
              is distinct from
              (old.contado_dinheiro, old.contado_debito, old.contado_credito, old.justificativa);
  v_pediu := new.conferencia_pedida_em is distinct from old.conferencia_pedida_em;
  v_fecha := new.status <> 'aberto'::public.status_lote;

  if (v_contou or v_pediu or v_fecha) and v_ator <> public.quem_fecha_o_lote(old.id) then
    raise exception 'lote: só quem fecha conta e pede a conferência.'
      using errcode = 'PS009';
  end if;

  if v_fecha then
    -- A linha do lote já está travada pelo próprio update, e registrar, estornar
    -- e aprovar pedem a mesma trava. Nada muda depois destas duas conferências.
    if exists (select 1 from public.quem_aprova_o_lote(old.id) q
                where q.aprovado_em is null or v_contou or v_pediu) then
      raise exception 'lote: falta a aprovação de quem trabalhou nele.' using errcode = 'PS010';
    end if;
    new.status := case when public.lote_diverge(new) then 'divergente' else 'fechado' end;
    new.fechado_por := coalesce(v_ator, new.fechado_por);
    new.fechado_em := now();
    -- Quem aprovou pode ter saído da conta depois, porque o fechamento passou a
    -- outra pessoa. Se o contado não mudou, a conferência dela aconteceu.
    new.sem_conferencia :=
      not exists (select 1 from public.quem_aprova_o_lote(old.id))
      and (v_contou or not exists (
        select 1 from public.lote_aprovacao a
         where a.lote_id = old.id and a.caiu_em is null and a.pessoa <> new.fechado_por));
    return new;
  end if;

  if v_contou or v_pediu then
    if new.conferencia_pedida_em is null then
      raise exception 'lote: o contado entra com o pedido de conferência, que não se desfaz.'
        using errcode = '23514';
    end if;
    if not exists (select 1 from public.quem_aprova_o_lote(old.id)) then
      raise exception 'lote: não há a quem pedir a conferência.' using errcode = 'PS011';
    end if;
    perform public.lote_diverge(new);
    if old.conferencia_pedida_em is null or v_contou then
      new.conferencia_pedida_em := now();
      new.conferencia_pedida_por := coalesce(v_ator, new.conferencia_pedida_por);
      new.versao := old.versao + 1;
    else
      -- Pediu de novo, sem mudar nada: vale o pedido que já existe.
      new.conferencia_pedida_em := old.conferencia_pedida_em;
    end if;
  end if;

  if new.versao <> old.versao then
    update public.lote_aprovacao a set caiu_em = now()
     where a.lote_id = old.id and a.caiu_em is null;
  end if;
  return new;
end;
$$;
