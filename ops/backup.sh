#!/usr/bin/env bash
# Backup completo: role próprio, schema, dados e storage. Roda pelo serviço `ops`.
#
# POR QUE NÃO USA `supabase db dump`, apesar de o plano §6 mandar:
# o comando é um WRAPPER que sobe um container `postgres` para fazer o dump.
# Dentro do serviço `ops` não há socket do Docker, e ele falha com
# "failed to run docker. Docker Desktop is a prerequisite" — mensagem que não
# tem nada a ver com a causa. Montar o socket do host aqui dentro resolveria e
# seria pior: um container de backup com acesso ao daemon é escalada de
# privilégio de graça.
#
# Então: `pg_dump` direto, com as exclusões explícitas. É mais verboso e é a
# única forma que roda no CI, onde também não há Docker aninhado.
#
# O que este script NÃO faz, de propósito: apagar backup antigo. A retenção é
# regra de lifecycle do bucket, com object lock de 30 dias. Script que apaga
# backup é script que um dia apaga o backup errado.
set -euo pipefail

: "${PGURI:?PGURI é obrigatória}"
: "${GPG_PASSPHRASE:?backup com dado pessoal e financeiro não sai em claro}"

# `pg_dump` precisa de SESSÃO. A 6543 é o pooler transacional e falha.
if [[ "$PGURI" == *":6543"* ]]; then
  echo "ERRO: PGURI aponta para a 6543 (pooler transacional). Use o session pooler na 5432." >&2
  exit 1
fi

CARIMBO="$(date -u +%Y%m%dT%H%M%SZ)"
DESTINO="/backups/${CARIMBO}"
mkdir -p "$DESTINO"

echo "==> role do caminho B"
# Só o `app_admin`. Todos os outros roles (`anon`, `authenticated`,
# `service_role`, `supabase_*`) são criados pelo próprio `supabase start` num
# projeto novo — restaurá-los por cima quebra o GoTrue, com erro que não diz
# por quê. Os GRANTs de tabela viajam no schema.sql, não aqui.
#
# Sem a senha, de propósito: ela vive no cofre e entra por psql no destino.
# Hash de senha em artefato de backup é superfície que não precisa existir.
cat > "${DESTINO}/roles.sql" <<'SQL'
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'app_admin') then
    create role app_admin login;
  end if;
end $$;
alter role app_admin noinherit login;
alter role app_admin set statement_timeout = '30s';
alter role app_admin set idle_in_transaction_session_timeout = '60s';
-- Senha: `alter role app_admin password '<do cofre>'` — nunca aqui.
SQL

echo "==> schema (public)"
# O destino de uma restauração é um `supabase start` NOVO, que já tem o schema
# `public` e o schema `extensions`. Duas consequências, ambas descobertas na
# primeira restauração de verdade — e nenhuma delas aparece testando o script
# contra um banco que já tinha os dados:
#
#  1. `pg_dump --schema=public` emite `CREATE SCHEMA public`, e o restore morre
#     em "schema public already exists". Filtrado abaixo.
#  2. As extensões do 0000 vivem FORA de `public` e não entram num dump de
#     `--schema=public`. Vão no cabeçalho, idempotentes.
#  3. O dump traz `ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin`, e o
#     `postgres` NÃO pode alterar os defaults de outro role: o restore morre em
#     "permission denied to change default privileges". São defaults de
#     PLATAFORMA — o `supabase start` do destino já os tem — então saem. Os
#     `FOR ROLE postgres`, que são os nossos e os que o 0001 inverte, ficam.
#  4. O DUMP NÃO RESTAURA A SEGURANÇA. Este é o achado que só a restauração de
#     verdade revela, e é grave: `pg_dump` emite GRANTs relativos ao default do
#     POSTGRESQL (dono e mais ninguém), mas o destino parte do default do
#     SUPABASE, que concede `Dxtm` — TRUNCATE inclusive — a `anon`,
#     `authenticated` e `service_role` em toda tabela nova.
#
#     Resultado medido na primeira restauração bem-sucedida: `audit_log` no
#     banco restaurado com `anon: TRUNCATE`. RLS não filtra TRUNCATE. A tabela
#     que o sistema inteiro promete ser append only ficou truncável por
#     visitante anônimo — num banco que parecia restaurado com sucesso.
#
#     A migration 0001 é quem fecha isso, e o restore NÃO roda migration. Então
#     o cabeçalho abaixo reproduz a inversão ANTES de as tabelas existirem, e o
#     rodapé varre o que tiver escapado.
{
  echo '-- Recriado pelo backup: as extensões vivem fora de public (migration 0000).'
  echo 'create schema if not exists extensions;'
  echo 'create extension if not exists pgcrypto with schema extensions;'
  echo 'create extension if not exists pg_trgm with schema extensions;'
  echo
  echo '-- Inversão dos default privileges do Supabase (migration 0001). ANTES das'
  echo '-- tabelas: é o que impede que elas nasçam concedidas a anon.'
  echo 'alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated, service_role;'
  echo 'alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated, service_role;'
  echo 'alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated, service_role;'
  echo
  pg_dump "$PGURI" --schema-only --schema=public --no-owner \
    | sed -e '/^CREATE SCHEMA public;$/d' \
          -e '/^COMMENT ON SCHEMA public IS/d' \
          -e '/^ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin/d'
  echo
  echo '-- Varredura final: o default do destino pode ter concedido antes de a'
  echo '-- inversão acima valer, e GRANT explícito do dump não desfaz o herdado.'
  echo 'revoke all on all tables in schema public from anon, authenticated, service_role;'
  echo 'revoke all on all sequences in schema public from anon, authenticated, service_role;'
  echo '-- E devolve o mínimo que o caminho A precisa, que o dump já declarou acima.'
  echo 'grant select on public.paroquia to authenticated;'
  echo 'grant insert, update on public.paroquia to authenticated;'
  echo 'grant select, insert, update on public.usuario_papel to authenticated;'
  echo 'grant select on public.audit_log to authenticated;'
  echo
  echo '-- O único gatilho nosso fora de `public`, que o dump acima não traz (0014).'
  echo 'create trigger conta_audit after update of encrypted_password, email on auth.users for each row when (new.encrypted_password is distinct from old.encrypted_password or new.email is distinct from old.email) execute function public.fn_audit_conta();'
} > "${DESTINO}/schema.sql"

echo "==> dados da plataforma (contas e storage)"
# SEM `--disable-triggers` aqui, e é obrigatório que seja sem.
#
# O flag emite `ALTER TABLE ... DISABLE TRIGGER ALL`, que exige ser DONO da
# tabela — e `auth.users` pertence a `supabase_auth_admin`, não a `postgres`. Com
# o flag, a restauração morre em "must be owner of table users". Descoberto na
# restauração de verdade; contra um banco que já tinha os dados, nunca aparece.
#
# E não faz falta: `--disable-triggers` existe para calar o `fn_audit`, que só
# existe em tabelas de `public`.
#
# Vai em arquivo SEPARADO porque tem de ser restaurado PRIMEIRO: `usuario_papel`
# tem FK para `auth.users`.
pg_dump "$PGURI" --data-only --no-owner \
  --table=auth.users --table=auth.identities \
  --table=storage.buckets --table=storage.objects \
  -f "${DESTINO}/dados-plataforma.sql"

echo "==> dados da aplicação"
# SEM `--disable-triggers`, apesar de o plano §6 chamá-lo de essencial.
#
# O problema que ele resolve é real: restaurar `usuario_papel` dispara
# `fn_audit`, que recusa por falta de ator e mata a restauração no meio. Mas a
# solução dele não funciona aqui. O flag emite
# `ALTER TABLE ... DISABLE TRIGGER ALL`, que atinge também os triggers de
# constraint de FK — e desligar trigger de sistema exige SUPERUSER. O
# `postgres` do Supabase não é superuser, e a restauração morre em
# `permission denied: "RI_ConstraintTrigger_..." is a system trigger`.
#
# Quem resolve é `restaurar.sh`, desligando NOMINALMENTE só os triggers que
# chamam `fn_audit` — o dono da tabela pode fazer isso, e as FKs continuam
# valendo durante a carga, o que é melhor do que desligá-las.
pg_dump "$PGURI" --data-only --no-owner --schema=public \
  -f "${DESTINO}/dados-aplicacao.sql"

echo "==> manifesto"
psql "$PGURI" -At -o "${DESTINO}/manifesto.json" <<'SQL'
select json_build_object(
  'gerado_em',      now(),
  'audit_max_id',   (select coalesce(max(id), 0) from public.audit_log),
  'audit_count',    (select count(*) from public.audit_log),
  'usuarios',       (select count(*) from auth.users),
  'papeis_ativos',  (select count(*) from public.usuario_papel where status = 'aprovado')
);
SQL
cat "${DESTINO}/manifesto.json"

echo "==> storage"
if [[ -n "${RCLONE_REMOTE:-}" ]]; then
  rclone copy "${RCLONE_REMOTE}:documentos" "${DESTINO}/storage" --progress
else
  echo "    RCLONE_REMOTE vazio; storage NÃO copiado."
  echo "    O storage tem backup independente do banco: documento perdido com"
  echo "    registro preservado gera inconsistência silenciosa."
fi

echo "==> empacotando"
ARTEFATO="/backups/psj-${CARIMBO}.tar.gz"
tar -czf "$ARTEFATO" -C /backups "$CARIMBO"
rm -rf "$DESTINO"

echo "==> criptografando"
# A passphrase fica NO COFRE COM O PÁROCO, não só na sua máquina. Backup que só
# uma pessoa consegue abrir não resolve o risco de continuidade (fator ônibus =
# 1) — agrava.
gpg --batch --yes --symmetric --cipher-algo AES256 \
    --passphrase "$GPG_PASSPHRASE" -o "${ARTEFATO}.gpg" "$ARTEFATO"
rm -f "$ARTEFATO"
ARTEFATO="${ARTEFATO}.gpg"

sha256sum "$ARTEFATO" | sed "s|/backups/||" > "${ARTEFATO}.sha256"
echo "==> pronto: ${ARTEFATO}"
cat "${ARTEFATO}.sha256"
