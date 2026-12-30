# Documentos de domínio

Contexto único: um glossário e uma pasta de decisões para o projeto inteiro.

## Leia antes de explorar o código

- **`docs/GLOSSARY.md`**: o vocabulário do projeto.
- **`docs/adr/`**: as decisões que tocam a área em que você vai mexer.

**O glossário fica em `docs/GLOSSARY.md`, não na raiz.** Quando uma skill disser `GLOSSARY.md`, leia e edite esse arquivo. Não crie `GLOSSARY.md` nem `GLOSSARY-MAP.md` na raiz.

Se algum deles não existir, siga em frente sem avisar nem propor a criação. A `/domain-modeling` cria quando um termo ou uma decisão se resolve.

## Decisões anteriores à pasta `docs/adr/`

As ADRs 001 a 006 estão em `docs/system-design-paroquia-sao-jose.md`, e a 007 em `docs/plano-fase-0.md` (§3.8). Esses arquivos ficam fora do Git e podem faltar no seu clone. A numeração em `docs/adr/` começa em `0008`, para não repetir número.

Se dois documentos discordarem, vale a precedência descrita no `CLAUDE.md`.

## Estrutura

```
/
├── CLAUDE.md
├── docs/
│   ├── GLOSSARY.md
│   ├── adr/       ← 0008-titulo-da-decisao.md
│   ├── agents/    ← esta configuração
│   └── specs/     ← <frente>/<ID>-<feature>/spec.md
└── src/
```

## Use as palavras do glossário

Ao nomear um conceito em título de issue, teste, código ou tela, use o termo do glossário e respeite a coluna "Não confundir com".

Se o conceito não estiver lá, ou você está inventando uma palavra que o projeto não usa, ou há uma lacuna real: anote para a `/domain-modeling`.

## Aponte conflito com ADR

Se a sua proposta contraria uma decisão registrada, diga isso em vez de passar por cima:

> _Contraria a ADR 007 (um repositório, um deployable), mas vale reabrir porque…_
