# `src/lib/db` — os dois caminhos de acesso, e o que é gerado

Nada neste diretório é escrito à mão, exceto este arquivo e `admin/`.

| Arquivo                     | Gerado por                              | Serve ao      |
| --------------------------- | --------------------------------------- | ------------- |
| `tipos-supabase.ts`         | `supabase gen types typescript --local` | **Caminho A** |
| `schema.ts`, `relations.ts` | `drizzle-kit pull`                      | **Caminho B** |

Os dois saem de `npm run tipos`, que roda **depois de toda migration**. Sem o
`gen types`, `supabase.from(...)` devolve `any` e você perde a tipagem no
caminho que cobre a maior parte do sistema — os documentos originais só
mencionam o `pull`, e é fácil parar no meio.

## `drizzle-kit pull`, nunca `push` nem `generate`

O banco é a fonte da verdade; o Drizzle só **lê**. As migrations vivem em
`supabase/migrations/`, são SQL puro e forward only.

`drizzle-kit push` compararia `schema.ts` com o banco e proporia `drop`/`alter`
para "reconciliar" — inclusive nos schemas internos do Supabase (`auth`,
`storage`), que ele não conhece. É o conflito que o system design §131 registra
como razão de escolher SQL puro. O `pull` também deixa cair um `.sql` de
snapshot e uma pasta `meta/`: o script `tipos` apaga os dois, porque um arquivo
`.sql` aqui dentro se parece demais com uma migration que não é.

## Introspecção precisa da porta de sessão

`drizzle-kit pull` usa prepared statements. Se um dia a introspecção for contra a
nuvem, use o **session pooler na 5432**: `drizzle.config.ts` recusa a 6543 na
hora, com mensagem.

Isso vale só para a introspecção. A aplicação em produção é o contrário: usa o
pooler transacional na **6543**, e `admin/conexao.ts` recusa a 5432.

Local, a porta é a 54322 (conexão direta).

## `schema.ts` reflete o que o `app_admin` enxerga

A conexão de introspecção é a do caminho B, e `app_admin` **não tem BYPASSRLS**.
Tabela sem `grant` e sem policy `to app_admin` simplesmente não aparece aqui.
Isso é recurso, não defeito: se um relatório do caminho B precisa de uma tabela
que não está em `schema.ts`, a resposta é escrever a policy na migration — não
alargar a credencial.

## `admin/` é a exceção

`admin/` é o único código do caminho B, com as cinco regras do CLAUDE.md:
prefixo `adminQuery_`, nunca devolve dado individual sem autorização verificada
na aplicação, toda função registra em `audit_log`, e alterar o módulo exige
revisão dedicada.
