# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Todo o projeto — código, comentários, commits, documentos — é em **português do Brasil**.

## Estado atual: Dias 1 a 3 da Fase 0 feitos

O app Next existe e roda. `npm run verificar:fase` passa: 162 testes unitários e 166 de integração.

Feito: scaffold (Next 16.3.2, React 19, Tailwind **4**), as migrations, `seed.sql` com doze contas de desenvolvimento, clients dos dois caminhos, guards, proxy de sessão, os oito manifestos, casca e login com os tokens do design system, ESLint com as seis regras de dependência, as duas suítes de teste, e o `docker-compose.yml` com os três profiles.

Também feito, fora do plano da fase: `/admin/usuarios`, onde a administração pede papel, o pároco aprova ou retira, e cada papel mostra as telas que libera. O acesso continua sendo por **papel**, nunca por módulo avulso. O `0005` carimba autoria e impede retirar o último pároco ou o último admin. Desde o `0013`, a administração também aprova, documentando que o pároco autorizou (`docs/adr/008`); retirar, papel de pároco e a própria conta continuam só com ele.

**Dízimo, em construção.** A especificação é `docs/sdd/001-dizimo.md`, e ela supera o PRD nesse módulo (sem envelope nem caderno, sem CPF, código do dizimista como matrícula). Etapa 1 pronta: `0006` a `0008`, `src/modules/{pessoas,dizimo}/dominio` e `tests/rls/dizimo.test.ts`. Etapa 2 pronta: `/dizimo/dizimistas` (lista, busca, inscrição, ficha com histórico) e `npm run importar:dizimistas`, que só grava no banco local. Etapa 3 pronta: `/dizimo/lotes` (a mesa, em dois computadores), `0009` e `/admin/paroquia` (chaves PIX e a chave da Secretaria). Etapa 4 pronta: `/dizimo/recibos/[id]`, impresso por um quadro invisível (`use-recibo.tsx`) sem sair da mesa; reimprimir é sempre 2ª via registrada. Conferência do lote pronta (`docs/specs/dizimo/DIZ-004-conferencia-do-lote/`, `0015` a `0020`): só quem abriu fecha, depois da aprovação de cada pessoa que trabalhou no lote; o Pároco ou a Administração passa o fechamento; em lote fechado, correção é pedido que outra pessoa aprova. Quem fecha e quem confere saem de `quem_fecha_o_lote` e `conferentes_do_lote`: não refaça a conta na tela. Prestação de contas pronta (`docs/specs/dizimo/DIZ-002-prestacao-de-contas/`, `0021` e `0022`): `/dizimo/prestacao-de-contas`, por mês ou fim de semana (segunda a domingo), sempre pela data do lote e nunca pela competência. O Conselho vê em `/dizimo` só o resumo do ano, pelo caminho B, que por isso exige `DATABASE_URL_ADMIN` em produção. DIZ-003 pronta (`docs/specs/dizimo/DIZ-003-acompanhamento-e-cadastro/`, `0025` e `0026`): `/dizimo/completar`, a sugestão na mesa e `/dizimo/acompanhamento`, que só conta a partir do mês de início em `/admin/paroquia`. O que falta num cadastro sai de `dominio/completar.ts`, e quem acompanhar, de `dominio/acompanhamento.ts`: não refaça a regra no banco. O acompanhamento não pode ser usado com dado real antes de P6 e P7 do PRD. Tela que se atualiza sozinha manda `CABECALHO_AUTOMATICO`: sem ele, a sessão nunca expira por inatividade. Autoria, totais e conteúdo de recibo são sempre montados pelo banco; a tela não os envia. A base real em `docs/base-dados/` nunca entra em teste nem em seed.

Falta: **Dia 4** (produção — `supabase link`, `db push`, senha do `app_admin` por psql, Vercel) e **Dia 5** (backup rodando de verdade e a restauração registrada em `docs/runbook.md`, que é o critério de saída da fase). Os scripts de ops existem em `ops/` mas nunca foram executados contra dado real.

### Divergências do plano que já estão no código

O plano continua valendo onde não é contrariado aqui. Estes cinco pontos ele erra, e o código está certo:

| Tema                    | Plano diz                      | O que vale                                                                                                            |
| ----------------------- | ------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| Migration de storage    | `0003b_storage.sql`            | `0004_storage.sql`. A CLI exige `<dígitos>_nome.sql` e **pula** o `0003b` — com o `db reset` terminando em "Finished" |
| Tokens do design system | mapear no `tailwind.config.ts` | Tailwind 4 não tem esse arquivo. Tokens em `@theme`, dentro de `src/app/globals.css`                                  |
| Middleware              | `middleware.ts`                | Next 16 renomeou para `proxy.ts`, com `export function proxy`. Roda em **Node**, não em Edge                          |
| Coleta dos manifestos   | `lib/auth/navegacao.ts` coleta | Isso violaria a regra 6 (lib nunca importa de modules). Quem coleta é `src/modules/registro.ts`                       |
| Fechar RPC para `anon`  | inverter o default privilege   | **Não funciona** para funções. Só `revoke execute ... from public, anon` por função. Ver o comentário no `0001`       |

## Precedência dos documentos — leia antes de tudo

`docs/plano-fase-0.md` é a fonte da verdade e **supera** o PRD e o system design nos pontos abaixo. Seguir os documentos originais nesses trechos produz erro:

| Tema                       | O que o documento antigo diz       | O que vale                                                                                                                                      |
| -------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Role do caminho A          | criar `app_user sem BYPASSRLS`     | O caminho A **não tem role próprio**: é o `authenticated` nativo, via PostgREST. O `0001` serve para inverter os default privileges do Supabase |
| Imutabilidade do audit_log | `revoke ... from public` basta     | Não basta. Exige revoke nominal (`anon`, `authenticated`, `service_role`) **mais** trigger de bloqueio                                          |
| Aprovação de papel         | `usuario_papel.concedido_por`      | Faltava máquina de estado; o plano define `status`/`solicitado_por`/`aprovado_por`/`revogado_por`                                               |
| Estrutura de código        | system design §6, camadas técnicas | Substituída pela §3 do plano: monólito modular por domínio                                                                                      |
| Backend separado           | —                                  | ADR 007 (plano §3.8): um repositório, um deployable                                                                                             |

Os demais documentos: `PRD-Paroquia-Sao-Jose.md` (requisitos, matriz RBAC, regras de negócio), `system-design-paroquia-sao-jose.md` (ADRs 001–006), `paroquia-sao-jose.dbml` (schema), e `Design system em escopo/` (19 telas, vocabulário e regras de domínio).

**Aparência e componentes seguem a skill `design-paroquia`** (`.claude/skills/design-paroquia/`), o design system v3. Leia-a antes de criar ou alterar qualquer interface. Ela supera o `Design system em escopo/` em cor, escala, raio, sombra e tema — e o código já segue a v3.

## A decisão arquitetural central: dois caminhos de acesso

Entender isto antes de escrever qualquer acesso a dados.

**Caminho A (padrão).** `supabase-js` com o JWT da sessão. O PostgREST aplica RLS de verdade. Cobre a maior parte do sistema. Se uma funcionalidade nova não tem motivo explícito para usar B, usa A.

**Caminho B (exceção).** Drizzle + `postgres-js` com o role `app_admin`, para relatórios agregados, conciliação e jobs. Cinco regras não negociáveis: vive só em `lib/db/admin`; toda função com prefixo `adminQuery_`; nunca devolve dado individual sem autorização verificada na aplicação; toda função registra em `audit_log`; alterar o módulo exige revisão dedicada.

`app_admin` **não tem BYPASSRLS** — o alcance vem de policies explícitas `to app_admin`, escritas tabela a tabela. É isso que faz o `revoke` no `audit_log` ser garantia real.

Defesa em profundidade: camada 1 (papel na aplicação), camada 2 (RLS no banco), camada 3 (auditoria). No caminho B a camada 2 não existe, então 1 e 3 são obrigatórias e cobertas por teste.

## Regras que não se quebram

- Nunca expor a service key no cliente, nem em variável `NEXT_PUBLIC_`.
- Nunca desabilitar RLS para resolver bug. Se a query não funciona, a policy está errada.
- Nunca `update` ou `delete` em `audit_log`, para role nenhum.
- Nunca `force row level security` em `usuario_papel` — causa recursão `42P17` e derruba o login.
- Nenhuma tabela sobe sem `enable row level security`, policies, índices e trigger de auditoria **no mesmo arquivo de migration**. Forward only: correção é migration nova.
- Toda server action começa com `await exigirPapel(...)` na primeira linha, mesmo com RLS cobrindo.
- **Nunca commitar, dar merge ou push na `main`.** Ela é a produção. PR de feature vai para `development`; `main` só recebe PR de `development`, sem repetir o CI. Os ganchos (`scripts/protege-branch.sh`, `.husky/pre-push`) bloqueiam, mas `--no-verify` e o botão de merge do GitHub passam: o plano grátis não tem branch protection em repositório privado.

## Commits

O husky cobra branch, segredo, lint, formato da mensagem e, no push, tipos e testes. O que ele não vê:

- Um assunto por commit. O título precisa descrever tudo o que está dentro.
- Migration, policy de RLS ou mudança em `lib/db/admin`: diga na descrição, porque exige revisão dedicada.
- Linha de até 100 caracteres, na descrição também. Se um gancho recusar, pare e corrija: os arquivos continuam staged e entrariam no commit seguinte.
- Dado de dizimista real nunca entra, nem um telefone solto em teste. A base vive em `docs/base-dados/`, fora do Git.

## Estrutura e as seis regras de dependência

```
src/modules/<dominio>/
  dominio/           puro e isomórfico; não importa Next, Supabase nem outro módulo
  servidor/{dados,acoes}   'server-only' no topo de cada arquivo
  cliente/ui/
  modulo.ts          manifesto: rota, grupo, papéis, sensivel, selo
src/lib/             infra cross-cutting, zero regra de negócio
src/componentes/     primitivos do design system
```

Domínios: `pessoas` `sacramentos` `dizimo` `financeiro` `acao-social` `eventos` `processos` `admin`.

1. `dominio/` não importa nada além de si mesmo.
2. `cliente/` nunca importa de `servidor/`.
3. `servidor/` importa `dominio/` e `lib/`, nunca `cliente/`.
4. `app/` alcança só `cliente/ui` e `servidor/acoes`.
5. Módulo A importa só o `dominio/` de módulo B. `pessoas` é upstream — a seta aponta num sentido só.
6. `lib/` nunca importa de `modules/`.

Impostas por `eslint-plugin-boundaries`, não por convenção. O manifesto de `modulo.ts` existe para que módulo novo não edite arquivo central (menu e lista de módulos sensíveis derivam dele).

## Comandos

Todos existem e passam. Node 22 é obrigatório (`nvm use`).

```bash
npm run dev                 # desenvolvimento no host (não em container)
npm run tipos               # supabase gen types (caminho A) + drizzle-kit pull (caminho B)
npm run typecheck           # tsc --noEmit
npm run test:unit           # Vitest project "unit" — puro, sem Docker
npm run test:integracao     # Vitest project "integracao" — exige Supabase local
npm run test:e2e            # Playwright (tests/e2e) — exige Supabase local; reaproveita o `npm run dev` aberto
npm run test:e2e:ui         # idem, com interface
npm run verificar:fase      # lint + tipos + unit + integração + query de cobertura de RLS
npx supabase start          # sobe ~10 containers; exige Docker rodando
npx supabase db reset       # aplica todas as migrations do zero + seed
npx supabase migration new <nome>
npm run importar:dizimistas # confere a lista antiga; com `-- --gravar`, grava no banco local
npm run cobertura:rls       # despeja a cobertura de RLS para o runbook

# O compose SEMPRE com --env-file: ele lê `.env` por padrão, e o projeto usa `.env.local`.
docker compose --env-file .env.local --profile test up --exit-code-from testes
docker compose --env-file .env.local --profile local-prod up --build
```

Duas armadilhas de execução fora do bundler do Next, ambas já resolvidas nos scripts: `server-only` lança sem a condição `--conditions=react-server`, e `.ts` na raiz é tratado como CJS (top-level await exige `.mts`).

Rodar um teste só: `npx vitest run tests/rls/negativo.test.ts` (ou `-t "<nome do caso>"`).

Duas suítes de propósito: `unit` roda em milissegundos sem Docker (é o que o `pre-push` usa); `integracao` sobe o stack. Não junte as duas — gancho lento vira `--no-verify`.

## Pré-requisitos do ambiente

Node **22** (o 20.9.0 instalado não satisfaz o Vite 7, base do Vitest). Docker Desktop precisa estar rodando. `pnpm` está quebrado nesta máquina (corepack) — usar npm. Supabase CLI como devDependency, via `npx` (instalação global por npm falha).

## Armadilhas que já custaram análise

- Todo projeto Supabase concede `all` a `anon` em tabela nova por default privilege. Esquecer `enable row level security` não dá erro — dá tabela pública. O `0001` inverte isso.
- Toda função nova é chamável por RPC por `anon`, inclusive `security definer`. `revoke ... from public, anon` sempre.
- `security definer` sem `set search_path = ''` é escalada por schema shadowing. Com ele, qualificar tudo, inclusive casts (`::public.papel_sistema`).
- Em policy, envelopar em subquery: `(select public.tem_papel(...))`. Sem isso avalia por linha e estoura o `statement_timeout`.
- `postgres-js` contra o pooler transacional (6543) exige `prepare: false`. E `set_config(..., true)` — `SET LOCAL` — senão o contexto vaza entre requisições no pool.
- No middleware do `@supabase/ssr`, devolver o **mesmo** `NextResponse` onde os cookies foram escritos. Sempre `getUser()`, nunca `getSession()`.
- `request.headers` no PostgREST traz o IP da Vercel, não do usuário: o server client injeta `x-ator-ip` e `x-ator-ua`.
- `git rev-parse --abbrev-ref HEAD` devolve `HEAD` em repositório sem commit. Usar `git symbolic-ref --short HEAD`.

## Vocabulário

O design system fixa uma palavra por conceito, e ela vale no código e na UI: **dizimista, competência, lote, folha, dossiê, coordenada, estorno, ficha, cesta**. Competência é sempre o dia 1 do mês, nunca a data de pagamento. "Coordenada" é a tripla livro/folha/número do registro sacramental.

Atenção a uma colisão herdada: no protótipo "dossiê" é a ficha do sacramento; no PRD é o checklist de documentos da Fase 2.5. Resolver antes de virar código (plano §10.1).

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Esteira PXTO

- Ao terminar uma etapa, ou se perguntarem o que fazer, use a skill `proximo`.
- Glossário em `docs/GLOSSARY.md`, decisões em `docs/adr/`.
- SPECs ficam em `docs/specs/<frente>/<ID>-<feature>/`. Use `spec-pxto`; a issue pai só aponta para a SPEC.
- Um ticket por branch e por PR, com o ID da feature no título. Nunca faça commit direto na branch principal.
- O merge é humano. O PR segue o modelo do repositório e traz a seção de evidência preenchida.
- Requisito sem evidência é registrado em `validacao.md` como não verificado.

## Agent skills

### Issue tracker

Issues no GitHub, pela CLI `gh`. A SPEC é feita com `/pxto-esteira:spec-pxto`, nunca com `/to-spec`. Veja `docs/agents/issue-tracker.md`.

### Triage labels

Os cinco papéis padrão, cada um com a label de mesmo nome. Veja `docs/agents/triage-labels.md`.

### Domain docs

Contexto único. O glossário fica em `docs/GLOSSARY.md`, não na raiz. Veja `docs/agents/domain.md`.
