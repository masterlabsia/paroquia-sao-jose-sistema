---
name: commitar
description: Verifica e cria um commit neste repositório — confere a branch, roda lint, tipos e testes unitários, checa vazamento de segredo e escreve a mensagem em Conventional Commits. Use sempre que o usuário pedir para commitar, salvar o trabalho, ou perguntar se está pronto para commit.
---

# Commit verificado

Procedimento antes de todo commit neste repositório. Os ganchos do husky fazem parte disto automaticamente **depois** que o `package.json` existir; até lá, os passos abaixo são a única verificação. Nunca use `--no-verify`.

## 1. Branch — bloqueante

```bash
git symbolic-ref --short HEAD
```

Use `symbolic-ref`, não `rev-parse --abbrev-ref`: em repositório sem commit o segundo devolve a string `HEAD` e a checagem passa por engano.

Se for `main` ou `master`, **pare**. Não commite, não crie branch por conta própria: diga ao usuário e ofereça `git switch development` ou `git switch -c feat/<nome>`. `main` só recebe merge por PR.

## 2. O que está entrando

```bash
git status --porcelain
git diff --staged --stat
```

Se nada estiver staged, mostre o que há de modificado e pergunte o que incluir — não faça `git add -A` por conta própria. Agrupe por intenção: um commit que mistura três assuntos não serve para nada depois.

## 3. Segredo — bloqueante

Anti-requisito nº 1 do PRD. Confira o que vai ser commitado:

```bash
git diff --staged --name-only | grep -E '(^|/)\.env($|\.)' && echo "BLOQUEIO: arquivo .env staged"
git diff --staged -U0 | grep -nE 'SERVICE_ROLE|service_role_key|DATABASE_URL_ADMIN|-----BEGIN'
```

Qualquer resultado: pare e avise. Chave de serviço vazada em repositório é acesso total sem senha, e reescrever histórico depois é pior que não commitar agora.

## 4. Verificações

Rode o que existir. Se não houver `package.json`, pule esta seção e **diga que pulou** — não invente que passou.

```bash
npx lint-staged        # ou: npm run lint
npm run typecheck
npm run test:unit
```

`test:unit` é a suíte pura, sem Docker. Não rode `test:integracao` aqui: ela exige `supabase start` e transforma um commit em minutos de espera.

Se algo falhar, **corrija antes de commitar**. Não commite com verificação vermelha para "arrumar no próximo".

## 5. Mensagem

Conventional Commits, em português, imperativo, minúscula depois do tipo:

```
feat(dizimo): adiciona cálculo de adimplência por competência
fix(auth): corrige detecção de branch em repositório sem commit
chore(infra): configura husky e proteção de branch
docs(plano): registra ADR 007 sobre repositório único
```

Tipos: `feat` `fix` `refactor` `test` `docs` `chore` `perf` `build` `ci`.
Escopo: o módulo (`pessoas`, `sacramentos`, `dizimo`, `financeiro`, `acao-social`, `eventos`, `processos`, `admin`) ou a área (`infra`, `auth`, `db`, `plano`).

O `commit-msg` valida isso pelo commitlint quando estiver instalado. O histórico legível é mitigação do risco R2 do PRD — o projeto tem fator ônibus 1 e o sucessor lê o `git log`.

Corpo só quando o **porquê** não for óbvio pelo diff. Descreva a razão, não o que mudou.

Migration, policy de RLS ou alteração em `lib/db/admin` no diff: diga isso no corpo. São os pontos que exigem revisão dedicada.

## 6. Commitar

```bash
git commit -m "tipo(escopo): descrição"
```

Depois, confirme e relate:

```bash
git log --oneline -1
git status -sb
```

Não faça `push` a menos que o usuário peça. Se pedir, confirme antes que o destino não é `main`.
