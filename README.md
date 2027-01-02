# Sistema de gestão da Paróquia São José

Sistema interno da paróquia: dízimo, cadastro de pessoas, registros sacramentais, tesouraria, ação social e agenda, com um acesso para cada pessoa da equipe. Não é o site público.

Hoje a paróquia trabalha com livros, cadernos e planilhas. O sistema troca isso por um registro só, em que cada ação guarda quem fez e quando.

## Em que ponto está

| Área                                                                             | Situação                                                                                                                         |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| **Dízimo**                                                                       | Construído: dizimistas, a mesa com dois computadores, recibos, aniversários e cartões                                            |
| **Usuários e papéis**                                                            | Pronto: o pároco aprova ou retira o papel; a administração pede, ou aprova documentando que ele autorizou                        |
| **Minha conta**                                                                  | Pronto: cada pessoa troca a própria senha e o próprio e-mail                                                                     |
| **Prestação de contas**                                                          | Construída: [DIZ-002](docs/specs/dizimo/DIZ-002-prestacao-de-contas/spec.md)                                                     |
| **Acompanhamento e cadastro**                                                    | Construído: [DIZ-003](docs/specs/dizimo/DIZ-003-acompanhamento-e-cadastro/spec.md). O acompanhamento espera a base legal da LGPD |
| Membros, Registros sacramentais, Processos, Tesouraria, Ação social e Calendário | Só a entrada no menu, com "em construção"                                                                                        |

O dízimo não é dívida. Por isso a tela diz "Contribuiu" e "Ainda não contribuiu", nunca "inadimplente". As palavras de cada conceito estão no [glossário](docs/GLOSSARY.md).

## Tecnologia

Next.js 16, React 19, TypeScript e Tailwind 4, com Supabase (Postgres, autenticação e API). Drizzle só nas consultas agregadas. Testes com Vitest e Playwright.

## Rodar na sua máquina

Você precisa de **Node 22** e do **Docker** ligado. Use `npm`.

```bash
nvm use
npm ci
npx supabase start          # sobe o banco local e mostra a URL e as chaves
cp .env.example .env.local  # preencha com o que o comando acima mostrou
npm run dev                 # http://localhost:3000
```

No `.env.local`, para o banco local:

- `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY`: os valores que o `supabase start` mostra.
- `DATABASE_URL_ADMIN`: conexão direta, na porta 54322, com o usuário `app_admin`.
- `DATABASE_URL_INTROSPECCAO`: a mesma porta, com o usuário `postgres`. Só para os testes e para `npm run tipos`.

As contas de desenvolvimento e as senhas locais estão em [`supabase/seed.sql`](supabase/seed.sql). São fictícias e só existem no banco local.

> `npx supabase db reset` aplica as migrations do zero e **apaga tudo** o que estiver no banco local.

## Testes

```bash
npm run test:unit         # rápido, sem Docker
npm run test:integracao   # permissões por papel, contra o Supabase local
npm run test:e2e          # no navegador, contra o Supabase local
npm run verificar:fase    # lint, tipos, unitários, integração e cobertura de RLS
```

A integração e o E2E usam o mesmo banco: rode um de cada vez. Se a máquina travar no E2E, use `npm run test:e2e -- --workers=2`.

## Como o código se organiza

```
src/app/                  rotas: autoriza, busca e compõe
src/modules/<dominio>/
  dominio/                regras puras, sem Next nem Supabase
  servidor/{dados,acoes}  leitura e gravação
  cliente/ui/             telas do módulo
  modulo.ts               manifesto: rota, papéis e lugar no menu
src/componentes/          peças do design system
src/lib/                  infraestrutura, sem regra de negócio
supabase/migrations/      o banco: tabelas, permissões e funções
tests/                    unitários, permissões (rls) e E2E
ops/                      backup e restauração
```

O ESLint impede um módulo de alcançar o interior de outro.

### Segurança em três camadas

1. **Aplicação:** toda ação começa conferindo o papel de quem pede.
2. **Banco:** a RLS do Postgres decide o que cada papel lê e grava, mesmo que a tela erre.
3. **Auditoria:** toda gravação deixa registro, e o registro não pode ser alterado nem apagado.

Quase tudo passa pela API do Supabase, com a sessão da pessoa e a RLS valendo. A exceção são as consultas agregadas, em `src/lib/db/admin`, com um usuário próprio do banco. Mudar essa pasta, uma migration ou uma permissão exige revisão dedicada.

## Contribuir

1. Cada feature tem uma SPEC em [`docs/specs/`](docs/specs/), com requisitos numerados e exemplos de aceite.
2. A SPEC vira tickets no GitHub. **Um ticket, uma branch, um PR.**
3. O PR vai para `development`, com a seção de evidência preenchida. A `main` é a produção e só recebe PR de `development`.
4. Commits seguem o Conventional Commits, em português. Os ganchos conferem branch, segredos, lint, tipos e testes.

Código, comentários e documentos são em português do Brasil. As regras completas estão no [`CLAUDE.md`](CLAUDE.md), e as de interface, na skill [`design-paroquia`](.claude/skills/design-paroquia/SKILL.md).

### Dados pessoais

Ser dizimista revela religião, que é dado sensível pela LGPD. **Este repositório é público:** nome, telefone ou qualquer dado real de dizimista nunca entra em código, teste, issue ou PR. Use só pessoas fictícias.
