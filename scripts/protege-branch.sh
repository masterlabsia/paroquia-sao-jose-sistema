#!/usr/bin/env sh
# Bloqueia commit direto em branch protegida.
# Chamado pelo .husky/pre-commit e pelo .husky/pre-merge-commit.
#
# Isto é conveniência, não segurança: `--no-verify` contorna.
# A proteção real seria a branch protection rule do GitHub em `main`, que o
# plano grátis não oferece em repositório privado.

BRANCHES_PROTEGIDAS="main master"
# symbolic-ref, nao rev-parse: rev-parse devolve "HEAD" em branch
# nao nascida (repo sem commit), e o guard liberaria o primeiro commit.
atual="$(git symbolic-ref --short HEAD 2>/dev/null)"

if [ -z "$atual" ]; then
  echo "  Nao foi possivel determinar a branch atual. Commit bloqueado por precaucao."
  exit 1
fi

for protegida in $BRANCHES_PROTEGIDAS; do
  if [ "$atual" = "$protegida" ]; then
    echo ""
    echo "  Commit direto em '$atual' está bloqueado."
    echo ""
    echo "  Trabalhe em development ou numa branch de feature:"
    echo "      git switch development"
    echo "      git switch -c feat/nome-da-feature"
    echo ""
    exit 1
  fi
done
