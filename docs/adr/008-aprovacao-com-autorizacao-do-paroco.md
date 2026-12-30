# 008. A administração aprova papel com a autorização do pároco

- **Data:** 30/12/2026
- **Situação:** aceita
- **Decidido por:** administração do sistema

## Contexto

A regra 6.1.6 do PRD diz que a administração pede o papel e o pároco aprova. Ela é a segregação de função da Fase 0, contra o risco R9 (disputa usando o sistema como prova). Na prática, o pároco autoriza por telefone ou depois da missa e nem sempre entra no sistema, e a pessoa nova fica sem acesso.

## Decisão

A administração pode aprovar no lugar dele, desde que registre **o dia** em que ele autorizou e **como**. Os dois são obrigatórios. Pedir a aprovação dele no sistema continua valendo.

Continuam só com o pároco:

- retirar acesso;
- conceder o papel de pároco;
- aprovar papel para a própria conta da administração.

## O que o registro prova, e o que não prova

`aprovado_por` é a conta da administração, nunca a do pároco. `autorizado_em` e `autorizacao` guardam o que ela **declarou**. Não há confirmação dele, então a prova é mais fraca que a da aprovação no sistema.

O que compensa: a declaração não pode ser alterada depois, vai para o `audit_log`, que o Conselho Econômico lê, e aparece na ficha da pessoa, onde o pároco a vê e pode retirar o acesso.

## Como está imposto

No banco, na migration `0013`. A função `aprovar_com_autorizacao()` é o único caminho: a policy de alteração de `usuario_papel` continua só do pároco, e um gatilho recusa a autorização escrita direto na tabela.
