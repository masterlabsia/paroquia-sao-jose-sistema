# DIZ-001: Painel do dízimo, aniversários e cartões

Situação: aprovada | Frente: Dízimo | PO: Vini Peixoto | Solicitante: Pastoral do Dízimo | Risco: alto

O risco é alto porque a entrega mexe em dado pessoal sensível (ser dizimista revela religião), em permissão por papel e em migration.

Origem: SDD 001 (`docs/sdd/001-dizimo.md`, fora do Git), etapa 5, itens M19, M33, M34 e M35. A etapa 5 foi dividida em três SPECs:

| SPEC    | Entrega                                                                                             | Itens do SDD        |
| ------- | --------------------------------------------------------------------------------------------------- | ------------------- |
| DIZ-001 | Painel, aniversários e cartões (esta)                                                               | M19, M33, M34 e M35 |
| DIZ-002 | Prestação de contas: extratos do fim de semana e do mês, total do mês, resumo do Conselho Econômico | M27, M28, M31 e M36 |
| DIZ-003 | Acompanhamento pastoral e completar cadastro                                                        | Seções 5, 10 e 12   |

## Problema e objetivo

A Pastoral anota aniversariantes num caderno, monta a lista da semana à mão e guarda o cartão assinado pelo padre no envelope do dizimista. O sistema acabou com o caderno e com o envelope, então a lista e o cartão precisam de outro lugar.

O objetivo é que a equipe veja quem faz aniversário, prepare os cartões a tempo e entregue cada um quando a pessoa vier à mesa. O cartão continua físico; o sistema controla em que ponto ele está:

```
a preparar  ->  assinado  ->  entregue
```

A entrada do módulo também passa a mostrar as missas dos últimos dias que ficaram sem lote.

## Como saberemos que funcionou

- A Pastoral passa um mês inteiro sem lista de aniversariantes em papel.
- Todo cartão assinado está como "entregue" ou "não retirado", e quem volta à mesa recebe o seu, mesmo depois do aniversário.

## Fora do escopo

- Total do mês no painel, extratos e resumo do Conselho Econômico: DIZ-002.
- Lista de acompanhamento, "Completar cadastro" e a sugestão "Pergunte o aniversário" na mesa: DIZ-003.
- Imprimir o cartão, ou mandar mensagem de parabéns pelo sistema.
- Aniversário de casamento.

## Requisitos

"Hoje" é sempre o dia no fuso da paróquia. Só entra em lista quem é dizimista **ativo** e tem dia e mês de nascimento no cadastro.

### DIZ-001-R01: Aniversários do mês no painel do dízimo

Em `/dizimo`, dois grupos: hoje e esta semana (domingo a sábado). O mês inteiro fica na lista do mês (R04). Cada pessoa aparece em um grupo só, com nome, código, dia e telefone.

Quem faz: Pastoral do Dízimo, Secretaria, Pároco e Administração.
Quem não pode: Tesouraria e Conselho Econômico, que entram em `/dizimo` mas não veem aniversários. Os demais papéis não entram no módulo.
Sucesso: dado que hoje é quarta, 30/12/2026, e que João nasceu em 01/01, quando a Pastoral abre `/dizimo`, então João aparece em "Esta semana", embora o mês seja outro.
Sucesso: dado que Rita nasceu em 29/02, quando é 28/02/2027, então ela aparece em "Hoje".
Falha: dado que Pedro está inativo ou sem nascimento no cadastro, quando chega o dia dele, então ele não aparece em grupo nenhum.
Falha: dado um usuário da Tesouraria, quando ele abre `/dizimo`, então não há seção de aniversários, e a consulta feita direto ao banco volta vazia.

### DIZ-001-R02: Contato à mão, respeitando a preferência

A lista mostra o telefone principal e, se houver, a observação para contato. Em dizimista mirim, o telefone é o do responsável, e a tela diz isso.

Quem faz: os mesmos do R01.
Quem não pode: os mesmos do R01.
Sucesso: dado um mirim cuja responsável é Ana, quando ele aparece na lista, então o telefone vem com "Responsável: Ana".
Falha: dado que Marta escolheu "Prefiro não receber", quando ela aparece na lista, então no lugar do telefone vem "Prefere não receber contato".
Falha: dado um cadastro sem telefone, quando a pessoa aparece na lista, então vem "Sem telefone", e não um espaço vazio.

### DIZ-001-R03: Alerta no Painel geral

A página inicial mostra quantas pessoas fazem aniversário hoje e nesta semana, com link para `/dizimo/aniversarios`. Mostra só a contagem, sem nomes.

Quem faz: Pastoral do Dízimo, Secretaria e Pároco.
Quem não pode: todos os outros papéis, inclusive a Administração, que vê os aniversários só dentro do módulo.
Sucesso: dado 1 aniversário hoje e mais 3 na semana, quando o Pároco entra no sistema, então ele lê "1 aniversário hoje, mais 3 nesta semana".
Falha: dado que não há aniversário na semana, quando a Secretaria entra, então o alerta não aparece.
Falha: dado um usuário da Cantina, quando ele entra, então o alerta não aparece.

### DIZ-001-R04: Lista do mês e situação dos cartões

`/dizimo/aniversarios` abre no mês atual e deixa escolher outro. A lista sai em ordem de código, com a situação do cartão de cada pessoa: a preparar, assinado, entregue ou não retirado. Dá para filtrar por situação.

Quem faz: Pastoral do Dízimo, Secretaria, Pároco e Administração leem.
Quem não pode: Tesouraria, Conselho Econômico e os demais papéis.
Sucesso: dado que janeiro tem 18 aniversariantes ativos e 5 cartões assinados, quando a Pastoral filtra por "A preparar", então vê 13 pessoas, em ordem de código.
Falha: dado um mês inválido no endereço, quando a página abre, então ela mostra o mês atual.
Falha: dado um usuário da Tesouraria, quando ele abre o endereço direto, então recebe "não encontrado".

### DIZ-001-R05: Filtro de quem contribuiu nos últimos três meses

É o critério do manual. Considera contribuição não estornada com competência a partir de três meses antes do mês atual. A lista diz se a pessoa entra no filtro e nunca mostra valor nem quantidade.

Quem faz: Pastoral do Dízimo, Pároco e Administração.
Quem não pode: Secretaria, mesmo com a chave ligada, porque ela não pode saber se alguém contribuiu.
Sucesso: dado que hoje é 20/12/2026 e que a última contribuição de José é de setembro, quando a Pastoral liga o filtro, então José continua na lista.
Falha: dado que a única contribuição de Lia no período foi estornada, quando a Pastoral liga o filtro, então Lia sai da lista.
Falha: dado um usuário da Secretaria, quando ele abre a página, então o filtro não existe, e pedi-lo pelo endereço não muda a lista.

### DIZ-001-R06: Aviso para preparar os cartões do mês seguinte

A partir do dia 20, `/dizimo` mostra "Cartões de janeiro" e "18 cartões a preparar", com link para a lista daquele mês. O número conta só os que faltam assinar.

Quem faz: Pastoral do Dízimo.
Quem não pode: os demais papéis não veem o aviso, porque não marcam cartão.
Sucesso: dado que hoje é 20/12/2026 e que janeiro tem 18 cartões a preparar, quando a Pastoral abre `/dizimo`, então o aviso mostra 18 e leva a janeiro de 2027.
Falha: dado que todos os cartões de janeiro já foram assinados, quando a Pastoral abre `/dizimo` no dia 28/12, então o aviso não aparece.

### DIZ-001-R07: Marcar cartões como assinados

A Pastoral marca de uma vez todos os que estão na lista filtrada, ou só alguns. A tela diz quantos serão marcados. Só dá para marcar do mês anterior ao do aniversário até o fim do mês seguinte a ele.

Quem faz: Pastoral do Dízimo.
Quem não pode: todos os outros papéis, no botão e no banco. A Secretaria lê a lista e não marca.
Sucesso: dado 18 cartões de janeiro a preparar, quando a Pastoral marca todos, então os 18 ficam "assinado", com o nome de quem marcou e a hora do banco.
Falha: dado que duas pessoas da equipe marcam a mesma lista ao mesmo tempo, quando a segunda confirma, então nenhum cartão é duplicado, ela não recebe erro e vale a autoria da primeira.
Falha: dado um usuário da Secretaria, quando ele tenta marcar direto pela API, então o banco recusa.

### DIZ-001-R08: Aviso do cartão na mesa

Ao escolher uma pessoa na mesa, se houver cartão assinado e ainda não entregue, aparece "Aniversário em 12/01: entregar cartão", com o botão "Entregue". O aviso não atrapalha o registro: o cursor continua no valor, e dá para registrar sem responder.

O aviso não tem prazo: vale até o cartão ser entregue, mesmo depois do aniversário. Se o do ano seguinte já estiver assinado, o aviso passa a ser só o dele.

Quem faz: Pastoral do Dízimo. A Secretaria também, com a chave ligada e nos próprios lotes.
Quem não pode: Secretaria com a chave desligada. Pároco, Tesouraria e Administração abrem o lote sem operar e não veem o aviso.
Sucesso: dado que Rosa faz aniversário em 05/01 e o cartão está assinado, quando ela é escolhida na mesa em 28/12, então o aviso aparece. Quando o agente aperta "Entregue", ele some, e a entrega fica com o nome do agente e a hora.
Falha: dado que o cartão de Rosa ainda não foi assinado, quando ela é escolhida, então não há aviso.
Falha: dado que o outro computador já entregou o cartão, quando o agente aperta "Entregue", então a tela diz que já foi entregue e por quem, e nada é gravado de novo.
Sucesso: dado um aniversário em dezembro com cartão assinado e não entregue, quando a pessoa volta à mesa em abril, então o aviso ainda aparece, e o agente entrega.

### DIZ-001-R09: A entrega acontece só na mesa

Todo aniversariante ativo tem direito ao cartão, contribua ou não com frequência. A Pastoral não procura o dizimista para entregar: o cartão espera na mesa até a pessoa vir devolver o dízimo, mesmo que seja depois do aniversário. O sistema sinaliza se já foi entregue, e o operador entrega e marca.

Por isso, "Entregue" existe só na mesa (R08). A lista do mês mostra a situação e não tem esse botão.

Quem faz: quem opera a mesa, como no R08.
Quem não pode: os mesmos do R08.
Sucesso: dado um cartão de novembro não entregue, quando a pessoa vem devolver o dízimo em fevereiro, então a mesa avisa, o agente entrega, e a lista de novembro passa a mostrar "entregue".
Falha: dado um cartão assinado e não entregue, quando a Pastoral abre a lista do mês, então vê a situação, e não um botão para entregar.
Falha: dado um cartão a preparar, quando alguém tenta marcá-lo como entregue direto pela API, então o banco recusa.

### DIZ-001-R10: Cartões não retirados

Cartão assinado cujo aniversário já passou e que não foi entregue. `/dizimo` mostra os que ainda estão no prazo, até o fim do mês seguinte ao do aniversário, com o contato nas regras do R02. É consulta, não lista de quem procurar (R09). Depois disso, eles continuam na lista do mês, como "não retirado".

Quem faz: Pastoral do Dízimo, Secretaria, Pároco e Administração leem.
Quem não pode: Tesouraria, Conselho Econômico e os demais papéis.
Sucesso: dado um aniversário em 12/01 com cartão assinado e não entregue, quando é 13/01, então a pessoa aparece em "Cartões não retirados", com o telefone.
Falha: dado o mesmo cartão, quando é 12/01, então ele ainda não conta como não retirado.
Falha: dado o mesmo cartão, quando é 01/03, então ele saiu do painel e continua na lista de janeiro.

### DIZ-001-R11: Desfazer uma marcação errada

"Entregue" volta para "assinado", e "assinado" volta para "a preparar", um passo por vez. Nada é apagado. O histórico do dizimista passa a mostrar cada passo do cartão, inclusive o desfazer, com quem e quando.

Quem faz: Pastoral do Dízimo.
Quem não pode: todos os outros papéis, inclusive a Secretaria que marcou a entrega por engano. Ela pede à Pastoral.
Sucesso: dado um cartão marcado "entregue" para a pessoa errada, quando a Pastoral desfaz, então ele volta a "assinado", o aviso volta à mesa, e o histórico mostra a entrega e o desfazer.
Falha: dado um cartão entregue, quando alguém tenta voltá-lo direto para "a preparar", então o banco recusa.
Falha: dado um usuário da Secretaria com a chave ligada, quando ele tenta desfazer pela API, então o banco recusa.

### DIZ-001-R12: Missas sem lote

`/dizimo` lista as missas da grade dos últimos 7 dias que não têm lote. É informação, não cobrança: uma missa pode ficar sem lote porque ninguém contribuiu. O texto é "Domingo, 9h" e "Nenhum lote", em tom neutro, sem pedir justificativa.

A missa entra na lista 1 hora depois do horário dela. Sai quando o lote é aberto ou quando passa dos 7 dias.

Quem faz: Pastoral do Dízimo, Pároco, Tesouraria e Administração veem. Só a Pastoral tem o link "Abrir lote", já com a data e o horário da missa.
Quem não pode: Secretaria, com ou sem a chave, porque não vê os lotes dos outros. Conselho Econômico.
Sucesso: dado que a missa de domingo às 9h não teve lote, quando a Pastoral abre `/dizimo` na segunda, então lê "Domingo, 9h" e "Nenhum lote". Quando ela abre o lote dessa missa, a linha some.
Falha: dado que é domingo, 9h30, quando a Pastoral abre `/dizimo`, então a missa das 9h ainda não está na lista.
Falha: dado que ninguém contribuiu e nenhum lote foi aberto, quando passam 7 dias, então a linha some sozinha, sem ação de ninguém.

## Decisões técnicas

- **Tudo pelo caminho A.** Nenhuma consulta nova em `lib/db/admin`.
- **Reaproveitar o que já existe em `src/modules/dizimo/dominio`:** `grupoDoAniversario`, `naSemana`, `dataNoAno`, `anoDoCartao` e `missasDoDia` já estão escritas e testadas. `anoDoCartao` serve ao prazo de assinar (R07) e ao painel (R10), e não ao aviso da mesa, que não tem prazo.
- **Uma migration nova, `0010`, com revisão dedicada:**
  - `cartao_aniversario` hoje nasce assinado e recusa mudança depois de entregue. As colunas `assinado_por` e `assinado_em` passam a aceitar vazio, para que "a preparar" também possa ser uma linha desfeita. Nenhuma linha é apagada.
  - Assinar em lote, entregar e desfazer viram funções `security definer`, que conferem papel e chave. A escrita direta na tabela é retirada, e a autoria continua carimbada pelo banco.
  - `historico_do_registro` passa a incluir os cartões do dizimista.
- **A lista do mês e o filtro do R05 saem do banco.** A API corta em mil linhas, e filtrar na tela perderia gente sem dar erro. A função não devolve o indicador de contribuição à Secretaria.
- **O alerta do Painel geral** vem de uma ação do módulo Dízimo. `app/page.tsx` não consulta tabela.
- **Interface** pela skill `design-paroquia`. A busca por nome continua fora do endereço; mês e situação podem ir nele.

## Pontos de teste (interfaces onde o comportamento será verificado)

| Onde                                                      | O que verifica                                                                                   | Requisitos                        |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | --------------------------------- |
| Unidade, `dominio/`                                       | Grupos, virada do ano, 29/02, prazo de assinar, dia 20, missas dos últimos 7 dias                | R01, R06, R08, R10, R12           |
| Integração, `tests/rls/`, uma conta por papel             | Leitura e escrita por papel, chave ligada e desligada, autoria forjada, dupla marcação, desfazer | R01, R04, R05, R07, R08, R09, R11 |
| E2E, `/dizimo`, `/dizimo/aniversarios` e a página inicial | O que cada papel vê, contato conforme a preferência, filtros                                     | R01 a R06, R10, R12               |
| E2E, a mesa em dois navegadores                           | Assinar, avisar, entregar em um e ver no outro, desfazer                                         | R07, R08, R09, R11                |

Testes usam só pessoas fictícias. A base real nunca entra em teste nem em seed.

## Perguntas em aberto (a SPEC não é aprovada enquanto houver alguma que bloqueie)

Nenhuma bloqueia a construção. Ficaram aprovados o aviso a partir do dia 20 (R06) e os 7 dias da missa sem lote (R12).

| #   | Pergunta                                                                                              | Bloqueia?                      | Se ninguém responder                                    |
| --- | ----------------------------------------------------------------------------------------------------- | ------------------------------ | ------------------------------------------------------- |
| 1   | Onde será a homologação? O ADR 006 decidiu não ter esse ambiente, e o sistema ainda não foi publicado | Não a construção; sim o aceite | O aceite é feito no ambiente local, com dados fictícios |

As pendências P6 (base legal) e P7 (encarregado de dados) do PRD não impedem construir com dados fictícios. Elas bloqueiam o uso com dados reais em produção.

## Aprovação e histórico

| Data       | Quem                            | Mudança ou decisão                                                                                                                           |
| ---------- | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 29/12/2026 | Responsável pelo projeto        | Etapa 5 dividida em três SPECs, começando por esta                                                                                           |
| 29/12/2026 | Responsável pelo projeto        | Missa sem lote é situação normal: ninguém pode ter contribuído. O R12 informa e não cobra                                                    |
| 29/12/2026 | Responsável pelo projeto        | Marcação de cartão pode ser desfeita (R11)                                                                                                   |
| 29/12/2026 | Responsável pelo projeto        | Para a DIZ-002: o Conselho vê o mesmo total do mês que o Pároco, pela soma dos lotes, e não por competência                                  |
| 29/12/2026 | Claude, a pedido do responsável | Primeira versão, em rascunho                                                                                                                 |
| 29/12/2026 | Vini Peixoto, PO                | SPEC aprovada, com ajuste no R09: entrega só na mesa, para todo aniversariante, mesmo depois da data                                         |
| 29/12/2026 | Claude, a partir do ajuste      | R08 acompanha o R09: o aviso na mesa deixa de ter prazo. O SDD dizia "até o fim do mês seguinte"                                             |
| 29/12/2026 | Vini Peixoto, PO                | O aceite será em homologação. Defeito encontrado ali vira issue no GitHub                                                                    |
| 30/12/2026 | Vini Peixoto, PO                | Entrada do Dízimo redesenhada no Claude Design: o painel mostra hoje e a semana, sem o resto do mês (R01), e mudam os textos do R06 e do R12 |
