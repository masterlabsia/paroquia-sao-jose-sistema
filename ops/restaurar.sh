#!/usr/bin/env bash
# Contrapartida do backup. Usada no teste trimestral e no critério de saída da
# Fase 0 — que é a RESTAURAÇÃO executada, não o script existir.
#
# "Ambiente limpo" significa `supabase start` novo, em diretório novo, em
# máquina que nunca viu esses dados. NÃO vale restaurar por cima do seu local.
set -euo pipefail

: "${PGURI:?PGURI do banco de DESTINO é obrigatória}"
: "${ARQUIVO:?ARQUIVO a restaurar é obrigatório}"

if [[ "$PGURI" == *":6543"* ]]; then
  echo "ERRO: use o session pooler na 5432." >&2
  exit 1
fi

TRABALHO=/restauracao
mkdir -p "$TRABALHO"

echo "==> conferindo sha256"
if [[ -f "${ARQUIVO}.sha256" ]]; then
  (cd "$(dirname "$ARQUIVO")" && sha256sum -c "$(basename "${ARQUIVO}.sha256")")
else
  echo "ERRO: falta o .sha256. Restaurar artefato não conferido não prova nada." >&2
  exit 1
fi

echo "==> descriptografando"
# A passphrase tem de vir do COFRE. Usar a que está no seu ~/.config faz o teste
# não provar nada — é o ponto inteiro do exercício.
: "${GPG_PASSPHRASE:?recupere a passphrase do cofre, não use a da sua máquina}"
gpg --batch --yes --passphrase "$GPG_PASSPHRASE" -o "${TRABALHO}/pacote.tar.gz" -d "$ARQUIVO"
tar -xzf "${TRABALHO}/pacote.tar.gz" -C "$TRABALHO"
DUMP="$(find "$TRABALHO" -maxdepth 1 -type d -name '20*' | head -1)"
if [[ -z "$DUMP" ]]; then
  echo "ERRO: o pacote não contém o diretório de dump esperado." >&2
  exit 1
fi
echo "    dump: $(basename "$DUMP")"

echo "==> roles"
# `roles.sql` traz SÓ o `app_admin`, e sem senha — ver o comentário em
# backup.sh. Todos os outros roles já existem num `supabase start` novo, e
# restaurá-los por cima quebra o GoTrue com erro que não diz por quê.
psql "$PGURI" -v ON_ERROR_STOP=1 -f "${DUMP}/roles.sql"

echo "==> schema"
psql "$PGURI" -v ON_ERROR_STOP=1 -f "${DUMP}/schema.sql"

echo "==> dados da plataforma (contas e storage)"
# Antes da aplicação: `usuario_papel` tem FK para `auth.users`.
psql "$PGURI" -v ON_ERROR_STOP=1 -f "${DUMP}/dados-plataforma.sql"

echo "==> silenciando os triggers de auditoria"
# Sem isto, a carga de `usuario_papel` dispara `fn_audit`, que recusa por falta
# de ator e mata a restauração. Nominal, e não `DISABLE TRIGGER ALL`: o dono da
# tabela pode desligar os SEUS triggers, mas desligar os de constraint de FK
# exige superuser, que o `postgres` do Supabase não é.
#
# Efeito colateral desejável: as FKs continuam sendo checadas durante a carga.
psql "$PGURI" -v ON_ERROR_STOP=1 <<'SQL'
do $$
declare t record;
begin
  for t in select c.relname, tg.tgname
             from pg_trigger tg join pg_class c on c.oid = tg.tgrelid
            where c.relnamespace = 'public'::regnamespace
              and not tg.tgisinternal
              and tg.tgfoid = 'public.fn_audit()'::regprocedure
  loop
    execute format('alter table public.%I disable trigger %I', t.relname, t.tgname);
  end loop;
end $$;
SQL

echo "==> dados da aplicação"
psql "$PGURI" -v ON_ERROR_STOP=1 -f "${DUMP}/dados-aplicacao.sql"

echo "==> religando os triggers de auditoria"
# Falhar aqui é pior do que falhar antes: deixaria o banco restaurado SEM
# auditoria, funcionando e silenciosamente sem a camada 3. Por isso é
# ON_ERROR_STOP e não best-effort.
psql "$PGURI" -v ON_ERROR_STOP=1 <<'SQL'
do $$
declare t record;
begin
  for t in select c.relname, tg.tgname
             from pg_trigger tg join pg_class c on c.oid = tg.tgrelid
            where c.relnamespace = 'public'::regnamespace
              and not tg.tgisinternal
              and tg.tgfoid = 'public.fn_audit()'::regprocedure
  loop
    execute format('alter table public.%I enable trigger %I', t.relname, t.tgname);
  end loop;
end $$;
SQL

echo "==> storage"
if [[ -d "${DUMP}/storage" && -n "${RCLONE_REMOTE:-}" ]]; then
  rclone copy "${DUMP}/storage" "${RCLONE_REMOTE}:documentos" --progress
fi

echo "==> conferindo que a restauração não afrouxou a segurança"
# NÃO é paranoia: a primeira restauração bem-sucedida deste projeto entregou um
# `audit_log` com `anon: TRUNCATE`, e passou por "sucesso". Restauração que
# devolve o sistema mais fraco do que ele era é pior do que restauração que
# falha, porque ninguém vai olhar de novo.
psql "$PGURI" -v ON_ERROR_STOP=1 <<'SQL'
do $$
declare v_furos text;
begin
  select string_agg(format('%s -> %s: %s', c.relname, coalesce(r.rolname,'PUBLIC'), a.privilege_type), '; ')
    into v_furos
    from pg_class c
    cross join lateral aclexplode(c.relacl) a
    left join pg_roles r on r.oid = a.grantee
   where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
     and (r.rolname = 'anon' or a.grantee = 0);

  if v_furos is not null then
    raise exception 'Restauração deixou privilégio para anon/PUBLIC: %', v_furos;
  end if;

  if exists (
    select 1 from pg_class c
    cross join lateral aclexplode(c.relacl) a
    left join pg_roles r on r.oid = a.grantee
    where c.relnamespace='public'::regnamespace and c.relname='audit_log'
      and a.privilege_type in ('UPDATE','DELETE','TRUNCATE')
  ) then
    raise exception 'Restauração deixou update/delete/truncate em audit_log.';
  end if;

  raise notice 'OK: anon sem privilégio em public, audit_log sem update/delete/truncate.';
end $$;
SQL

echo "==> conferindo o manifesto"
cat "${DUMP}/manifesto.json"
psql "$PGURI" -At <<'SQL'
select json_build_object(
  'audit_max_id',  (select coalesce(max(id), 0) from public.audit_log),
  'audit_count',   (select count(*) from public.audit_log),
  'usuarios',      (select count(*) from auth.users),
  'papeis_ativos', (select count(*) from public.usuario_papel where status = 'aprovado')
);
SQL

cat <<'FIM'

==> Restauração aplicada. O que AINDA precisa ser conferido à mão, e sem o que
    o critério de saída não fecha (plano §6.1):

      1. Os quatro números do manifesto batem (acima).
      2. `npm run verificar:fase` passa contra o restaurado.
      3. Login pelo navegador com a conta do pároco e a senha real.
      4. O pároco vê a fila de aprovação de papel.
      5. `update` em audit_log devolve erro "append only".
      6. Documento do storage abre por URL assinada.

    Registre em docs/runbook.md: data, início, fim (é o RTO MEDIDO, não
    estimado), quem executou, resultado item a item, e o que quebrou. O que
    quebrou é o dado mais valioso do exercício.

    Esperado e correto: nenhuma sessão antiga funciona. As senhas em auth.users
    são bcrypt e sobrevivem, mas o JWT secret do projeto novo é outro.
FIM
