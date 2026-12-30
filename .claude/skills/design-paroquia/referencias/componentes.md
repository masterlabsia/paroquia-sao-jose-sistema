# Anatomia dos componentes

Classes são a receita, não sugestão. Espaço usa a escala nativa do Tailwind (`4` = 16px, `5` = 20px, `6` = 24px).
**[existe]** já está em `src/componentes/`; **[criar]** nasce quando a primeira tela precisar.

## Casca

```
┌──────────┬─────────────────────────────┐
│ marca    │ trilha: Financeiro › Lote    │
│ Painel   ├─────────────────────────────┤
│ GRUPO    │ Título da página   [ação]    │
│  item    │ linha de contexto            │
│  item ◄  │ conteúdo, máx. 1200px        │
│ nome·Sair│                              │
└──────────┴─────────────────────────────┘
```

- **Menu [existe]**: painel de vidro (`.vidro`) de 260px, solto 12px da borda, sobre as formas de `.coluna-menu`. As formas não saem da coluna: atrás do conteúdo, o texto cinza perderia contraste. Abaixo de `md` vira gaveta aberta por um botão com o texto "Menu".
- **Recolhido**: 72px, só ícones, por escolha da pessoa e lembrado em cookie. Cada ícone mantém o nome em `sr-only` e o mostra ao lado no foco e no mouse (`Dica`). A gaveta do celular nunca recolhe.
- **Busca**: filtra as telas pelo nome, sem exigir acento, e se limpa ao navegar. O rótulo é `sr-only`: exceção à regra 7, só aqui.
- Grupo: `text-micro text-tinta-sutil`, sem caixa alta, sem clique.
- Item: `min-h-11 rounded-full px-3 gap-2.5 text-apoio`, ícone Lucide de 18px **mais** texto. Hover `bg-vidro-item`. Ativo `bg-vidro-item shadow-item font-medium text-tinta`, ícone em `text-menu-ativo` e `aria-current="page"`.
- Selo de pendência à direita: `bg-ambar-fraco text-ambar`, só quando maior que zero.
- Rodapé: avatar com a inicial, nome e papel (leva a Minha conta), chave "Modo escuro" e "Sair". Recolhido, "Sair" fica embaixo da chave.
- Módulo novo declara `descricao` e `icone` no manifesto; menu, Painel e cabeçalho da tela saem dali.
- **Voltar [existe]**: `Voltar`, acima do cabeçalho em tela de segundo nível. Destino fixo e escrito: "Voltar para Administração".
- **Trilha [criar]**: só com dois níveis ou mais. O último é `text-tinta`, sem link.
- **Conteúdo**: `px-4 py-6 md:px-8`, coluna `max-w-[1200px] mx-auto`.

## Cabeçalho de página [existe]

`h1` em `text-titulo`; abaixo, uma linha em `text-apoio text-tinta-fraca` dizendo o que a tela mostra. Ação primária à direita e, no celular, embaixo em largura total. `mb-6`.

## Botão [existe]

`min-h-11 rounded-campo px-4 text-rotulo gap-2`. Ícone opcional de 16px antes do texto.

| Variante     | Classes                                                              | Uso                         |
| ------------ | -------------------------------------------------------------------- | --------------------------- |
| `primario`   | `bg-azul text-azul-sobre hover:bg-azul-escuro`                       | A ação da tela. Uma só      |
| `secundario` | `border border-linha-forte bg-superficie text-tinta hover:bg-realce` | Apoio, ação de linha        |
| `discreto`   | `text-tinta-fraca hover:bg-realce hover:text-tinta`                  | Cancelar, voltar            |
| `perigo`     | `border border-vermelho text-vermelho hover:bg-vermelho-fraco`       | Estornar, cancelar, revogar |

Texto é verbo mais objeto: "Emitir certidão", nunca "OK" ou "Enviar". Pendente: `disabled`, gerúndio ("Emitindo…"), mesma largura.

Área clicável de 44px é piso. Onde o desenho precisa ser mais baixo (ação dentro de linha de tabela), aumente a área com pseudo-elemento: `relative after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2`. O `min-height` global de `globals.css` precisa ser anulado ali com `min-h-0`.

`type="button"` é o padrão do componente; quem envia formulário declara `type="submit"`.

## Ações de linha [criar]

A principal à vista, em `secundario`. Havendo outras, um botão "Mais ações" abre o menu (Radix Dropdown), com itens de 44px. Ação destrutiva fica por último, em `text-vermelho`, com reticências: "Estornar…" avisa que ainda vem confirmação.

## Cartão [existe]

`rounded-cartao border border-linha bg-superficie shadow-cartao`, `p-5`.
Com cabeçalho: título em `text-subtitulo`, descrição em `text-rotulo font-normal text-tinta-fraca`, ação à direita. Régua `border-b border-linha` só quando o corpo é lista ou tabela. Cartão não entra em cartão: dentro dele, separe com régua.

**Bloco de tela de entrada** (`variante="bloco"`): 16px de raio e borda `linha-bloco`, com o espaço interno por conta de quem usa. `variante="primeiro"` tem a sombra maior e marca o que se olha antes: um por tela. Modelo: `src/app/(app)/dizimo/page.tsx`, com abas para as telas do módulo, que no celular viram botões.

## Indicador [criar]

```
Dízimo da competência          ← text-rotulo text-tinta-fraca
R$ 12.480,00                   ← text-heroi tabular-nums, R$ em tinta-sutil
↓ 8% em relação a novembro     ← text-micro
```

- Grade `grid gap-4 sm:grid-cols-2 xl:grid-cols-4`, no máximo quatro por faixa.
- Variação leva seta **e** texto com a base de comparação. Verde e vermelho dizem bom e ruim, não subir e descer: inadimplência que sobe é vermelha.
- Número sem contexto não entra: diga período ou denominador ("14 de 40 famílias").
- Sem dado: "Sem lançamentos em dezembro", não `R$ 0,00`.
- Se leva a algum lugar, o cartão contém um link com texto ("Ver lançamentos").

## Lista de dados [criar]

`<dl>` de rótulo e valor, para ficha e resumo. `dt` em `text-micro text-tinta-fraca`, `dd` em `text-corpo`.
Em ficha: grade `grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3`, rótulo acima do valor. Em resumo estreito: uma linha por par, valor à direita em `tabular-nums`, régua `border-linha` entre linhas.
Valor ausente é "Não informado", em `text-tinta-sutil`. Nunca um traço solto.

## Título de faixa

Separa grupos de cartões: `h2` em `text-subtitulo` e, na mesma linha, explicação em `text-rotulo font-normal text-tinta-fraca`. `mt-8 mb-3`.

## Abas e alternador [criar]

- **Abas** trocam o conteúdo da página e ficam na URL. Lista com `border-b border-linha`; aba `min-h-11 px-3 text-rotulo text-tinta-fraca`; ativa `text-tinta border-b-2 border-azul`.
- **Alternador** troca o recorte do mesmo conteúdo (Lista × Mês, período). Trilho `bg-rebaixo rounded-campo p-1`; opção `min-h-11 px-3 text-rotulo`; ativa `bg-superficie shadow-cartao text-tinta`. De duas a quatro opções; acima disso é Select.
- Teclado e ARIA: Radix Tabs para abas; `radiogroup` para alternador; quando o recorte mora na URL, links com `aria-current`.

## Campo [existe]

Rótulo `text-rotulo`, entrada `min-h-11 rounded-campo border border-linha-forte bg-superficie px-3 text-corpo`. Ajuda em `text-micro text-tinta-fraca`, começando por exemplo: "Exemplo: 1042". O erro substitui a ajuda, em `text-vermelho` com `role="alert"`, e diz como corrigir.
Bloqueado: `bg-rebaixo`, cadeado e o motivo escrito.
Quando só parte do formulário é opcional, marque "(opcional)" no rótulo em `text-tinta-fraca`; não use asterisco.
O campo recebe qualquer controle como filho e liga sozinho `id`, `aria-describedby` e `aria-invalid`: Select, data e pessoa ganham rótulo, ajuda e erro iguais aos do texto.
Formulário: uma coluna, `gap-5`, `max-w-[560px]`. Duas colunas só para par natural (data e hora).

## Caixa de seleção [existe]

`CaixaSelecao`: a linha inteira é o rótulo e a área de clique. Descrição embaixo, em `text-apoio`; à direita, `complemento` com a pílula ou a frase que explica por que está bloqueada. Caixa bloqueada sem explicação não existe. Nada é salvo no clique: um botão confirma, dizendo o que vai mudar.

## Campos especiais [criar]

- **Data**: digita `dd/mm/aaaa`, com ou sem barras, ou escolhe no calendário em português. O formulário envia `aaaa-mm-dd` em campo oculto. Não use `<input type="date">`: ele segue o idioma do navegador.
- **Competência**: mês por extenso mais ano, com setas "Mês anterior" e "Próximo mês". Envia sempre o **dia 1** (`2026-12-01`). Nunca se confunde com data de pagamento, e o rótulo diz "Competência".
- **Pessoa**: busca por nome sem exigir acento, a partir de 3 letras. Cada opção traz algo que distingue homônimos (ficha ou data de nascimento) e só aparece para quem pode ver. Se não achar, oferece "Cadastrar pessoa": existe uma pessoa só, com vários vínculos.
- **Valor**: `inputMode="decimal"`, `R$` fixo à esquerda, formata ao sair do campo, não enquanto se digita.

## Barra de filtros [criar]

`flex flex-wrap items-center gap-2`, `role="search"` com nome. Ordem: busca, até dois filtros à vista, botão "Filtros" com o resto.

- O botão leva texto e contagem: "Filtros (2)". O painel não fecha a cada escolha e termina com "Limpar filtros".
- Select com mais de oito opções ganha busca por digitação, sem exigir acento.
- Filtro ligado aparece escrito acima da lista. Ninguém deveria achar que um registro sumiu.

## Tabela [criar]

- Dentro de cartão sem padding, com `overflow-x-auto`.
- Cabeçalho `bg-rebaixo text-micro text-tinta-fraca px-4 py-3`, alinhado como a coluna.
- Célula `px-4 py-3 text-corpo`, linha de 56px, `border-t border-linha`, hover `bg-papel`.
- Texto à esquerda; número à direita com `tabular-nums`. Ação na última coluna, em texto.
- Total: `border-t border-linha-forte font-semibold`.
- Lista longa rola dentro do cartão, com cabeçalho e rodapé fixos (`sticky`). `overflow-x` sozinho não segura o cabeçalho: o contêiner precisa de `max-h` e `overflow-auto`.
- Rodapé: contagem e, se houver valor, total.
- Texto longo: `max-w-*` com reticências, e o texto inteiro na ficha. O `title` não serve no celular.
- Segunda informação da célula vai embaixo, em `text-micro text-tinta-fraca`.
- No celular, até três colunas; o resto desce para a segunda linha da célula principal.

## Pílula e cápsula [existe]

- Pílula: `rounded-pilula px-2 py-1 text-micro`, fundo fraco e texto forte da mesma família.
- Cápsula: `font-mono text-micro border border-linha bg-rebaixo rounded-pilula`. Só coordenada, CPF, código de ficha ou lote e nome de arquivo. Valor e data são `font-sans tabular-nums`.

## Barra de proporção [criar]

Para comparar poucas categorias, antes de pensar em gráfico. Rótulo à esquerda, trilho `bg-rebaixo h-2 rounded-pilula`, preenchimento `bg-serie-1`, valor à direita em `font-semibold tabular-nums`. A largura é proporcional ao **maior** valor, e a legenda diz isso.

## Gráfico [criar]

- Título diz a pergunta; descrição diz período e fonte.
- Uma série usa `serie-1`. Duas ou mais seguem a ordem dos tokens, até cinco; o resto vira "Outros".
- Status em gráfico usa verde, âmbar e vermelho só se a categoria **é** o status.
- Só linhas horizontais, em `linha`. Eixo de barra começa no zero.
- Legenda com texto e, com até duas séries, rótulo direto na linha.
- Todo gráfico tem "Ver como tabela" (`<details>`): é o acesso de leitor de tela e de quem quer conferir.
- Rosca só para até quatro partes de um todo, com o total no centro.

## Modal [existe, via Radix]

`max-w-[560px] rounded-cartao bg-superficie shadow-painel p-6`, overlay `bg-black/45` sem blur. Título `text-seccao`. Ações à direita, primária por último; no celular, empilhadas.
Ação irreversível: título nomeia o ato, resumo do registro, justificativa de no mínimo 10 caracteres, botão `perigo`, e não fecha por Esc nem clique fora.

## Ficha lateral [criar, via Radix Dialog]

460px à direita, altura toda, `bg-superficie border-l border-linha shadow-painel`; no celular, tela cheia.
Barra do topo: "3 de 38", Anterior, Próxima e Fechar. Corpo em seções com `text-subtitulo`; ações fixas no rodapé.
Para consulta, não bloqueia a lista (`modal={false}`). Para formulário, bloqueia. Comportamento em `telas.md`, padrão 1.

## Item de fila [criar]

`grid grid-cols-[auto_1fr_auto] gap-4 px-4 py-3`, régua entre itens. Ícone de 20px em `text-tinta-fraca`, título em `text-corpo font-medium`, contexto em `text-rotulo font-normal text-tinta-fraca`. À direita, prazo e ação; no celular descem para a segunda linha.
Prazo atrasado em `text-vermelho`, próximo em `text-ambar`, sempre com a frase.

## Passos [criar]

`<ol>` horizontal que quebra linha. Cada passo: número em círculo de 24px, nome e estado para leitor de tela. Feito com `Check` em `text-verde`; atual com `bg-azul text-azul-sobre` e `aria-current="step"`; a fazer em `text-tinta-fraca`.

## Detalhe que expande [criar]

`<details>` nativo com "Ver detalhes" e "Ocultar detalhes". Serve para aprofundar, nunca para esconder erro, prazo ou valor que decide algo.

## Avisos

- **Faixa de confirmação [existe]**: base da tela, `bg-superficie border border-linha-forte shadow-painel`, `role="status"`.
- **Faixa de contexto [criar]**: no topo do conteúdo, `rounded-campo px-4 py-3 text-apoio`, fundo fraco e texto forte. Âmbar para dado sensível e offline; vermelho para erro que impede a tarefa.
- **Estado vazio [existe]**: `text-seccao` dizendo o que é a tela, uma frase explicando e um botão com a primeira ação.
- **Carregando**: blocos `bg-rebaixo` no formato do conteúdo, sem brilho animado, `aria-busy` no contêiner.
