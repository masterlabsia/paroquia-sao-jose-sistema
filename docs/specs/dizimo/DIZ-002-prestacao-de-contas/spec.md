# DIZ-002: Prestação de contas do dízimo

Situação: aprovada | Frente: Dízimo | PO: Vini Peixoto | Solicitante: Pastoral do Dízimo | Risco: alto

O risco é alto porque a entrega mostra dinheiro, separa por papel quem vê o quê, tem migration e altera `lib/db/admin`.

Origem: SDD 001 (`docs/sdd/001-dizimo.md`, fora do Git), etapa 5, itens M27, M28, M31 e M36 e o recibo R4. A divisão da etapa 5 está na [DIZ-001](../DIZ-001-aniversarios-e-cartoes/spec.md).

## Problema e objetivo

Hoje a Pastoral copia o resumo de cada missa num caderno, fotografa e manda no grupo. O resumo do mês, para o pároco, é somado à mão. O sistema já tem cada lote somado e fechado, mas não junta os lotes de um fim de semana nem de um mês.

O objetivo é que ninguém some nada: quem presta contas escolhe o período, vê o total e imprime ou copia um extrato sem nome de ninguém.

## Como saberemos que funcionou

- A Pastoral passa um mês sem copiar resumo no caderno e sem mandar foto no grupo.
- O total do mês que o Pároco vê é igual à soma dos extratos dos lotes daquele mês.

## Fora do escopo

- Conciliação com o extrato do banco (SDD, seção 9). Falta um extrato real para desenhar a leitura.
- Enviar mensagem pelo sistema: o texto é copiado, e a pessoa cola no grupo.
- Gráfico, comparação entre meses, meta e percentual de contribuintes.
- Lançar o dízimo no módulo Financeiro.

## Requisitos

A soma é sempre a dos **lotes com data no período**, sem as contribuições estornadas. A competência não entra na conta: quem devolve em janeiro o dízimo de dezembro soma em janeiro.

### DIZ-002-R01: Total do período

Em `/dizimo/prestacao-de-contas` a pessoa escolhe **fim de semana** ou **mês** e anda para o anterior e o seguinte. A tela mostra o total, o total por forma, a quantidade de contribuições e a lista de lotes do período, cada um com total, situação e link.

Antes de cada forma vem quantas contribuições entraram por ela, como em "10x PIX", inclusive "0x". As quatro somam a quantidade total, sem as estornadas. Quem paga três meses de uma vez conta três. Vale também para os totais do lote, o texto copiado (R05) e os extratos impressos do lote e do período (R04). Extrato emitido antes desta mudança fica sem a quantidade.

Quem faz: Pastoral do Dízimo, Pároco, Tesouraria e Administração.
Quem não pode: Secretaria, com ou sem a chave, porque não vê os lotes dos outros. Conselho Econômico, que tem o R06. Os demais papéis não entram no módulo.
Sucesso: dado janeiro com um lote de R$ 300,00 e outro de R$ 200,00, quando o Pároco abre o mês, então vê R$ 500,00 e os dois lotes.
Sucesso: dada uma contribuição de R$ 50,00 estornada num lote já fechado, quando a Tesouraria abre o mês, então o total já vem sem os R$ 50,00.
Falha: dado um período inválido no endereço, quando a página abre, então ela mostra o período atual.
Falha: dado um usuário da Secretaria com a chave ligada, quando ele abre o endereço direto, então recebe "não encontrado".

### DIZ-002-R02: O fim de semana inclui a Secretaria e o PIX

O fim de semana vai de **segunda a domingo** e soma todos os lotes com data nesses dias. A tela separa os três tipos: missas, Secretaria e PIX direto. Missa em dia de semana, como a de Natal, entra como as outras.

O que a Secretaria recebeu fica no **dia em que ela recebeu**, e não no domingo em que a Pastoral conta (R08).

Quem faz: os mesmos do R01.
Quem não pode: os mesmos do R01.
Sucesso: dados lotes da Secretaria na quarta, 30/12/2026, de PIX direto na sexta, 01/01/2027, e da missa de domingo, 03/01/2027, quando a Pastoral abre aquele fim de semana, então o total soma os três.
Sucesso: dado o mesmo lote de quarta, 30/12, contado no domingo, 03/01, quando o Pároco abre dezembro, então o valor está em dezembro, e não em janeiro.
Falha: dado um lote da Secretaria na segunda, 04/01/2027, quando a Pastoral abre o fim de semana do dia 03/01, então ele não entra, e aparece no seguinte.

### DIZ-002-R03: Avisar o que ainda pode mudar

Se houver lote aberto no período, a tela e o extrato dizem quantos são e que os valores podem mudar. Lote com diferença aparece com a palavra "Divergente", na lista.

Quem faz: os mesmos do R01.
Quem não pode: os mesmos do R01.
Sucesso: dado um domingo com o lote das 18h ainda aberto, quando a Pastoral abre o fim de semana, então lê "1 lote ainda aberto: os valores podem mudar".
Falha: dado que todos os lotes estão fechados, quando a página abre, então o aviso não existe.

### DIZ-002-R04: Imprimir o extrato do período

"Imprimir extrato" emite o recibo do período, numerado e registrado, em bobina ou A4. Quem quiser PDF escolhe "Salvar como PDF" na janela de impressão. O extrato não tem nome nem código de dizimista.

O conteúdo fica guardado como saiu. Se algo mudar depois, o extrato antigo não muda, e um novo extrato do mesmo período tem número próprio.

Quem faz: Pastoral do Dízimo, Tesouraria, Pároco e Administração.
Quem não pode: Secretaria e Conselho Econômico, na tela e no banco.
Sucesso: dado o fim de semana com três lotes, quando a Tesouraria imprime, então sai um recibo com número, período, quantidade de lotes, total por forma e total.
Falha: dado um extrato emitido e uma contribuição estornada depois, quando alguém reabre aquele extrato, então ele mostra os valores do dia em que saiu.
Falha: dado um usuário da Secretaria, quando ele pede o extrato do período direto pela API, então o banco recusa.

### DIZ-002-R05: Copiar o extrato para o grupo

"Copiar extrato", no lote, no fim de semana e no mês, copia um texto pronto para colar: período, total por forma, quantidade e total. Sem nome, código, telefone ou nome da equipe. Copiar não emite recibo.

Quem faz: Pastoral do Dízimo, Tesouraria, Pároco e Administração.
Quem não pode: Conselho Econômico. A Secretaria, com a chave ligada, copia só o extrato dos próprios lotes.
Sucesso: dado o lote da missa de domingo, 9h, com R$ 300,00, quando o agente aperta "Copiar extrato", então a tela diz "Extrato copiado", e o texto traz a missa, as formas e o total.
Falha: dado um lote com a contribuição de Rosa, quando o texto é copiado, então o nome e o código dela não estão nele.
Falha: dado que o navegador não deixa copiar, quando a pessoa aperta, então o texto aparece na tela, para ser copiado à mão.

### DIZ-002-R06: Resumo do Conselho Econômico

O Conselho abre `/dizimo`, hoje "em construção", e vê os meses do ano escolhido, cada um com o total e a quantidade de contribuintes. Nada mais: sem lote, forma, nome ou código. O total do mês é o mesmo que o Pároco vê no R01.

O total aparece sempre. A quantidade só aparece a partir de **5 contribuintes**; abaixo disso, a tela diz "menos de 5", e o número exato não sai do servidor.

Quem faz: Conselho Econômico.
Quem não pode: os demais papéis usam o R01. Cantina e Ação Social não entram no módulo.
Sucesso: dado um lote de janeiro de 2027 com uma contribuição de competência dezembro de 2026, quando o Conselho abre 2027, então o valor está em janeiro, como na tela do Pároco.
Sucesso: dado que o Conselho abriu o resumo, quando se consulta a auditoria, então a consulta está registrada com o nome de quem abriu.
Falha: dado um mês com 3 contribuintes, quando o Conselho abre o ano, então vê o total e "menos de 5", e não o número 3.
Falha: dado um usuário do Conselho, quando ele consulta lotes ou contribuições direto pela API, então a resposta volta vazia.
Falha: dada uma contribuição registrada, quando o Conselho lê a auditoria, então vê a ação, a data, o autor e os campos que mudaram, sem valor, forma, lote nem dizimista ([ADR 009](../../../adr/009-auditoria-do-conselho-sem-valores.md)).
Falha: dado um mês sem lote, quando o Conselho abre o ano, então o mês não aparece como zero, e sim como "sem lotes".

### DIZ-002-R07: Total do mês na entrada do Dízimo

`/dizimo` mostra o total do mês atual, com link para a prestação de contas do mês.

Quem faz: os mesmos do R01.
Quem não pode: os mesmos do R01.
Sucesso: dado que o mês soma R$ 500,00, quando a Pastoral abre `/dizimo`, então lê "Total de janeiro" e "R$ 500,00", e chega ao R01 pelo link.
Falha: dado um usuário da Secretaria com a chave ligada, quando ele abre `/dizimo`, então não há total do mês, nem um total parcial só com os lotes dele.

### DIZ-002-R08: Contar no domingo o que a Secretaria recebeu na semana

A Secretaria recebe de segunda a sábado, e a Pastoral conta tudo no domingo. Cada dia em que houve recebimento vira **um lote com a data daquele dia**, aberto pela Pastoral a partir do papel, com o nome de quem recebeu.

Na tela do fim de semana, a Pastoral vê os dias de segunda a sábado e, em cada um, o lote da Secretaria ou "nenhum lote", com "Abrir lote deste dia". O link já leva a origem e a data. É informação, não cobrança: um dia pode ficar sem lote porque ninguém contribuiu.

A Secretaria guarda **um envelope por dia**, com a data, quem recebeu e a lista de nomes, valores e formas. O dinheiro é contado por dia, porque cada lote só fecha com o próprio dinheiro contado. A diferença, se houver, aparece no dia certo.

Quem faz: Pastoral do Dízimo abre os lotes. Pároco, Tesouraria e Administração veem os dias, sem o link.
Quem não pode: Secretaria e Conselho Econômico não abrem esta tela. Com a chave ligada, a Secretaria continua registrando os próprios lotes em `/dizimo/lotes`, e o dia já aparece com lote para a Pastoral.
Sucesso: dado que a Secretaria recebeu na terça e na quinta, quando a Pastoral abre os dois lotes no domingo, registra e conta, então cada um fecha com a data do seu dia, e o fim de semana soma os dois.
Sucesso: dado que faltou R$ 10,00 no dinheiro de quinta, quando a Pastoral fecha com justificativa, então só o lote de quinta fica "Divergente".
Falha: dado que já existe lote da Secretaria na terça, quando alguém vai abrir outro com a mesma data, então a tela avisa e oferece entrar no que existe. Abrir outro continua possível, depois de confirmar.
Falha: dada uma data futura, quando a Pastoral tenta abrir o lote, então a tela aponta a data e nada é gravado.

## Decisões técnicas

- **O R08 não precisa de migration.** O banco já aceita lote da Secretaria com data passada, `recebido_por` e registro feito pela Pastoral. Ele só impede lote repetido em missa, por isso o aviso do R08 é da tela. Não vira trava: com a chave ligada, duas pessoas da Secretaria podem ter, cada uma, o próprio lote no mesmo dia.
- **Abrir lote com data preenchida pelo endereço** também é pedido no R12 da DIZ-001 (issue #14). Quem vier depois reaproveita.

- **O que já existe e será reaproveitado:** `resumo_dos_lotes` (`0009`), `emitir_recibo` com o modelo `extrato_periodo` e a permissão dele em `pode_recibo` (`0008`), e a folha impressa do período. Falta a tela que pede. A action `emitir-recibo.ts` hoje recusa esse modelo.
- **Caminho A em tudo, menos no R06.**
- **O R06 corrige uma consulta que já existe.** `adminQuery_resumoDizimo` agrupa por competência, e a decisão de 29/12/2026 é somar pela data do lote. O papel `app_admin` ainda não lê `lote_lancamento`: é preciso uma migration com a policy e a permissão de leitura. As duas coisas exigem revisão dedicada.
- **Total por forma e quantidade saem do banco.** A API corta em mil linhas, e somar na tela perderia valor sem dar erro.
- **O texto do R05 nasce em `dominio/`**, puro, a partir só dos totais. A função não recebe nome, então não tem como vazar.
- **Interface** pela skill `design-paroquia`.

## Pontos de teste (interfaces onde o comportamento será verificado)

| Onde                                                   | O que verifica                                                                                                               | Requisitos         |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| Unidade, `dominio/`                                    | Semana de segunda a domingo, virada do ano, período do endereço, texto copiado                                               | R01, R02, R05      |
| Integração, `tests/rls/`, uma conta por papel          | Quem emite o extrato, estorno fora da soma, Conselho por data do lote, igual ao total do Pároco e sem quantidade abaixo de 5 | R01, R02, R04, R06 |
| E2E, `/dizimo`, `/dizimo/prestacao-de-contas` e a mesa | O que cada papel vê, imprimir, copiar, avisos                                                                                | R01 a R08          |

Testes usam só pessoas fictícias. A base real nunca entra em teste nem em seed.

## Perguntas em aberto (a SPEC não é aprovada enquanto houver alguma que bloqueie)

Nenhuma bloqueia a construção.

| #   | Pergunta                                            | Bloqueia? | Se ninguém responder                                |
| --- | --------------------------------------------------- | --------- | --------------------------------------------------- |
| 1   | O Conselho vê o mês atual, ainda incompleto?        | Não       | Vê, com o aviso "mês em andamento"                  |
| 2   | De segunda a sexta, qual fim de semana a tela abre? | Não       | O último que terminou. De sábado em diante, o atual |

## Aprovação e histórico

| Data       | Quem                     | Mudança ou decisão                                                                                                                                       |
| ---------- | ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 29/12/2026 | Responsável pelo projeto | O Conselho vê o mesmo total do mês que o Pároco, pela soma dos lotes (registrado na DIZ-001)                                                             |
| 30/12/2026 | Claude, a pedido do PO   | Primeira versão, em rascunho                                                                                                                             |
| 30/12/2026 | Vini Peixoto, PO         | O que a Secretaria recebe na semana entra em lotes com a data do dia do recebimento, contados pela Pastoral no domingo (R02 e R08)                       |
| 30/12/2026 | Vini Peixoto, PO         | O Conselho vê o total sempre, e a quantidade só a partir de 5 contribuintes (R06)                                                                        |
| 30/12/2026 | Vini Peixoto, PO         | A Secretaria guarda um envelope por dia, com a lista do que recebeu (R08)                                                                                |
| 30/12/2026 | Vini Peixoto, PO         | SPEC aprovada                                                                                                                                            |
| 30/12/2026 | Vini Peixoto, PO         | "Divergente" é a situação do lote quando fechou. Correção aprovada depois não a muda (R03)                                                               |
| 30/12/2026 | Vini Peixoto, PO         | O aviso de lote no mesmo dia (R08) vale para os lotes que a pessoa enxerga. A Secretaria, com a chave ligada, não é avisada do lote que a Pastoral abriu |
| 30/12/2026 | Vini Peixoto, PO         | Entrada do Dízimo redesenhada no Claude Design: o total ganha bloco próprio, com link "Ver prestação de contas" (R07)                                    |
| 31/12/2026 | Vini Peixoto, PO         | Quantidade de contribuições antes de cada forma de pagamento, na tela e nos extratos (R01, R04 e R05)                                                    |
| 31/12/2026 | Vini Peixoto, PO         | O Conselho lê a auditoria do Dízimo sem os valores, e o registro continua inteiro para o Pároco e a Administração (R06, #51)                             |
