# DIZ-004: Conferência do lote antes de fechar

Situação: aprovada | Frente: Dízimo | PO: Vini Peixoto | Solicitante: Pastoral do Dízimo | Risco: alto

O risco é alto porque a entrega muda quem pode fechar dinheiro, altera permissão no banco e tem migration.

## Problema e objetivo

Hoje qualquer pessoa da Pastoral fecha qualquer lote, sozinha, mesmo sem ter trabalhado nele. Quem registrou não confere o resultado, e um erro só aparece depois que o lote fechou e não reabre mais.

O objetivo é que o lote feche só depois que todos os que mexeram nele conferirem os registros e o dinheiro contado, e que fique gravado quem conferiu, quem fechou e quando.

```
aberto  ->  em conferência  ->  fechado (ou divergente)
```

## Como saberemos que funcionou

- Todo lote com mais de uma pessoa tem a aprovação de cada uma, ou da pessoa indicada no lugar dela.
- Nenhum lote foi fechado por quem não o abriu, a não ser por indicação registrada.

## Fora do escopo

- Lotes já fechados: não ganham conferência depois.
- Assinatura em papel ou digital. A aprovação é pelo login.
- Aviso por e-mail ou mensagem de que há lote a conferir.

## Requisitos

**Quem abriu** é a pessoa que abriu o lote no sistema. **Quem trabalhou no lote** é quem registrou, corrigiu ou estornou contribuição nele, segundo os registros do banco, mesmo que tudo o que fez tenha sido estornado depois. Mudar o horário da missa e entregar cartão não contam, porque não mexem no dinheiro.

A regra é por login. Duas pessoas no mesmo login contam como uma, por isso cada agente precisa do próprio acesso.

### DIZ-004-R01: Só quem abriu fecha

Só quem abriu o lote pede a conferência e fecha. Para os outros, a mesa mostra "Aberto por Rosa: só ela fecha este lote", sem o botão.

Quem faz: quem abriu, se for da Pastoral do Dízimo ou da Secretaria com a chave ligada.
Quem não pode: todos os outros, inclusive da Pastoral, na tela e no banco. A exceção é a pessoa indicada no R06.
Sucesso: dado um lote aberto por Rosa, em que só ela trabalhou, quando Rosa fecha, então o lote fecha com o nome dela.
Falha: dado o mesmo lote, quando João, da Pastoral, tenta fechá-lo direto pela API, então o banco recusa.

### DIZ-004-R02: Pedir a conferência

Quem abriu conta o dinheiro, informa os valores e aperta "Pedir conferência". Se houver diferença, a justificativa já é escrita aqui. O lote passa a "Em conferência" e mostra quem já aprovou e quem falta.

Quem faz: quem abriu.
Quem não pode: os mesmos do R01.
Sucesso: dado um lote de Rosa em que João e Ana registraram, quando Rosa informa R$ 300,00 e pede a conferência, então a mesa mostra "Falta a aprovação de João e Ana".
Falha: dado que o contado não bate com o registrado, quando Rosa pede a conferência sem justificativa, então a tela mostra a diferença, e nada é gravado.

### DIZ-004-R03: Conferir e aprovar

Quem trabalhou no lote vê os registros, os totais por forma, o dinheiro contado e a diferença com a justificativa, se houver. Então aperta "Conferi e aprovo". A aprovação guarda o nome e a hora do banco.

Quem encontra um erro não aprova: corrige o registro ou fala com quem abriu.

Quem faz: cada pessoa que trabalhou no lote, por si.
Quem não pode: quem abriu não aprova o próprio lote. Ninguém aprova por outro. Quem não trabalhou no lote só aprova se for indicado (R05).
Sucesso: dado o lote em conferência, quando João aprova, então a mesa mostra "Aprovado por João às 11h40" e passa a faltar só Ana.
Falha: dado que João já aprovou, quando ele aperta de novo no outro computador, então nada é gravado em dobro.
Falha: dada Rosa, que abriu o lote, quando ela tenta aprovar no lugar de João pela API, então o banco recusa.

### DIZ-004-R04: Fechar só com todas as aprovações

Com todas as aprovações, "Fechar lote" aparece para quem abriu. O banco confere de novo no momento de fechar.

Quem faz: quem abriu.
Quem não pode: os mesmos do R01.
Sucesso: dado que João e Ana aprovaram, quando Rosa fecha, então o lote fica "Fechado", ou "Divergente" se havia diferença.
Falha: dado que falta a aprovação de Ana, quando Rosa tenta fechar pela API, então o banco recusa e diz que falta aprovação.
Falha: dado que uma contribuição entra no mesmo instante do fechamento, quando os dois chegam ao banco, então o lote não fecha com um valor que ninguém aprovou.

### DIZ-004-R05: Indicar outra pessoa para conferir

Se alguém que trabalhou no lote não pode aprovar, outra pessoa é indicada no lugar, com o motivo. Ela confere e aprova com o próprio login. **O lote com mais de uma pessoa nunca fecha sem segunda conferência.**

Quem faz: quem abriu, Pároco ou Administração.
Quem não pode: os demais papéis. Quem abriu não pode ser indicado.
Quem pode ser indicado: alguém da Pastoral, o Pároco ou a Administração, inclusive quem já trabalhou no lote.
Sucesso: dado que Ana foi embora sem aprovar, quando Rosa indica Pedro e escreve "Ana passou mal e saiu", então falta a aprovação de Pedro, e não mais a de Ana.
Falha: dado o mesmo caso, quando Rosa indica a si mesma, então a tela não oferece, e o banco recusa.
Falha: dado o motivo em branco, quando Rosa confirma, então nada é gravado.

### DIZ-004-R06: Indicar outra pessoa para fechar

Se quem abriu não pode fechar, outra pessoa assume o fechamento, com o motivo. Quem abriu, se trabalhou no lote, passa a precisar aprovar ou ser substituído pelo R05.

Quem faz: Pároco ou Administração.
Quem não pode: os demais papéis.
Quem pode ser indicado: alguém da Pastoral do Dízimo.
Sucesso: dado que Rosa perdeu o acesso com o lote aberto, quando o Pároco indica João para fechar, então João pede a conferência e fecha, e o lote mostra "Aberto por Rosa, fechado por João, indicado pelo Pároco".
Falha: dado que João assumiu o fechamento, quando ele tenta aprovar o próprio lote, então o banco recusa. Se só ele e Rosa trabalharam, a aprovação que falta é a de Rosa ou de quem for indicado no lugar dela.
Falha: dado um usuário da Pastoral, quando ele tenta assumir o lote de outra pessoa pela API, então o banco recusa.

### DIZ-004-R07: Mudou o lote, caem as aprovações

Se uma contribuição entra, é corrigida ou é estornada, ou se o dinheiro contado muda, todas as aprovações caem, e a conferência recomeça. A tela diz o que aconteceu. As aprovações que caíram continuam no histórico.

Quem faz: o sistema, sozinho.
Quem não pode: ninguém mantém uma aprovação depois da mudança.
Sucesso: dado que João aprovou, quando Ana registra mais R$ 50,00, então a mesa mostra "O lote mudou: é preciso conferir de novo", e o fechamento some.
Sucesso: dado que Pedro, que ainda não tinha trabalhado no lote, registra uma contribuição durante a conferência, então ele passa a precisar aprovar.
Falha: dado que nada mudou, quando a tela se atualiza sozinha, então as aprovações continuam.

### DIZ-004-R08: Lote de uma pessoa só

Se só quem abriu trabalhou no lote, não há a quem pedir. A pessoa conta e fecha direto, como hoje, e o lote fica com a marca "Sem segunda conferência", na mesa e na lista de lotes.

Quem faz: quem abriu.
Quem não pode: os mesmos do R01.
Sucesso: dado um lote de quarta em que só Rosa registrou, quando ela fecha, então o lote fica "Fechado", com a marca "Sem segunda conferência".
Sucesso: dado um lote sem nenhuma contribuição, quando quem abriu fecha, então fecha do mesmo modo.
Falha: dado um lote em que João também registrou, quando Rosa tenta fechar direto, então o banco recusa, e a marca não existe.

### DIZ-004-R09: O histórico conta tudo

O histórico do lote mostra quem pediu a conferência, cada aprovação, cada aprovação que caiu, cada indicação com quem indicou e o motivo, e quem fechou, com a hora.

Quem faz: Pastoral do Dízimo, Pároco, Tesouraria e Administração leem. A Secretaria lê o dos próprios lotes, com a chave ligada.
Quem não pode: os demais papéis. Ninguém altera nem apaga.
Sucesso: dado um lote fechado com uma indicação, quando a Tesouraria abre o histórico, então vê quem indicou, quem foi indicado e o motivo.
Falha: dado qualquer usuário, quando ele tenta apagar ou mudar uma aprovação pela API, então o banco recusa.

### DIZ-004-R10: Corrigir depois de fechado pede outra pessoa

Com o lote fechado, corrigir ou estornar vira um **pedido**, com o motivo. A contribuição e o total só mudam quando outra pessoa aprova. Ela também pode recusar, com o motivo. O lote não reabre, e o recibo de entrega do dinheiro não muda, como hoje.

Quem faz: a Pastoral do Dízimo pede, e a Secretaria também, com a chave ligada e nos próprios lotes. Aprova ou recusa outra pessoa da Pastoral, o Pároco ou a Administração.
Quem não pode: quem pediu não aprova o próprio pedido. A Tesouraria e o Conselho não pedem nem aprovam.
Sucesso: dado um lote fechado com R$ 60,00 que deviam ser R$ 50,00, quando João pede a correção e Rosa aprova, então o registro muda, e o histórico mostra os dois nomes e o motivo.
Falha: dado o pedido de João ainda sem aprovação, quando alguém abre o lote, então o total é o antigo, com o aviso "1 correção esperando aprovação".
Falha: dado o pedido de João, quando ele mesmo tenta aprovar pela API, então o banco recusa.
Falha: dado um lote fechado, quando alguém tenta estornar direto pela API, sem pedido, então o banco recusa.
Falha: dado um registro com pedido em espera, quando alguém pede outra correção dele, então a tela mostra o pedido que já existe.

## Decisões técnicas

- **A regra mora no banco**, no fechamento. A tela só mostra o que falta. Sem isso, a API contornaria a conferência.
- **Quem trabalhou** sai da autoria que o banco já carimba em cada contribuição, no registro e no estorno. É a mesma informação do `audit_log`, sem precisar ler a auditoria no fechamento.
- **Cada aprovação vale para uma versão do lote.** O fechamento já trava o lote antes de somar; a conferência usa a mesma trava.
- **O contado passa a existir com o lote aberto.** Hoje uma restrição do banco proíbe, e a migration precisa mudá-la.
- **Migration nova**, com RLS, índices e auditoria no mesmo arquivo. Exige revisão dedicada.
- **Lotes que estiverem abertos no dia da publicação** seguem a regra nova ao fechar.
- **Impacto na DIZ-002:** o lote em conferência conta como aberto no aviso do R03. A marca "Sem segunda conferência" aparece na lista de lotes da prestação de contas.
- **Interface** pela skill `design-paroquia`.

## Pontos de teste (interfaces onde o comportamento será verificado)

| Onde                                          | O que verifica                                                                                                             | Requisitos |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ---------- |
| Unidade, `dominio/`                           | Quem falta aprovar, frases da mesa, histórico                                                                              | R02 a R09  |
| Integração, `tests/rls/`, uma conta por papel | Quem fecha, aprova e indica; aprovação que cai; fechamento durante registro; nada se altera por fora                       | R01 a R10  |
| E2E, a mesa com logins diferentes             | Plantão inteiro: registrar em dois computadores, pedir, aprovar, mudar, aprovar de novo, indicar, fechar e corrigir depois | R01 a R10  |

Os testes de hoje usam o mesmo login nos dois computadores. Será preciso mais uma conta fictícia da Pastoral.

## Perguntas em aberto (a SPEC não é aprovada enquanto houver alguma que bloqueie)

Nenhuma bloqueia a construção.

| #   | Pergunta                                                      | Bloqueia? | Se ninguém responder |
| --- | ------------------------------------------------------------- | --------- | -------------------- |
| 1   | O Pároco e a Administração podem ser indicados para conferir? | Não       | Podem                |

## Aprovação e histórico

| Data       | Quem                   | Mudança ou decisão                                                                                                                         |
| ---------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| 30/12/2026 | Vini Peixoto, PO       | Só quem abriu fecha, e só depois da aprovação de todos os que trabalharam no lote                                                          |
| 30/12/2026 | Vini Peixoto, PO       | Na ausência de alguém, o Pároco, a Administração ou quem abriu indica uma segunda pessoa, sempre                                           |
| 30/12/2026 | Vini Peixoto, PO       | Lote de uma pessoa só fecha sem aprovação, com marca. Confere-se registro e dinheiro contado. Qualquer mudança derruba todas as aprovações |
| 30/12/2026 | Vini Peixoto, PO       | Depois de fechado, correção ou estorno só vale com a aprovação de outra pessoa (R10)                                                       |
| 30/12/2026 | Claude, a pedido do PO | Primeira versão, em rascunho. Do R06, é proposta que só o Pároco ou a Administração troque quem fecha                                      |
| 30/12/2026 | Vini Peixoto, PO       | SPEC aprovada                                                                                                                              |
| 30/12/2026 | Vini Peixoto, PO       | Se o fechamento passa à única pessoa que registrou, e quem abriu não registrou nada, ela fecha sozinha, com a marca do R08                 |
| 30/12/2026 | Vini Peixoto, PO       | Quem já aprovou e depois é indicado no lugar de outra pessoa não aprova de novo: a aprovação vale pelos dois                               |
| 30/12/2026 | Vini Peixoto, PO       | Depois da passagem (R06), quem fecha é quem indica conferente (R05), e não mais quem abriu                                                 |
