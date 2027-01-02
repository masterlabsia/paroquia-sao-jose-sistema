# DIZ-003: Acompanhamento pastoral e completar cadastro

Situação: aprovada | Frente: Dízimo | PO: Vini Peixoto | Solicitante: Pastoral do Dízimo | Risco: alto

O risco é alto porque a entrega mostra quem deixou de contribuir, que é dado pessoal sensível, e tem permissão por papel e migration.

Origem: SDD 001 (`docs/sdd/001-dizimo.md`, fora do Git), seções 5, 10 e 12. A divisão da etapa 5 está na [DIZ-001](../DIZ-001-aniversarios-e-cartoes/spec.md).

## Problema e objetivo

A lista antiga trouxe só nome e telefone de 923 pessoas. Sem o dia do aniversário, ninguém recebe cartão. E a Pastoral não tem como perceber que alguém parou de vir: pode ser doença, luto ou mudança.

O objetivo é completar o cadastro aos poucos, uma informação por vez, e dar à Pastoral uma lista de quem merece uma visita ou uma ligação. **Acompanhar é cuidado, não cobrança**, e o texto da tela precisa deixar isso claro.

## Como saberemos que funcionou

- O número de dizimistas ativos sem aniversário no cadastro cai a cada mês.
- A Pastoral usa a lista de acompanhamento sem apontar gente que contribuiu.

## Fora do escopo

- Registrar visita, ligação ou conversa com a pessoa acompanhada.
- Mensagem automática para quem não contribuiu.
- Valor, média ou qualquer comparação de quanto a pessoa contribuía.
- Unir dois cadastros da mesma pessoa.

## Requisitos

"Hoje" é o dia no fuso da paróquia. As listas trazem só dizimista **ativo**.

### DIZ-003-R01: Mês em que o sistema passou a valer

Em `/admin/paroquia` fica o mês de início do uso. O acompanhamento só conta a partir dele. Enquanto o mês não for informado, a lista de acompanhamento fica vazia e explica por quê.

Quem faz: Pároco e Administração.
Quem não pode: os demais papéis, na tela e no banco.
Sucesso: dado o início em fevereiro de 2027, quando o Pároco salva, então o histórico guarda quem definiu e quando.
Falha: dado que o mês ainda não foi informado, quando a Pastoral abre o acompanhamento, então lê que falta definir o início do uso, e não uma lista com todos os cadastrados.
Falha: dado um usuário da Pastoral, quando ele tenta alterar o mês pela API, então o banco recusa.

### DIZ-003-R02: Lista de acompanhamento

`/dizimo/acompanhamento` mostra quem passou **três meses completos seguidos** sem contribuir, com nome, código, contato e o mês da última contribuição, se houver. O mês atual não conta contra ninguém, mas quem já contribuiu nele sai da lista. A conta começa no início do uso ou na inscrição, o que for mais recente. Contribuição estornada não vale.

O contato segue o R02 da DIZ-001: quem prefere não receber não tem o telefone mostrado.

Quem faz: Pastoral do Dízimo, Pároco e Administração leem.
Quem não pode: Secretaria, mesmo com a chave ligada, porque não pode saber se alguém contribuiu. Tesouraria, Conselho Econômico e os demais papéis.
Sucesso: dado o início do uso em janeiro de 2027 e que José contribuiu só em janeiro, quando é 01/05/2027, então ele aparece, com "Última contribuição: janeiro de 2027".
Sucesso: dado o mesmo José, quando ele contribui em maio, então sai da lista.
Falha: dado o mesmo José, quando é 30/04/2027, então ele ainda não aparece, porque abril não acabou.
Falha: dada Lia, inscrita em 10/03/2027, quando é 01/06/2027, então ela não aparece, porque março não foi um mês completo para ela.
Falha: dado um usuário da Secretaria, quando ele abre o endereço direto, então recebe "não encontrado", e a consulta feita direto ao banco volta vazia.

### DIZ-003-R03: Cuidado, e não cobrança

A lista não mostra valor, quantidade nem total de meses. O texto diz "Ainda não contribuiu nos últimos três meses". Não há ordem do "pior" para o "melhor": a lista sai em ordem de nome.

Quem faz: os mesmos do R02.
Quem não pode: os mesmos do R02.
Sucesso: dada a lista com dez pessoas, quando a Pastoral abre, então vem em ordem de nome, com o texto que explica para que ela serve.
Falha: dado qualquer texto da tela, quando se procura por "inadimplente", "devedor" ou "em atraso", então nada é encontrado.

### DIZ-003-R04: Lista de cadastros a completar

`/dizimo/completar` lista quem está sem uma das informações que o sistema usa e diz o que falta em cada um. Dá para filtrar por tipo de falta. Conta como falta:

1. dia e mês do aniversário;
2. telefone, ou telefone que a importação marcou para conferir;
3. nome do responsável, em dizimista mirim;
4. possível cadastro repetido, marcado pela importação.

Os outros campos opcionais, como e-mail e endereço, não entram: com eles, quase todos estariam na lista para sempre.

Quem faz: Pastoral do Dízimo, Secretaria e Administração, que são quem escreve no cadastro.
Quem não pode: Pároco, que lê o cadastro e não o altera. Tesouraria, Conselho Econômico e os demais papéis.
Sucesso: dado um dizimista ativo sem aniversário e com telefone, quando a Secretaria filtra por "Falta o aniversário", então ele aparece.
Falha: dado um mirim sem o nome do responsável, mas ligado ao código do responsável, quando a lista abre, então ele não aparece por esse motivo.
Falha: dado alguém só sem e-mail, quando a lista abre, então ele não aparece.
Falha: dado um usuário da Tesouraria, quando ele abre o endereço direto, então recebe "não encontrado".

### DIZ-003-R05: Salvar e ir ao próximo

Na lista do R04, a pessoa abre um cadastro, vê só os campos que faltam, preenche o que souber e aperta "Salvar e ir ao próximo". "Pular" passa adiante sem gravar. Pular não tira ninguém da lista.

Quem faz: os mesmos do R04.
Quem não pode: os mesmos do R04.
Sucesso: dado alguém sem aniversário e sem telefone, quando o agente salva só o aniversário, então grava, e a pessoa continua na lista só pelo telefone.
Falha: dado o dia 31/02, quando o agente salva, então a tela aponta o campo, não grava e não vai ao próximo.
Falha: dado que outra pessoa da equipe já completou aquele cadastro, quando o agente salva, então o que foi preenchido pela outra não é apagado.

### DIZ-003-R06: Uma sugestão na mesa

Ao escolher uma pessoa na mesa, se faltar o aniversário ou outra informação do R04, aparece **uma** sugestão, como "Pergunte o aniversário", com o campo para preencher ali mesmo. A ordem é a do R04: aniversário, telefone e responsável. O possível repetido não aparece na mesa.

A sugestão nunca atrapalha: o cursor continua no valor, e dá para registrar sem responder. Se houver cartão a entregar (DIZ-001-R08), só o aviso do cartão aparece.

Quem faz: quem opera a mesa. Pastoral do Dízimo, e Secretaria com a chave ligada, nos próprios lotes.
Quem não pode: Pároco, Tesouraria e Administração, que abrem o lote sem operar.
Sucesso: dada Rosa sem aniversário, quando ela é escolhida, então aparece "Pergunte o aniversário". O agente preenche 12/01, salva, e a sugestão some sem perder o valor já digitado.
Falha: dada Rosa sem aniversário e sem telefone, quando ela é escolhida, então aparece só a do aniversário.
Falha: dado que o agente ignora a sugestão, quando ele aperta Enter no valor, então a contribuição é registrada normalmente.

### DIZ-003-R07: Chegar às duas listas pela entrada do Dízimo

`/dizimo` ganha os atalhos "Acompanhamento" e "Completar cadastro", cada um só para quem pode abrir a tela.

Quem faz: Acompanhamento, os papéis do R02. Completar cadastro, os do R04.
Quem não pode: os demais não veem o atalho.
Sucesso: dado um usuário da Pastoral, quando ele abre `/dizimo`, então vê os dois atalhos.
Falha: dado um usuário da Secretaria, quando ele abre `/dizimo`, então vê "Completar cadastro" e não vê "Acompanhamento".

## Decisões técnicas

- **Tudo pelo caminho A.** Nenhuma consulta nova em `lib/db/admin`.
- **A regra do acompanhamento já existe e está testada:** `precisaDeAcompanhamento`, em `src/modules/dizimo/dominio/acompanhamento.ts`. O banco devolve, por dizimista ativo, a data de inscrição e a última competência não estornada, e a regra decide. A API corta em mil linhas: a leitura é paginada.
- **A função do banco confere o papel**, e não só a RLS. Com a chave ligada, a Secretaria lê as contribuições dos próprios lotes, e isso não pode virar indicador. É o mesmo cuidado da `0011`.
- **Migration, com revisão dedicada, só para o acompanhamento:** a coluna do mês de início em `paroquia` e a função do R02. A lista a completar não precisa: o banco entrega os ativos, de mil em mil, e a regra do que falta fica em `dominio/completar.ts`, a mesma que a mesa usa (R06).
- **Gravar usa `atualizar_dizimista`**, que já aceita só os campos alterados. Por isso o R05 não apaga o que outra pessoa preencheu: a action relê o cadastro, grava só o que ainda falta e avisa o que ficou de fora.
- **As pendências da importação já existem** na coluna `pendencias`, com "já conferi" na ficha.
- **Interface** pela skill `design-paroquia`. A busca por nome continua fora do endereço.

## Pontos de teste (interfaces onde o comportamento será verificado)

| Onde                                               | O que verifica                                                                              | Requisitos         |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------- | ------------------ |
| Unidade, `dominio/`                                | Três meses completos, inscrição no meio do mês, o que falta e qual sugestão vem primeiro    | R02, R04, R06      |
| Integração, `tests/rls/`, uma conta por papel      | Quem define o início, Secretaria sem indicador nos dois estados da chave, estorno não conta | R01, R02, R04, R05 |
| E2E, `/dizimo`, as duas listas e `/admin/paroquia` | O que cada papel vê, filtrar, salvar e ir ao próximo                                        | R01 a R05, R07     |
| E2E, a mesa                                        | Uma sugestão por vez, cursor no valor, preencher sem perder o registro                      | R06                |

Testes usam só pessoas fictícias. A base real nunca entra em teste nem em seed.

## Perguntas em aberto (a SPEC não é aprovada enquanto houver alguma que bloqueie)

Nenhuma bloqueia a construção.

| #   | Pergunta                            | Bloqueia?                       | Se ninguém responder                         |
| --- | ----------------------------------- | ------------------------------- | -------------------------------------------- |
| 1   | Em que mês o sistema passa a valer? | Não: é preenchido na tela (R01) | O mês seguinte ao da publicação, como no SDD |

As pendências P6 (base legal) e P7 (encarregado de dados) do PRD não impedem construir com dados fictícios. Elas bloqueiam o uso com dados reais em produção.

## Aprovação e histórico

| Data       | Quem                         | Mudança ou decisão                                                            |
| ---------- | ---------------------------- | ----------------------------------------------------------------------------- |
| 30/12/2026 | Claude, a pedido do PO       | Primeira versão, em rascunho                                                  |
| 30/12/2026 | Vini Peixoto, PO             | A lista de acompanhamento mostra o mês da última contribuição (R02)           |
| 30/12/2026 | Vini Peixoto, PO             | Só as quatro faltas do R04 contam em "Completar cadastro"                     |
| 30/12/2026 | Vini Peixoto, PO             | SPEC aprovada                                                                 |
| 31/12/2026 | Claude, na construção do R04 | A regra do que falta fica só em `dominio/`, sem migration (decisões técnicas) |
