#!/usr/bin/env sh
# Recusa commit com segredo. Anti-requisito nº 1 do PRD: chave de serviço em
# repositório é acesso total sem senha, e apagar depois não a tira do histórico.
#
# Mostra só o arquivo, nunca o valor: a saída do gancho vai parar em log.
set -eu

falhou=0

arquivos_env=$(git diff --cached --name-only --diff-filter=ACMR |
  grep -E '(^|/)\.env($|\.)' | grep -vE '(^|/)\.env\.example$' || true)
if [ -n "$arquivos_env" ]; then
  echo "  Arquivo de ambiente no commit: $arquivos_env"
  falhou=1
fi

# JWT, chave secreta do Supabase, chave privada, e URL de Postgres com senha
# que não seja a do banco local.
padrao='eyJ[A-Za-z0-9_-]{20,}\.eyJ|sb_secret_[A-Za-z0-9_-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY'
url='postgres(ql)?://[^:/@ ]+:[^@$*<{ ]+@'
local='@(127\.0\.0\.1|localhost|supabase_db_[a-z-]+)[:/]'

lista=$(mktemp)
trap 'rm -f "$lista"' EXIT
git -c core.quotepath=off diff --cached --name-only --diff-filter=ACMR >"$lista"
while IFS= read -r arquivo; do
  linhas=$(git diff --cached -U0 -- ":(literal)$arquivo" | grep -aE '^\+' || true)
  if printf '%s\n' "$linhas" | grep -qaE -e "$padrao" ||
    printf '%s\n' "$linhas" | grep -aE -e "$url" | grep -qavE -e "$local"; then
    echo "  Possível segredo em: $arquivo"
    falhou=1
  fi
done <"$lista"

if [ "$falhou" -ne 0 ]; then
  echo ""
  echo "  Commit bloqueado. Tire o segredo do arquivo; se ele já foi exposto, troque a chave."
  echo ""
  exit 1
fi
