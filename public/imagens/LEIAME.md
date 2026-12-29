# Imagens estáticas

Aqui ficam só imagens **da aplicação** — fotografia do login, marca, ícones.
Documento digitalizado, foto de pessoa e comprovante **não entram aqui**: são dado
pessoal, vão para bucket privado do Supabase Storage, sempre por URL assinada.

## igreja.webp

Fotografia da fachada, usada na tela de login. Extraída do estado do canvas em
`docs/Design system em escopo/.image-slots.state.json` (slot `igreja`).

**Atual: 848 × 1200, WebP, 131 KB — serve como referência, é pequena para produção.**

O canvas recomprime o que recebe. Para a tela de login use o **arquivo original**:

| Requisito         | Valor                                           |
| ----------------- | ----------------------------------------------- |
| Lado maior        | ≥ 2400 px                                       |
| Formato de origem | JPEG ou PNG (o Next gera AVIF/WebP no build)    |
| Enquadramento     | fachada centrada, com folga em cima e nos lados |

O motivo da folga: a mesma foto é cortada em duas proporções bem diferentes —
no desktop ocupa 55% da largura por 100% da altura (quase quadrado) e no celular
vira uma faixa de ~30% da altura (bem apaisada). Sem margem, o corte come a fachada.

Uso: `next/image` com `fill` + `object-cover` + `priority` (é o LCP da página).
Sobre ela vai o gradiente `rgba(28,31,38,0) 50% → rgba(28,31,38,0.65) 100%` e o
wordmark "Paróquia São José" em 40px/600 branco, a 48px da base e da esquerda.

## Favicon

**Não vai aqui.** No App Router o lugar é `src/app/`, que ainda não existe:
`favicon.ico`, `icon.png` (512×512) e `apple-icon.png` (180×180). O Next detecta
pelo nome e gera as tags sozinho. Entra no Dia 1, junto do `create-next-app`.

## Marca

`logo.svg` para a coluna direita do login e o topo do menu. SVG de preferência —
o menu tem 280px fixos e o logo aparece em tamanho pequeno.

Note que `paroquia.logo_url` existe no schema: a marca é configurável por banco.
Na Fase 0 o arquivo estático aqui basta; quem for implementar a tela de
configuração da paróquia depois deve preferir o valor do banco quando houver.
