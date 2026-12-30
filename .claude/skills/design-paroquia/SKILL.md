---
name: design-paroquia
description: Convenção visual e de componentes do sistema da Paróquia São José (design system v3). Use SEMPRE que for criar, alterar ou revisar qualquer interface deste repositório — componente em src/componentes, tela em src/app, UI de módulo em cliente/ui, tabela, formulário, card, indicador, gráfico, menu, modal, cor, espaçamento ou tipografia — e quando o pedido for "repaginar", "aplicar o design novo", "deixar bonito" ou "seguir o padrão". Traz os tokens, a anatomia de cada componente, as regras de domínio que a tela não pode quebrar e um verificador automático.
---

# Design system v3 da Paróquia São José

Painel de trabalho sóbrio: fundo neutro, cartões brancos com borda fina, uma cor de ação, número em destaque e detalhe em cinza. A hierarquia vem de **tamanho, peso e tom de cinza**, não de cor nem de enfeite.

## Antes de escrever qualquer coisa

1. Confira se `src/app/globals.css` já tem `--color-azul-sobre`. **Se não tiver, a base ainda é a v2**: siga `referencias/repaginar.md` a partir da etapa 1. Componente v3 sobre token v2 sai errado sem dar erro.
2. Procure em `src/componentes/` antes de criar. Primitivo existente ganha variante, não irmão.
3. Tela: escolha o padrão em `referencias/telas.md`. Componente: leia a seção dele em `referencias/componentes.md`.

| Arquivo                      | Quando ler                                                                    |
| ---------------------------- | ----------------------------------------------------------------------------- |
| `referencias/tokens.css`     | Mudar cor, tamanho, raio ou sombra. É a fonte dos valores                     |
| `referencias/componentes.md` | Criar ou alterar um componente                                                |
| `referencias/telas.md`       | Montar ou repaginar uma tela: lista, ficha, painel, formulário, dado sensível |
| `referencias/repaginar.md`   | Migrar o que existe da v2 para a v3                                           |

## Precedência

Esta skill supera `docs/Design system em escopo/` em **aparência**: cor, escala, raio, sombra, tema escuro, casca e indicadores. O documento antigo continua valendo em **domínio e conteúdo**: vocabulário, regras da seção 5, mapa de telas, glossário e textos. Onde os dois falam da mesma aparência, vale a skill.

## As dez regras

1. **Só token.** Nada de hex, `rgb()`, `rounded-[10px]`, `text-[13px]` nem paleta do Tailwind (`bg-gray-100`) em `.tsx`. Falta um token? Ele entra em `globals.css` e em `referencias/tokens.css`, nos dois temas, no mesmo commit.
2. **Azul é ação.** Botão primário, link, foco, item ativo e série principal de gráfico. Não decora.
3. **Verde, âmbar e vermelho são status**, sempre com a palavra ao lado. Nunca em botão comum, título ou ícone decorativo.
4. **Nada abaixo de 13px** (`text-micro`), nos dois temas.
5. **Alvo de 44px**, 48px em toque. O visual pode ser mais baixo; a área clicável, não.
6. **Todo botão tem texto.** Ícone acompanha o texto, nunca o substitui. Duas exceções, com o nome em `sr-only`: fechar modal e o menu lateral (recolher e recolhido).
7. **Rótulo sempre visível** acima do campo. Placeholder não é rótulo.
8. **Nada essencial só no hover.** Tooltip complementa; quem não passa o mouse não pode perder informação.
9. **Uma ação primária por tela.** As demais são secundárias ou discretas.
10. **Os dois temas, sempre.** Tema troca pelo token, por isso `dark:` em `.tsx` é sinal de token faltando.

Também proibidos: gradiente (exceto o da foto do login e as formas do menu), blur (exceto o vidro do menu, pela classe `.vidro`), animação decorativa, modal dentro de modal, zebra e grade vertical em tabela, CAIXA ALTA em título, botão ou menu.

**Por que não mais denso:** o PRD descreve um público de proficiência digital majoritariamente baixa e pede "clareza sobre densidade". Se uma tela parecer vazia, a resposta é mostrar menos coisa por vez, não diminuir a letra.

## Convenção de componente

**Onde mora**

| O que é                                  | Onde                                                                                    |
| ---------------------------------------- | --------------------------------------------------------------------------------------- |
| Primitivo sem conhecimento de negócio    | `src/componentes/<nome>.tsx`                                                            |
| Radix/shadcn (Dialog, Select, Popover)   | `src/componentes/ui/`, só quando há peso de acessibilidade                              |
| Conhece um domínio (ex.: lote de dízimo) | `src/modules/<dominio>/cliente/ui/`                                                     |
| Página                                   | `src/app/(app)/…/page.tsx`: autoriza, busca e compõe. Sem estilo próprio além de layout |

Sobe para `src/componentes/` quando o **segundo** módulo precisar, não antes. As seis regras de dependência do CLAUDE.md continuam valendo e o lint as cobra.

**Como se escreve**

```tsx
import type { ComponentProps } from 'react'

import { cn } from '@/lib/utils'

type Tom = 'neutro' | 'atencao'

const TONS: Record<Tom, string> = {
  neutro: 'border-linha bg-superficie',
  atencao: 'border-ambar bg-ambar-fraco',
}

export interface CartaoProps extends ComponentProps<'section'> {
  tom?: Tom
}

export function Cartao({ tom = 'neutro', className, ...props }: CartaoProps) {
  return (
    <section
      className={cn('rounded-cartao border shadow-cartao', TONS[tom], className)}
      {...props}
    />
  )
}
```

- Nome, prop, variante e comentário em português. Arquivo em kebab-case, componente em PascalCase, export nomeado.
- Variante em `Record<Variante, string>` com classes literais. Classe montada por interpolação (`bg-${tom}`) não é gerada pelo Tailwind.
- Padrão que aparece em duas telas vira peça ou variante. Não copie classe de uma página para outra.
- Estende as props nativas, repassa `...props` e aceita `className` **por último** no `cn`.
- Server Component por padrão. `'use client'` só com estado, efeito ou evento, e na menor folha possível.
- Callback é `aoFazer` (`aoSair`, `aoFechar`). Booleano é adjetivo (`pendente`, `bloqueado`).
- Comentário explica o porquê de uma restrição, não o que a classe faz.

**Tipografia.** Source Sans 3 em tudo e IBM Plex Mono só em código e coordenada, como já está no `layout.tsx`. Não troque nem acrescente fonte.

**Quatro estados.** Todo componente que mostra dado define: carregando, vazio, erro e cheio. Vazio diz o que é a tela e oferece a primeira ação; "Nenhum registro" não serve.

## Domínio que a tela não pode quebrar

- Não existe "excluir" em contribuição, lançamento, sacramento ou entrega. É **estornar** ou **cancelar**, com justificativa e botão de perigo.
- Família beneficiária e entrega de cesta abrem com faixa âmbar fixa, que não dá para dispensar. Dado que gera `select_sensivel` abre sob demanda (`telas.md`, padrão 5).
- Valor: `R$` em cinza, duas casas, à direita, `tabular-nums`. Negativo com sinal e vermelho, nunca entre parênteses.
- Coordenada é sempre `L. 12 · Fl. 47 · N. 203`, em `font-mono`, e copia ao clicar.
- Status usa o vocabulário fechado de `src/componentes/pilula.tsx`. Palavra nova é decisão de domínio, não de tela.
- Uma palavra por conceito: dizimista, competência, lote, folha, dossiê, coordenada, estorno, ficha, cesta.

## Antes de dizer que terminou

```bash
node .claude/skills/design-paroquia/scripts/verificar.mjs [arquivos]   # padrões proibidos e contraste
npm run lint && npm run typecheck
npm run test:e2e                                                        # se mexeu em casca, login ou rota
```

Depois **olhe a tela** nos dois temas, em 1280px e em 390px de largura, e percorra com Tab. O verificador não enxerga layout quebrado.
