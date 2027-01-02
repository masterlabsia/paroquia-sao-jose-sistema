# 009. O Conselho vê a auditoria sem os valores do Dízimo

- **Data:** 31/12/2026
- **Situação:** aceita
- **Decidido por:** Vini Peixoto, PO

## Contexto

O PRD dá ao Conselho Econômico leitura irrestrita da auditoria. A DIZ-002 (R06) diz que ele vê só o total de cada mês e que não vê lote nem forma. As duas regras se contradiziam: cada contribuição registrada deixa na auditoria valor, forma, lote e o identificador do dizimista, e o lote deixa o dinheiro contado.

## Decisão

O registro continua inteiro, porque serve de prova. Muda só o que o Conselho lê:

- **Acesso, sessão, conta e dados da paróquia:** lê tudo, como antes.
- **Todo o resto:** lê que houve a ação, quando, por quem e quais campos mudaram, sem nenhum valor.

Pároco e Administração continuam lendo tudo, também quando a mesma conta tem o papel do Conselho.

## Consequências

- O Conselho perde a leitura irrestrita do PRD. Ele ainda percebe um registro estornado ou apagado, mas, para conferir o valor, precisa pedir ao Pároco ou à Administração.
- Contar as linhas dá uma ideia de quantas contribuições houve num dia. Foi aceito.
- Tabela nova nasce fechada para o Conselho. O módulo Financeiro, que ele pode ler, precisará entrar na lista aberta.

## Como está imposto

No banco, na migration `0024`: a policy de leitura do `audit_log` só entrega ao Conselho a lista aberta, e a função `auditoria_do_conselho()` entrega todos os registros, sem os valores dos demais. A tela de auditoria do Conselho, quando existir, usa essa função.
