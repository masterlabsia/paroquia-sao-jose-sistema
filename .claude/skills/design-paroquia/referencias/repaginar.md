# Repaginar: da v2 para a v3

> **Feito em 29/12/2026**, etapas 1 a 5. Este arquivo fica como registro do porquê de cada mudança; componente novo não precisa dele.

Uma etapa por commit. Cada uma termina com a aplicação funcionando.

## Etapa 1: base

Os dois itens vão juntos. Fora de ordem, a tela muda de um jeito que parece bug de componente.

**1a. `src/lib/utils.ts`.** O `tailwind-merge` não conhece os tokens de texto: trata `text-rotulo` como cor e o **descarta** quando aparece `text-white` depois. Na v2 isso já tira o tamanho do texto do `Botao`.

```ts
import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// Token novo de texto ou raio entra aqui também.
const juntar = extendTailwindMerge({
  extend: {
    theme: {
      text: ['heroi', 'titulo', 'seccao', 'subtitulo', 'corpo', 'apoio', 'rotulo', 'micro'],
      radius: ['cartao', 'campo', 'pilula'],
      shadow: ['cartao', 'painel'],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return juntar(clsx(inputs))
}
```

Cubra com teste em `tests/unit/`: `cn('text-rotulo', 'text-azul-sobre')` mantém as duas classes.

**1b. `src/app/globals.css`.** Troque o `@theme` por `tokens.css` e o `.dark` logo depois. Então:

- Remova `color-scheme: light only` e o comentário que proíbe sombra e dark mode.
- Mantenha foco visível, alvo de 44/48px e `prefers-reduced-motion`.
- Os `--spacing-1` a `--spacing-8` **saem**. Eles sobrescreviam só parte da escala: `p-8` dava 80px e `p-9`, 36px.

Sem os `--spacing-*`, estas classes mudam de tamanho; revise cada uso:

| Classe | v2   | v3   |
| ------ | ---- | ---- |
| `*-5`  | 24px | 20px |
| `*-6`  | 32px | 24px |
| `*-7`  | 56px | 28px |
| `*-8`  | 80px | 32px |

A ponte para o shadcn, no fim do `@theme`, corrige outro defeito da v2: `bg-popover`, `bg-muted` e afins não existiam, e Dialog, Select e Popover ficavam sem fundo.

As fontes não mudam: `src/app/layout.tsx` fica como está.

## Etapa 2: primitivos

`botao`, `campo`, `pilula`, `faixa` e depois `ui/*`, seguindo `componentes.md`. Os marcados **[criar]** não entram aqui: nascem com a primeira tela que os usar.

- `rounded-[16px]` → `rounded-cartao`, `rounded-[10px]` → `rounded-campo`, `rounded-[8px]` → `rounded-pilula`.
- `text-white` sobre azul → `text-azul-sobre`. Sem isso, o botão fica ilegível no escuro.
- Borda de campo e de botão secundário → `border-linha-forte`.
- `ui/dialog.tsx`: tirar o blur do overlay, usar `p-6`, `shadow-painel` e `max-w-[560px]`; `var(--linha)` não existe, é `border-linha`; o botão de fechar passa a 44px.

## Etapa 3: casca

Menu com ícone e texto, gaveta no celular, conteúdo em 1200px, resposta imediata ao clique (`telas.md`, Navegação). O ícone do módulo entra no manifesto (`modulo.ts`), não em um mapa central: módulo novo não edita arquivo compartilhado. Como `ManifestoModulo` vive em `lib/`, declare ali só o **nome** do ícone, em tipo fechado, e resolva o componente em `src/componentes/icone-modulo.tsx`.

Os testes e2e localizam o menu por `Navegação principal` e os links pelo rótulo exato. Ícone com `aria-hidden="true"`, ou o nome acessível muda.

## Etapa 4: telas

Login, Painel e depois os módulos conforme ganham função, cada um a partir de um padrão de `telas.md`. Tela que ainda é só aviso da Fase 0 recebe cabeçalho de página e estado vazio, nada além: **não invente indicador nem dado de exemplo**.

## Etapa 5: seletor de tema

Claro é o padrão. A escolha fica em cookie, lido no `layout.tsx`, que já entrega `<html class="dark">` do servidor. Com `localStorage` a página pisca em branco. O controle fica no rodapé do menu: uma chave (`role="switch"`) com o nome "Modo escuro".
