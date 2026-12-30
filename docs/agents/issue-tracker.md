# Onde ficam as issues: GitHub

As issues deste projeto ficam no GitHub, em `masterlabsia/paroquia-sao-jose-sistema`. Use a CLI `gh`, que descobre o repositório sozinha dentro do clone.

A SPEC não fica na issue: ela mora em `docs/specs/<frente>/<ID>-<feature>/spec.md`, e a issue pai só aponta para ela.

## SPEC e tickets

- **SPEC**: escreva com `/pxto-esteira:spec-pxto`. **Não use `/to-spec`**, que publicaria a SPEC inteira no GitHub e criaria uma segunda fonte da verdade.
- **Issue pai**: criada pela `spec-pxto` depois da aprovação do PO, no modelo `.github/ISSUE_TEMPLATE/spec.md`.
- **Tickets**: `/to-tickets` os cria como sub-issues da issue pai, no modelo `.github/ISSUE_TEMPLATE/ticket.md`, com o ID da feature no título.
- Quando uma skill pedir a spec, siga o link da issue pai e leia o `spec.md`. O corpo da issue não basta.
- Mudança de escopo começa pela SPEC, nunca pelo ticket.

## Operações

- **Criar**: `gh issue create --title "..." --body "..."`. Use heredoc para corpo de várias linhas.
- **Ler**: `gh issue view <número> --json number,title,body,labels,comments`.
- **Listar**: `gh issue list --state open --json number,title,body,labels,comments --jq '[.[] | {number, title, body, labels: [.labels[].name], comments: [.comments[].body]}]'`, com `--label` e `--state` conforme o caso.
- **Comentar**: `gh issue comment <número> --body "..."`.
- **Labels**: `gh issue edit <número> --add-label "..."` ou `--remove-label "..."`.
- **Fechar**: `gh issue close <número> --comment "..."`.
- **Id de banco**, pedido pelas duas operações abaixo: `gh api repos/{owner}/{repo}/issues/<número> --jq .id`. Não é o `#número` nem o `node_id`.
- **Ligar um ticket à issue pai**: `gh api --method POST repos/{owner}/{repo}/issues/<pai>/sub_issues -F sub_issue_id=<id-de-banco-do-ticket>`. A partir do `gh` 2.94 há o atalho `gh issue create --parent <pai>`.
- **Registrar bloqueio**: `gh api --method POST repos/{owner}/{repo}/issues/<bloqueado>/dependencies/blocked_by -F issue_id=<id-de-banco-de-quem-bloqueia>`. O campo `issue_dependencies_summary.blocked_by` da issue conta só os bloqueios abertos.

Se sub-issues ou dependências não estiverem disponíveis, escreva `Parte de #<pai>` e `Bloqueado por: #<n>` no topo do corpo do ticket.

Dado de dizimista real nunca entra em issue, comentário ou PR.

## Pull requests como pedido

**PRs as a request surface: no.** _(A `/triage` lê esta linha. Mude para `yes` só se PR externo passar a valer como pedido de feature.)_

Issues e PRs dividem a mesma numeração. Para um `#42` solto, tente `gh pr view 42` e depois `gh issue view 42`.

## Quando uma skill disser

- **"publish to the issue tracker"**: crie uma issue no GitHub. Se o que ela quer publicar for uma SPEC, use a `spec-pxto`.
- **"fetch the relevant ticket"**: leia a issue com os comentários e, se houver issue pai, a SPEC que ela aponta.

## Mapa do `/wayfinder`

O mapa é uma issue; os tickets são sub-issues dela.

- **Mapa**: issue com a label `wayfinder:map` e o corpo Notes / Decisions-so-far / Fog.
- **Ticket**: sub-issue do mapa, com a label `wayfinder:<tipo>` (`research`, `prototype`, `grilling` ou `task`).
- **Labels**: as `wayfinder:*` ainda não existem no repositório. Crie com `gh label create` no primeiro uso.
- **Bloqueio**: como em "Registrar bloqueio". O ticket está livre quando tudo o que o bloqueia estiver fechado.
- **Fronteira**: sub-issues abertas do mapa, sem bloqueio aberto e sem responsável. A primeira na ordem do mapa ganha.
- **Assumir**: `gh issue edit <n> --add-assignee @me`, antes de qualquer outra escrita.
- **Resolver**: comente a resposta, feche a issue e acrescente o resumo com link em Decisions-so-far, no mapa.
