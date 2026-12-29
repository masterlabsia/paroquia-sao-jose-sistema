# Padrões de tela

Como as peças de `componentes.md` se juntam. Escolha o padrão antes de desenhar; tela que não cabe em nenhum merece conversa, não improviso.

## Estrutura comum

Cabeçalho de página → seções com título → conteúdo em cartão. Entre seções, 32px (`flex flex-col gap-8`). A página compõe peças; se está escrevendo muita classe em `page.tsx`, falta componente.

Qual contêiner usar:

| O conteúdo é                            | Use                                                      |
| --------------------------------------- | -------------------------------------------------------- |
| Um número que decide algo               | Indicador                                                |
| Rótulo e valor                          | Lista de dados                                           |
| Muitos registros iguais                 | Tabela                                                   |
| Pendências com prazo                    | Fila                                                     |
| Detalhe curto de um registro da lista   | Ficha lateral                                            |
| Detalhe longo, com abas ou edição       | Página própria (dá link, voltar e registro no histórico) |
| Formulário curto que nasce de uma lista | Ficha lateral com fundo bloqueado                        |
| Formulário longo                        | Página, em seções                                        |
| Confirmação                             | Modal                                                    |

## 1. Lista (Membros, Tesouraria, Dízimo, Livro de registros)

Cabeçalho com a ação primária → barra de filtros → tabela em cartão → ficha lateral.

**Filtro mora na URL.** Dá para compartilhar, voltar e recarregar sem perder nada. Use `<form method="get">` ou links, que funcionam sem JavaScript; parâmetro em português (`?situacao=pendente&competencia=2026-12`). **Nunca nome, CPF ou outro dado pessoal na URL**: ela fica no histórico e no log. A busca por pessoa vai por server action ou por estado na tela.

**Contagem sempre visível** no rodapé: "38 lançamentos" e, com filtro, "12 de 38 lançamentos". Em lista de valores, o total vai junto.

**Vazio por filtro é diferente de vazio de verdade.** Filtro sem resultado: "Nenhum lançamento com estes filtros" e o botão "Limpar filtros". Lista sem registro: explica a tela e oferece a primeira ação.

**Abrir um registro.** O nome na primeira célula é um botão ou link de verdade; clicar no resto da linha é só atalho. A ficha lateral mostra "3 de 38", com Anterior e Próxima em texto, e segue a ordem filtrada. Esc fecha e devolve o foco à linha. Se o registro sair do filtro, a ficha fecha.

## 2. Ficha de registro (pessoa, dossiê, processo)

Voltar com destino fixo ("Voltar para Membros"), não o histórico do navegador → identidade (nome, situação em pílula, coordenada em cápsula) → abas na URL → seções com lista de dados.

Cada aba busca só o que mostra. Aba com dado sensível não é carregada antes de ser aberta: carregar já é ler, e leitura gera `select_sensivel` no `audit_log`.

## 3. Painel

Saudação curta → fila do dia → indicadores → o que vem a seguir. A fila vem primeiro: quem abre o sistema quer saber o que fazer, não ver gráfico.

**Fila do dia** agrupa por urgência, nesta ordem: Atrasados, Próximos 7 dias, Mais adiante. O título do grupo leva a contagem; grupo vazio não aparece. Cada linha tem ícone do tipo, o que é, tipo e contexto em cinza, prazo em texto ("Atrasado há 3 dias") com a data, e **uma** ação que resolve ou leva à tela que resolve. Tudo resolvido: "Tudo em dia".
Os itens derivam de dado real; nunca de lista fixa.

## 4. Formulário

Uma coluna, em seções. Cada seção tem título e, se preciso, uma frase. Ações no fim: primária e Cancelar discreto.
Erro de validação aparece no campo e, com mais de um, num resumo no topo com link para cada um; o foco vai para o resumo. O que foi digitado nunca se perde.

**Em passos** só quando a pessoa para no meio ou quando a ordem é obrigatória (conferência de lote, processo de casamento). Mostra todos os passos, com "feito", "atual" e "a fazer" em texto acessível, e dá para voltar a um passo feito.

## 5. Dado que se abre sob demanda

Para família beneficiária, renda e o que mais gerar `select_sensivel`.

Fechado, o bloco diz o que tem dentro e o que acontece: "A abertura de **Renda da família** fica registrada com seu nome, data e hora", com o botão "Abrir e registrar". Um clique abre, sem modal no meio. Aberto, confirma: "Abertura registrada em seu nome às 16:42", e oferece "Fechar".

- O dado **não vem do servidor** enquanto o bloco está fechado. Esconder com CSS não protege nada.
- A abertura é server action (`exigirPapel` na primeira linha), nunca link: pré-carregamento de link registraria uma leitura que ninguém fez.
- A mensagem de registro só aparece depois que a auditoria foi gravada. Se a gravação falhar, o dado não abre.

**Ocultar valores**: botão com texto, no rodapé do menu, troca valores por `••••••` com "Valor oculto" para leitor de tela. Serve para quem trabalha com gente ao lado na secretaria. É conforto, não controle de acesso; quem controla é o papel e a RLS.

## Desfazer ou confirmar

| A ação                                                                  | Padrão                                                                                             |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Reversível, sem efeito em livro ou dinheiro (marcar oração como rezada) | Faz na hora e a faixa oferece "Desfazer"                                                           |
| Estornar, cancelar, revogar papel, emitir certidão                      | Modal com justificativa quando a regra pede. **Sem "Desfazer"**: a correção é outro ato registrado |

"Desfazer" executa a ação inversa no servidor. Não adie o envio original esperando o prazo passar: se a aba fechar no meio, a pessoa acha que fez e não fez.

## Navegação

- Clique no menu responde na hora: o item de destino já fica marcado e uma barra fina de progresso aparece no topo do conteúdo.
- `loading.tsx` com blocos no formato da tela. **Cuidado:** com ele, a resposta já saiu quando `exigirPapel` chama `notFound()`, e o HTTP vira 200. `tests/e2e/acesso-por-papel.spec.ts` cobra 404. Em rota protegida, prefira `<Suspense>` dentro da página, depois do `exigirPapel`.

## Aceite de tela

- Mesmos dados e mesmas permissões de antes, se for repaginação.
- 1280px e 390px, claro e escuro, sem rolagem horizontal da página.
- Só com teclado: Tab, foco visível, Enter, Esc, e o foco volta para onde estava.
- Nome acessível que o Playwright usa muda junto com o teste.
