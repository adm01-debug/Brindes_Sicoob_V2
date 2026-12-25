# PLANO DE 150 ETAPAS — Refinamento de design do Brindes Sicoob V2

Base: `main` `ca36a58`, 23/12/2026. Padrão: [PADRAO-ALVO.md](PADRAO-ALVO.md). Evidência e telas: [AUDITORIA.md](AUDITORIA.md).

**Como executar.** Uma etapa = uma branch = uma PR. A ordem das ondas é a ordem de execução. Dentro da onda, comece pelo impacto A. Etapa com dependência só entra depois da outra. As linhas citadas valem na base acima: se o arquivo mudou, localize pelo trecho. Todo comando de aceite foi rodado nesta base e hoje **não** atinge o alvo. Rode os comandos na raiz do repositório.

**O que já foi provado.** Todas as 150 passaram por revisão adversarial e por caça a conflito entre etapas. 73 foram aplicadas em cópias descartáveis do código, com o aceite reprovando antes e passando depois: E001 a E006, E008, E010, E011, E013 a E016, E019, E021 a E027, E032, E033, E036, E041, E044, E047 a E049, E053, E055, E056, E058 a E095, E098, E125 e E132. As demais tiveram evidência e aceite conferidos, sem aplicação. Nada mudou no aplicativo.

**Legenda.** Impacto e risco: A alto, M médio, B baixo. Esforço: P até meio dia, M até 2 dias, G mais que isso. "NÃO VERIFICADO VISUALMENTE" = achado do código, sem foto.

## Índice

| Onda | Etapas | Quantidade | Impacto A | O que entrega |
|---|---|---|---|---|
| 1 — Quebras de design | E001 a E058 | 58 | 26 | nada cortado, sobreposto ou fora da tela nas tarefas do dia a dia |
| 2 — Fundação (tokens) | E059 a E073 | 15 | 5 | cores, textos, cantos, sombras e camadas com um valor só |
| 3 — Fontes e proporções globais | E074 a E079 | 6 | 1 | letra e título no tamanho certo no sistema inteiro |
| 4 — Componentes base | E080 a E095 | 16 | 5 | botão, tabela, janela, aviso e situação iguais em toda tela |
| 5 — Telas das tarefas frequentes | E096 a E123 | 28 | 8 | telas mais usadas com o dado principal na primeira dobra |
| 6 — Demais telas | E124 a E124 | 1 | 0 | telas eventuais no mesmo padrão |
| 7 — Estados e retorno | E125 a E136 | 12 | 7 | falha, envio e confirmação sempre visíveis |
| 8 — Navegação e acessibilidade | E137 a E144 | 8 | 0 | menu, teclado e leitor de tela |
| 9 — Responsivo, textos e formatos | E145 a E146 | 2 | 0 | termos e campos no celular |
| 10 — Blindagem | E147 a E150 | 4 | 0 | travas para o padrão não voltar atrás |
| **Total** | E001 a E150 | **150** | **52** | |

Por tipo: 95 correções, 24 ajustes, 31 padronizações. Por esforço: 94 pequenas, 46 médias, 10 grandes. Mais 589 itens no backlog.

## Se só der para fazer 15

| # | Etapa | Por que está aqui |
|---|---|---|
| 1 | **E019** — Fazer o botão "Converter em Pedido" da faixa de orçamento aprovado abrir a confirmação | venda aprovada volta a virar pedido, também no celular |
| 2 | **E021** — Encaixar Ajustar, Reprovar e Aprovar do orçamento na tela do celular | o gestor consegue tocar em Aprovar no celular |
| 3 | **E044** — Encaixar o cabeçalho do pedido Sicoob sem cortar o botão de aprovar | idem, dentro do pedido |
| 4 | **E047** — Fixar a coluna de ações à direita em 7 tabelas do portal Sicoob | idem, na fila e em mais 6 tabelas |
| 5 | **E132** — Pedir confirmação antes de aprovar o orçamento do PA | evita aprovação por toque errado |
| 6 | **E008** — Remover a cor fixa que trava o texto secundário no tema escuro | devolve a leitura do texto de apoio no tema escuro, em quase toda tela |
| 7 | **E065** — Clarear o primary no tema escuro | devolve a leitura dos títulos no tema escuro |
| 8 | **E002** — Fazer o cabeçalho caber em telas de 768 a 1366 px sem rolagem lateral | acaba com a rolagem lateral no notebook em todas as telas |
| 9 | **E080** — Criar um único bloco de erro com "Tentar novamente" e usá-lo na ficha do cliente | cria o aviso de falha único; a próxima depende dela |
| 10 | **E125** — Avisar quando a carteira de verba não carregou, em vez de mostrar R$ 0,00 | o PA deixa de ver verba zerada quando houve falha |
| 11 | **E082** — Igualar a altura do botão à do campo (40/36/32) e parar de anular tamanhos | botão e campo da mesma altura em todo o sistema |
| 12 | **E084** — Compactar as tabelas: cabeçalho de 40 px e linha com 16 px a menos | mais linhas à vista nas tabelas; depende da anterior |
| 13 | **E022** — Dar largura mínima de 220 px aos cartões da grade do Catálogo | preço, nome e botão legíveis no catálogo |
| 14 | **E010** — Trazer de volta o menu de ações de cada linha na lista de orçamentos | devolve as ações da linha na lista de orçamentos; a próxima depende dela |
| 15 | **E011** — Mostrar o nome da empresa na lista de orçamentos | a lista de orçamentos volta a mostrar de quem é cada um |

---

# Onda 1 — Quebras de design (58)

Impacto A desta onda, para fazer primeiro (respeitando as dependências): E019, E021, E044, E047, E008, E002, E022, E010, E011, E003, E006, E013, E015, E016, E020, E024, E025, E027, E028, E030, E032, E033, E039, E041, E050, E053.

### E001 — Remover a barra lateral vazia que cobre o menu em Permissões, Perfis e Permissões por papel

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: As 3 páginas montam um segundo SidebarProvider/Sidebar vazio dentro do MainLayout: ele fica fixo por cima do menu real e ainda empurra o conteúdo.
* Usuário percebe: O menu da esquerda volta a aparecer nas três telas de permissões e o conteúdo fica alinhado como no resto do portal, com um cabeçalho só.
* Evidência: `src/pages/PermissionsPage.tsx:113` · `src/pages/RolesPage.tsx:17` · `src/pages/RolePermissionsPage.tsx:200` · `src/pages/PermissionsPage.tsx:116` (3 páginas com SidebarProvider próprio dentro do layout do portal (`rg -l SidebarProvider src/pages`); nenhuma outra.)
* Mudança: Nas 3 páginas: remover \<SidebarProvider>, a \<div className="flex min-h-screen w-full">, \<Sidebar />, \<SidebarInset>, \<SidebarTrigger>, o \<header className="flex h-16 ..."> e o import de "@/components/ui/sidebar"; trocar o \<main> interno por \<div className="w-full space-y-6">. \<PageSEO> continua como primeiro filho. No topo da div fica \<div className="flex flex-wrap items-center justify-between gap-3"> só com o h1, sem o BackButton (a barra do portal já tem a seta de voltar; apagar também o import dele); o h1 passa de "font-display text-lg font-semibold" para "font-display text-2xl font-bold". Em RolePermissionsPage o subtítulo e o botão "Salvar N alteração(ões)" ficam nesse mesmo topo. Apagar as larguras internas "mx-auto max-w-4xl" (PermissionsPage:126 e RolesPage:28) e "max-w-6xl mx-auto" (RolePermissionsPage:223), para o conteúdo começar na mesma linha do título. Em RolePermissionsPage, no celular: cabeçalho da categoria "flex items-center justify-between" → "flex flex-wrap items-center justify-between gap-2" e a caixa dos dois botões dele (307) "flex gap-2" → "flex flex-wrap gap-2"; linha da permissão "flex items-center gap-4 px-4 py-3" → "flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3" e a caixa do nome "flex-1 min-w-0" → "min-w-0 flex-1 basis-40". Menu e espaço das bordas passam a vir só do layout do portal.
* Arquivos: `src/pages/PermissionsPage.tsx`, `src/pages/RolesPage.tsx`, `src/pages/RolePermissionsPage.tsx`
* Aceite: `rg -l 'SidebarProvider' src/pages | wc -l` deve dar 0 (hoje 3). Em /admin/permissoes, /admin/roles e /admin/role-permissoes a 1366 px o menu lateral mostra os itens, document.querySelectorAll('main').length é 1 e, em role-permissoes, o botão de salvar aparece no topo ao mudar uma permissão. A 1366 e 1920 px o título e o primeiro cartão começam no mesmo x (280; hoje o cartão começa em outro ponto). A 375 px em role-permissoes, "Desmarcar Categoria" fica dentro do cartão e o código não cobre o nome.
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E002 — Fazer o cabeçalho caber em telas de 768 a 1366 px sem rolagem lateral

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A busca não encolhe abaixo da largura fixa do botão e a etiqueta da cooperativa já aparece a partir de 1024 px, então a linha do cabeçalho fica maior que a tela.
* Usuário percebe: No notebook e no tablet, o menu do usuário fica inteiro na tela e a página para de andar para o lado.
* Evidência: `src/components/layout/CooperativeIdentityBadge.tsx:22` · `src/components/layout/Header.tsx:145` · `src/components/layout/Header.tsx:114` · `src/components/search/GlobalSearchPaletteView.tsx:74` · `src/components/layout/CooperativeIdentityBadge.tsx:10` · `src/components/layout/Header.tsx:119` · `src/components/layout/Header.tsx:136` (Pixels além da tela em /pedidos (dev / gestor singular / comprador PAC / vendedor / gerente PA): 1366 → 58/59/17/0/0; 1280 → 144/145/103/75/81; 1024 → 400/401/359/331/337; 768 → 32/32/0/0/0. A 1366, /simulador-precos passa 129/130/88/61/66 e /sicoob/pedidos 101/102/59/32/38.)
* Mudança: CooperativeIdentityBadge: `hidden lg:flex` → `hidden 2xl:flex` e esqueleto `hidden lg:block` → `hidden 2xl:block` (o nome da cooperativa já está no seletor do menu lateral e no menu do usuário). Header.tsx busca: `flex-1 max-w-lg mx-4 hidden md:block` → `min-w-0 flex-1 max-w-lg mx-2 xl:mx-4 hidden md:block`. GlobalSearchPaletteView: contêiner (linha 70) `flex w-full items-center gap-2 md:w-auto` → `flex w-full min-w-0 items-center gap-2`; botão (linha 74): apagar `md:w-64` e acrescentar `min-w-0`; texto da busca (linha 81): acrescentar `min-w-0 truncate`. DesktopUtilities `hidden md:flex` → `hidden xl:flex` e MobileOverflow `md:hidden` → `xl:hidden`, para favoritos/comparar/tema irem ao menu "Mais opções" abaixo de 1280px.
* Arquivos: `src/components/layout/CooperativeIdentityBadge.tsx`, `src/components/layout/Header.tsx`, `src/components/search/GlobalSearchPaletteView.tsx`
* Aceite: document.documentElement.scrollWidth - innerWidth = 0 em /pedidos, /simulador-precos e /sicoob/pedidos a 768, 1024, 1280 e 1366 com os cinco papéis (hoje até 401). `rg -c "hidden lg:" src/components/layout/CooperativeIdentityBadge.tsx` não acha nada (hoje 2).
* Impacto: A · Esforço: M · Risco: M
* Depende de: —
* Status: [ ]

### E003 — Dar rolagem ao menu lateral recolhido

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Recolhido, o menu troca `overflow-y-auto` por `overflow-visible` na navegação e na coluna, então os itens que não cabem escorrem para fora da tela sem rolagem.
* Usuário percebe: Com o menu recolhido, dá para rolar os ícones e chegar a todos os atalhos.
* Evidência: `src/components/layout/SidebarReorganized.tsx:588` · `src/components/layout/SidebarReorganized.tsx:648` · `src/components/layout/SidebarReorganized.tsx:657` (A 1366x768: desenvolvedor 56 de 73 itens abaixo da tela (último termina em y=2770), gestor singular 34 de 51 (2022), vendedor 15 de 31 (1323). Em /minhas-skins a página cresce de 1412 para 2774 px (desenvolvedor) e 2026 px (gestor singular). A constante aparece 4 vezes no arquivo.)
* Mudança: nav (linha 588): `collapsed ? OVERFLOW_VISIBLE_CLASS : 'overflow-y-auto'` → `'overflow-y-auto overflow-x-hidden'` sempre; aside (linha 648): `collapsed ? OVERFLOW_VISIBLE_CLASS : 'overflow-hidden'` → `'overflow-hidden'`; apagar `collapsed && OVERFLOW_VISIBLE_CLASS` (linha 657) e a constante (linha 82). As dicas dos ícones saem por portal e continuam aparecendo.
* Arquivos: `src/components/layout/SidebarReorganized.tsx`
* Aceite: `rg -c "OVERFLOW_VISIBLE_CLASS" src/components/layout/SidebarReorganized.tsx` deve não achar nada (hoje 4). Recolhido em 1366×768, nav.scrollHeight > nav.clientHeight com overflow-y = auto e o último item alcançável; altura da página igual à do menu aberto.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E004 — Tirar o botão "voltar ao topo" de cima do botão de ações rápidas

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Os dois botões flutuantes usam o mesmo canto da tela: ao rolar, "voltar ao topo" cobre o centro do botão de ações rápidas.
* Usuário percebe: Depois de rolar a página, o botão de ações rápidas continua à vista e clicável, com o de voltar ao topo logo acima dele.
* Evidência: `src/components/common/ScrollProgress.tsx:138` · `src/components/quote/QuickQuoteFAB.tsx:121` (Em 1366: topo [1298,700,1342,744] inteiro dentro do FAB [1286,688,1342,744]; igual em 1920. O elemento no centro do FAB passa a ser "Voltar ao topo da página".)
* Mudança: ScrollProgress.tsx:138: "fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-30 p-3 rounded-full" → "fixed bottom-20 lg:bottom-24 right-4 lg:right-8 z-30 flex h-11 w-11 items-center justify-center lg:h-10 lg:w-10 rounded-full". QuickQuoteFAB não muda.
* Arquivos: `src/components/common/ScrollProgress.tsx`
* Aceite: Com perfil de vendedor (o de desenvolvedor mostra o "API Inspector" por cima desse canto), em 1366 rolado 900px, document.elementFromPoint(1314,716) pertence ao botão de ações rápidas (hoje pertence a "Voltar ao topo"). `rg -c "lg:bottom-6 right-4" src/components/common/ScrollProgress.tsx` deve não achar nada (hoje 1). O botão de voltar ao topo ocupa y 632–672, centrado sobre o outro.
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E005 — Desobstruir o menu lateral aberto no celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O menu aberto, a barra inferior e o botão flutuante de voltar usam a mesma camada, então os dois últimos aparecem por cima do menu, que ainda começa com 64 px vazios.
* Usuário percebe: No celular, o menu aberto fica inteiro e livre: nada tampa os itens e ele começa no alto da tela.
* Evidência: `src/components/layout/SidebarReorganized.tsx:656` · `src/components/layout/SidebarReorganized.tsx:647` · `src/components/mobile/SmartMobileNav.tsx:182` · `src/components/common/FloatingBackButton.tsx:35` · `src/components/layout/SidebarReorganized.tsx:519` (A 375 px em /dashboard: 64 px vazios no topo; barra inferior (y 755–812) e botão voltar (x 16–82, y 668–716) por cima do menu; 3 elementos em z-50.)
* Mudança: SidebarReorganized:519 (fundo escurecido): `z-40` → `z-50`; o aside continua `z-50`, desenhado depois dele. SidebarReorganized:656: `'flex h-full min-h-0 flex-col pt-16 lg:pt-0'` → `'flex h-full min-h-0 flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] lg:pt-0'`. SmartMobileNav:182 (barra) `z-50` → `z-40`. FloatingBackButton:35 `z-50` → `z-40`.
* Arquivos: `src/components/layout/SidebarReorganized.tsx`, `src/components/mobile/SmartMobileNav.tsx`, `src/components/common/FloatingBackButton.tsx`
* Aceite: Com perfil de vendedor (o de desenvolvedor mostra "Diagnóstico" por cima desse ponto), a 375 px em /dashboard com o menu aberto, document.elementFromPoint(100,780) e (40,690) estão dentro do aside "Menu principal" (hoje são a barra e o botão voltar), a marca do menu começa em y ≤ 16 (hoje 64) e a lista de trocar organização abre por cima do menu. `rg -c "pt-16 lg:pt-0" src/components/layout/SidebarReorganized.tsx` não acha nada (hoje 1).
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E006 — Separar os botões Menu e Buscar no cabeçalho do celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: No celular, em Início e Painel, o bloco de ações do cabeçalho encolhe para menos que o próprio conteúdo e os ícones sobem em cima do botão Menu.
* Usuário percebe: No celular, Menu e Buscar ficam lado a lado e cada toque abre o que a pessoa escolheu.
* Evidência: `src/components/layout/Header.tsx:100` · `src/components/layout/Header.tsx:136` · `src/components/layout/Header.tsx:104` · `src/components/layout/Header.tsx:100` (Só em / e /dashboard (nas outras telas o botão Menu não aparece no celular). A 375 px: Menu x 133–177 e Buscar 139–183, 38 px de sobreposição para desenvolvedor; a 360 px: Buscar 124–168, 53 px; nos outros papéis 7 px a 360 e 0 a 375.)
* Mudança: Header.tsx:136 (HeaderActions): "flex min-w-0 flex-1 items-center justify-end gap-0.5 sm:flex-none" → "flex shrink-0 items-center justify-end gap-0.5". Header.tsx:104: envolver \<DiscountApprovalHeaderBadge /> em \<div className="hidden min-[420px]:block">. Header.tsx:100 (selo da marca): apagar "ml-1 mr-1". DiscountApprovalHeaderBadge.tsx: exportar também DiscountApprovalMenuItem, um DropdownMenuItem com className "min-[420px]:hidden cursor-pointer", ícone Shield e texto "Aprovações de desconto (N)", que usa a mesma consulta (QUERY_KEY), só aparece para isAdmin com N > 0 e leva a /admin/usuarios?tab=discounts; colocá-lo como primeiro item do MobileOverflow.
* Arquivos: `src/components/layout/Header.tsx`, `src/components/admin/DiscountApprovalHeaderBadge.tsx`
* Aceite: A 360 e 375 px, em / e /dashboard, a borda direita do botão "Menu" é menor ou igual à borda esquerda de "Abrir busca global" nos perfis que abrem essas telas (desenvolvedor, vendedor, comprador e gerente de PA; o gestor singular é levado para a tela de acesso negado) (hoje 177 contra 139 e 124). `rg -c "min-w-0 flex-1 items-center justify-end" src/components/layout/Header.tsx` não acha nada (hoje 1).
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E007 — Centralizar a barra flutuante de comparação e trazê-la para dentro da tela

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A animação (y) escreve um transform no elemento e anula o `-translate-x-1/2`, então a barra começa no meio da tela em vez de ficar centrada.
* Usuário percebe: A barra de comparar aparece inteira e centralizada, e o botão "Comparar" pode ser tocado no celular.
* Evidência: `src/components/compare/FloatingCompareBar.tsx:55` · `src/components/compare/FloatingCompareBar.tsx:50` · `src/components/compare/FloatingCompareBar.tsx:58` (Em 1366 ocupa x 683–1202 (centro 942, deveria ser 683); em 375 ocupa 188–544, com 169px fora da tela.)
* Mudança: `left-1/2 -translate-x-1/2 z-40` → `inset-x-0 mx-auto w-fit z-40`; `max-w-[95vw] sm:max-w-xl` → `max-w-[calc(100vw-1.5rem)] sm:max-w-xl`.
* Arquivos: `src/components/compare/FloatingCompareBar.tsx`
* Aceite: Em 375, com 2 produtos na comparação, a barra fica entre x≥12 e x≤363; em 1366 o centro dela é 683±1. `rg -c "translate-x-1/2 z-40" src/components/compare/FloatingCompareBar.tsx` deve não achar nada (hoje 1).
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E008 — Remover a cor fixa que trava o texto secundário no tema escuro

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A regra `:root .text-muted-foreground` pinta o texto secundário de hsl(220 12% 38%) nos dois temas e vence o token; no escuro o texto fica cinza-escuro sobre card escuro.
* Usuário percebe: No tema escuro, legendas, datas e descrições voltam a ser legíveis.
* Evidência: `src/index.css:524` · `src/index.css:523` · `src/lib/theme-presets.ts:334` (Tema escuro medido em /orcamentos: 2,91:1 no fundo, 2,68:1 no card, 2,10:1 no cinza de apoio (mínimo 4,5); com a correção 10,16 / 9,34 / 7,33. Tema claro não muda: 6,21 / 6,62 / 5,34. A classe aparece 4.764 vezes em 982 arquivos.)
* Mudança: src/index.css:523-526: na regra ":root .text-muted-foreground" apagar "color: hsl(220 12% 38%);" e manter "font-weight: 450;". Logo abaixo criar ":root:where(:not(.dark)) .text-muted-foreground { color: hsl(220 12% 38%); }", que preserva o claro como está. No escuro a cor passa a vir de hsl(var(--muted-foreground)). A regra só do claro sai na E064, quando o token claro escurecer.
* Arquivos: `src/index.css`
* Aceite: `rg -cU ':root \.text-muted-foreground \{\n\s+color' src/index.css` não acha nada (hoje 1). No tema escuro em /orcamentos, o contraste do texto secundário é ≥ 4,5:1 no fundo, no card e no cinza de apoio.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E009 — Tirar o fundo branco fixo dos cards que ficam claros no tema escuro

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Cards e balões usam branco, cinza e verde fixos; no tema escuro viram blocos claros com texto que não se lê.
* Usuário percebe: No tema escuro, os cartões de recompra, o de "aguardando você", o acompanhamento logístico e os comentários ficam legíveis.
* Evidência: `src/components/sicoob/orders/AIOrderPredictor.tsx:63` · `src/pages/QuotesListPage.tsx:437` · `src/components/sicoob/orders/OrderCommentsTab.tsx:119` · `src/components/sicoob/orders/LogisticsCommandCenter.tsx:52` · `src/components/sicoob/orders/AIOrderPredictor.tsx:73` · `src/components/sicoob/orders/LogisticsCommandCenter.tsx:97` · `src/components/sicoob/orders/OrderAuditTimeline.tsx:53` (9 linhas com fundo claro fixo (8 em src/components/sicoob/orders e 1 em QuotesListPage) e 25 linhas ao todo quando se somam os textos e bordas fixos que dependem delas: AIOrderPredictor 4, LogisticsCommandCenter 14, OrderAuditTimeline 1, OrderCommentsTab 2, QuotesListPage 4.)
* Mudança: AIOrderPredictor: linha 63 apagar "bg-gradient-to-br from-white to-sicoob-green/5"; linhas 67, 69 e 73 "text-sicoob-green-dark" → "text-foreground"; linha 77 "text-sicoob-green" → "text-muted-foreground". LogisticsCommandCenter: "bg-slate-50/50" → "bg-muted/30"; "bg-white" → "bg-card"; "text-slate-700", "text-slate-800" e "text-slate-600" → "text-foreground" (inclusive no hover); "text-slate-400" → "text-muted-foreground"; "border-slate-200" → "border-border"; "bg-slate-200" → "bg-border"; "bg-slate-400" → "bg-muted-foreground"; linha 117 "border-slate-200 bg-slate-50 text-slate-600" → "border-border bg-muted text-muted-foreground". OrderCommentsTab: linha 51 "bg-white" → "bg-popover"; linha 119 "bg-white border-muted/60" → "bg-card border-border". OrderAuditTimeline:53 "bg-white" → "bg-card". QuotesListPage: linha 437 "border-emerald-500/50 bg-emerald-50/50" → "border-success/50 bg-success/10"; linha 443 "bg-emerald-500/20" → "bg-success/20"; linha 446 "text-emerald-600" → "text-success"; linha 455 "text-emerald-700" → "text-foreground".
* Arquivos: `src/components/sicoob/orders/AIOrderPredictor.tsx`, `src/pages/QuotesListPage.tsx`, `src/components/sicoob/orders/OrderCommentsTab.tsx`, `src/components/sicoob/orders/OrderAuditTimeline.tsx`, `src/components/sicoob/orders/LogisticsCommandCenter.tsx`
* Aceite: `rg -c '(from|bg)-white|emerald-|slate-[0-9]|text-sicoob-green-dark' src/components/sicoob/orders/AIOrderPredictor.tsx src/components/sicoob/orders/LogisticsCommandCenter.tsx src/components/sicoob/orders/OrderAuditTimeline.tsx src/components/sicoob/orders/OrderCommentsTab.tsx src/pages/QuotesListPage.tsx` não acha nada (hoje 4, 14, 1, 2 e 4). No tema escuro, o nome do produto nos cartões de recompra de /sicoob/pedidos tem contraste ≥ 4,5:1.
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E010 — Trazer de volta o menu de ações de cada linha na lista de orçamentos

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A soma das colunas é maior que a tabela e a caixa esconde o excesso sem rolagem, então a coluna de ações fica fora do alcance.
* Usuário percebe: Na lista de orçamentos, os três pontinhos de cada linha ficam sempre à vista, no notebook e no celular.
* Evidência: `src/components/quotes/QuotesConfigurableList.tsx:80` · `src/components/quotes/QuotesConfigurableList.tsx:81` · `src/components/quotes/QuotesConfigurableList.tsx:82` · `src/components/quotes/QuotesConfigurableList.tsx:83` · `src/components/quotes/QuotesConfigurableList.tsx:84` · `src/components/quotes/QuotesConfigurableList.tsx:85` · `src/components/quotes/QuotesConfigurableList.tsx:86` · `src/components/quotes/QuotesConfigurableList.tsx:155` (A 1366 px: conteúdo de 1.314 px numa caixa de 1.060; o menu fica em x 1551–1595 e a caixa termina em 1342. A 375 px o menu fica em x 1283–1327. Coluna Empresa com 120 px.)
* Mudança: QuotesConfigurableList, ALL_COLUMNS: status "110px" → "120px"; client "minmax(120px, 0.7fr)" → "minmax(212px, 1fr)"; contact "120px" → "minmax(120px, 0.5fr)"; date "110px" → "92px"; value "140px" → "128px"; delivery "150px" → "92px"; quote_number "200px" → "96px" e label "Nº Orçamento" → "Número". gridTemplate (155): "40px" → "32px" e "180px" → "44px" (o botão do menu mede 44 px hoje, porque a altura e a largura mínimas do botão vencem o h-7 w-7). Cabeçalho (215) e linha (234): "gap-4 px-4 py-3" → "min-w-[1056px] gap-3 px-3 py-2". Caixa (280): "overflow-x-hidden" → "overflow-x-auto". Última célula do cabeçalho (221): \<span /> → \<span className="sticky right-0 self-stretch bg-primary" />. Célula de ações da linha (240): "flex items-center justify-end gap-0.5" → "sticky right-0 z-[1] flex items-center justify-end self-stretch bg-background group-hover:bg-muted" (o self-stretch faz o fundo cobrir a linha inteira). QuoteRowQuickActions:101: "flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity" → "pointer-events-none absolute right-full top-1/2 flex -translate-y-1/2 items-center gap-0.5 rounded-md bg-card opacity-0 transition-opacity focus-within:pointer-events-auto focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100", para os atalhos não reservarem largura.
* Arquivos: `src/components/quotes/QuotesConfigurableList.tsx`, `src/components/quotes/QuoteRowQuickActions.tsx`
* Aceite: Em /orcamentos/lista e /gestor/orcamentos a 1366 px, scrollWidth da caixa = clientWidth (1.060; hoje 1.314) e o botão 'Mais opções' da primeira linha termina em x ≤ 1342 (hoje 1595); a 375 px ele termina em x ≤ 363 sem rolar (hoje 1327). A 375 px nada da coluna Empresa aparece por trás, acima ou abaixo do botão do menu. `rg -c 'overflow-x-hidden' src/components/quotes/QuotesConfigurableList.tsx` não acha nada (hoje 1).
* Impacto: A · Esforço: M · Risco: M
* Depende de: —
* Status: [ ]

### E011 — Mostrar o nome da empresa na lista de orçamentos

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O nome divide uma célula de 120 px com os selos 'Visualizado' e do pedido, que não encolhem, e fica com largura zero.
* Usuário percebe: A coluna Empresa mostra o nome de quem pediu, com os selos logo abaixo.
* Evidência: `src/components/quotes/QuotesConfigurableList.tsx:238` · `src/components/quotes/QuotesConfigurableList.tsx:239` · `src/components/quotes/QuoteListCellRenderer.tsx:29` (0 px visíveis do nome a 1366 em todas as linhas com os dois selos; a 1920 aparecem 65 dos 127 px de "Sicoob Credicitrus".)
* Mudança: QuotesConfigurableList:238-239, célula client: \<div className="flex items-center gap-2 min-w-0"> → \<div className="flex min-w-0 flex-col gap-1">; o \<div className="min-w-0 flex-1"> do nome vira \<div className="min-w-0">; os dois selos (QuoteViewedBadge e QuoteOrderBadge) vão para \<div className="flex items-center gap-1 whitespace-nowrap empty:hidden"> logo abaixo. QuoteListCellRenderer:29: no \<span> do nome acrescentar title={quote.client_company || quote.client_name}.
* Arquivos: `src/components/quotes/QuotesConfigurableList.tsx`, `src/components/quotes/QuoteListCellRenderer.tsx`
* Aceite: A 1366 px, 'Sicoob Credicitrus' aparece inteiro (127 px) nas linhas com os dois selos, e com nome de 90 letras termina em reticências e mostra o nome completo ao passar o mouse. `rg -c 'column.id === "client" \? <div className="flex items-center' src/components/quotes/QuotesConfigurableList.tsx` não acha nada (hoje 1).
* Impacto: A · Esforço: P · Risco: B
* Depende de: E010
* Status: [ ]

### E012 — Cortar o nome do contato na largura da coluna

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O contato usa corte de texto num elemento em linha, onde o corte não funciona, e o nome passa por cima da data e das colunas seguintes.
* Usuário percebe: O nome do contato fica dentro da sua coluna e não encobre mais a data nem o valor.
* Evidência: `src/components/quotes/QuoteListCellRenderer.tsx:32` ('Carlos Eduardo Lima' vai de x 615 a 768 numa coluna que termina em 735; a data começa em 751: 17 px sobrepostos. Com 90 letras, cobre 4 colunas.)
* Mudança: contactCell: "\<span className="text-[0.975rem] text-muted-foreground truncate">" → "\<span title={quote.client_name} className="block truncate text-sm text-muted-foreground">".
* Arquivos: `src/components/quotes/QuoteListCellRenderer.tsx`
* Aceite: `rg -c 'text-\[0.975rem\]' src/components/quotes/QuoteListCellRenderer.tsx` deve dar 0 (hoje 1) e, a 1366 e 1920 px, nenhum nome de contato passa do início da coluna Data.
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E013 — Quebrar em linhas os botões do topo da lista de orçamentos

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A faixa com troca de visão e quatro botões não quebra linha e passa da área útil.
* Usuário percebe: No celular e no notebook, todos os botões do topo aparecem inteiros, inclusive "Novo Orçamento".
* Evidência: `src/pages/QuotesListPage.tsx:352` · `src/pages/QuotesListPage.tsx:392` · `src/pages/QuotesListPage.tsx:384` (A 375 px a faixa vai até x 886: Templates, Aprovações e Novo Orçamento (705–886) ficam fora. A 768 termina em 1073. A 1366 o último botão termina em 1369 e a área útil em 1342.)
* Mudança: QuotesListPage:352: "flex gap-2" → "flex flex-wrap items-center gap-2 sm:justify-end". Nos quatro botões da faixa (Exportar 356, Templates 372, Aprovações 383, Novo Orçamento 392): acrescentar size="sm" e apagar "mr-2" dos ícones das linhas 357, 373, 384 e 393 (o botão já dá gap-2). Os ícones dos itens do menu Exportar mantêm "mr-2".
* Arquivos: `src/pages/QuotesListPage.tsx`
* Aceite: A 375 px, 'Novo Orçamento' termina em x ≤ 363 (hoje 886); a 768 em ≤ 752 (hoje 1073); a 1366 em ≤ 1342 (hoje 1369), também em /meus-orcamentos e /gestor/orcamentos. `rg -c '<div className="flex gap-2">' src/pages/QuotesListPage.tsx` não acha nada (hoje 1).
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E014 — Tirar a rolagem dupla da lista de orçamentos e deixar a paginação logo abaixo dela

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A tabela rola dentro de uma caixa de altura fixa, que rola dentro de outra, que rola com a página, e a paginação fica escondida abaixo da caixa de fora.
* Usuário percebe: No computador os nomes das colunas ficam sempre à vista enquanto a lista rola, e a paginação aparece logo abaixo; no celular a lista rola junto com a página.
* Evidência: `src/pages/QuotesListPage.tsx:592` · `src/pages/QuotesListPage.tsx:572` · `src/components/quotes/QuotesConfigurableList.tsx:280` · `src/components/quotes/QuotesConfigurableList.tsx:257` · `src/components/quotes/QuotesConfigurableList.tsx:215` (A 1366: caixa de fora com 408 px para 460 px de conteúdo e caixa da tabela com 346 px para 1.547 px; a 375: 452 para 506 e 390 para 1.547. Três rolagens verticais somando a da página.)
* Mudança: QuotesListPage 572-589 e 592-606: trocar \<ScrollArea className="h-[calc(100vh-360px)] min-h-[400px]"> por \<div> e apagar o import de ScrollArea (linha 6). QuotesConfigurableList:280: tirar "overflow-y-auto max-h-[calc(100vh-420px)] pb-16"; com o "overflow-x-auto" da E010, a caixa fica "rounded-lg border border-border overflow-x-auto lg:max-h-[calc(100dvh-10rem)] lg:overflow-y-auto", a mesma altura que a E085 dá às outras tabelas. O cabeçalho (215) mantém "sticky top-0 z-10": fica fixo no computador e, abaixo de 1024 px, rola com a página. QuotesStatusChips:28: somar "lg:static" depois de "z-20", porque no computador a faixa de filtros, grudada, cobriria o cabeçalho da tabela no fim da rolagem. PaginationFooter (257): "px-2 py-2" → "px-2 py-2 lg:pr-16", para o botão flutuante de ações rápidas não cobrir "última página".
* Arquivos: `src/pages/QuotesListPage.tsx`, `src/components/quotes/QuotesConfigurableList.tsx`, `src/components/quotes/QuotesStatusChips.tsx`
* Aceite: `rg -c 'calc\(100vh-(360|420)px\)' src/pages/QuotesListPage.tsx src/components/quotes/QuotesConfigurableList.tsx` não acha nada (hoje 2 e 1); em /orcamentos/lista a 1366×768 só a caixa da tabela tem rolagem própria (hoje duas caixas, uma dentro da outra), ela mede até 608 px e, rolada até o fim, mantém o cabeçalho no topo; a 375 px nenhum elemento acima da tabela tem rolagem vertical própria; 'Página 1 de N' aparece inteira logo abaixo da caixa. A 1366 e 1920 px, com a página rolada até o fim, os nomes das colunas ficam à vista e document.elementFromPoint no centro do botão de última página devolve o próprio botão (hoje devolve o flutuante).
* Impacto: M · Esforço: P · Risco: M
* Depende de: E010
* Status: [ ]

### E015 — Caber o editor de orçamento na largura do celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A grade das três colunas do editor não declara coluna no celular e cresce com o item mais largo, empurrando total e botões de salvar para fora da tela.
* Usuário percebe: No celular, os cartões do editor cabem na tela e o valor total aparece inteiro.
* Evidência: `src/pages/QuoteBuilderPage.tsx:281` · `src/pages/QuoteBuilderPage.tsx:186` · `src/pages/QuoteBuilderPage.tsx:222` · `src/components/quotes/QuoteBuilderSummaryColumn.tsx:308` (As três colunas vão de x 24 a 421 numa tela de 375 (46 px cortados); com nome de 90 letras vão até 890. Em /orcamentos/novo vão até 361.)
* Mudança: QuoteBuilderPage: "grid gap-4 lg:grid-cols-12" → "grid grid-cols-1 gap-4 lg:grid-cols-12"; "lg:col-span-3" → "min-w-0 lg:col-span-3"; "lg:col-span-5" → "min-w-0 lg:col-span-5"; QuoteBuilderSummaryColumn: "lg:col-span-4" → "min-w-0 lg:col-span-4".
* Arquivos: `src/pages/QuoteBuilderPage.tsx`, `src/components/quotes/QuoteBuilderSummaryColumn.tsx`
* Aceite: Em /orcamentos/:id/editar a 375 px, as três colunas terminam em x ≤ 351 (hoje 421; 890 com nome longo). `rg -c 'grid gap-4 lg:grid-cols-12' src/pages/QuoteBuilderPage.tsx` não acha nada (hoje 1).
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E016 — Mostrar a barra de ações do orçamento acima do menu do celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A barra WhatsApp, Compartilhar, Enviar e PDF fica no mesmo lugar e na mesma camada do menu inferior do portal, que a cobre quase inteira.
* Usuário percebe: No celular, quem abre um orçamento vê e consegue tocar em WhatsApp, Compartilhar, Enviar e PDF.
* Evidência: `src/components/quotes/QuoteMobileActionBar.tsx:26` · `src/components/mobile/SmartMobileNav.tsx:182` · `src/pages/QuoteViewPage.tsx:192` · `src/components/common/FloatingBackButton.tsx:35` · `src/components/common/ScrollProgress.tsx:138` (A 375 px a barra ocupa y 751–812 e o menu 755–812: 57 dos 61 px cobertos; tocar no meio do PDF aciona o menu "Orçamentos". O botão voltar ocupa y 668–716 e o de voltar ao topo 688–732.)
* Mudança: O menu do celular some quando a pessoa rola para baixo, então a barra tem de acompanhar. 1) src/index.css: a variável --nav-h (linha 49, 3.5rem, hoje sem uso) passa a ser a altura do menu; logo depois do bloco :root dentro do mesmo @layer base, somar "@media (min-width: 640px) { :root { --nav-h: 4rem; } }". 2) SmartMobileNav: fora do componente, const ALTURA_DO_MENU = "--nav-h"; dentro, um useEffect que depende de isScrollingUp: true → document.documentElement.style.removeProperty(ALTURA_DO_MENU); false → setProperty(ALTURA_DO_MENU, "0rem"); a limpeza do efeito remove a propriedade. 3) QuoteMobileActionBar:26: "fixed bottom-0 left-0 right-0 z-50 md:hidden" → "fixed bottom-[calc(var(--nav-h)+env(safe-area-inset-bottom))] left-0 right-0 z-40 transition-[bottom] duration-300 md:hidden". 4) QuoteViewPage:192: "pb-24 md:pb-6" → "pb-40 md:pb-6". 5) Para os botões flutuantes não ficarem sob as barras (a do carrinho, que sobe na E033, é a mais alta): FloatingBackButton:35 "bottom-24" → "bottom-44" e ScrollProgress:138 "bottom-20" → "bottom-44" (só abaixo de 1024 px; o "lg:bottom-24" que a E004 deixou não muda). O botão voltar flutuante sai de vez na E091; até lá não pode cobrir a barra.
* Arquivos: `src/components/quotes/QuoteMobileActionBar.tsx`, `src/pages/QuoteViewPage.tsx`, `src/components/common/FloatingBackButton.tsx`, `src/components/common/ScrollProgress.tsx`, `src/components/mobile/SmartMobileNav.tsx`, `src/index.css`
* Aceite: Em /orcamentos/:id a 375 px, a base da barra fica em y ≤ 756 (hoje 812), document.elementFromPoint no centro do botão PDF devolve o próprio botão (hoje devolve o menu) e o botão voltar termina acima do topo da barra. `rg -c 'fixed bottom-0' src/components/quotes/QuoteMobileActionBar.tsx` não acha nada (hoje 1). Rolando até o fim, quando o menu some, a base da barra encosta no pé da tela (y = 812), e volta a y ≤ 756 quando o menu reaparece. `rg -c "var\(--nav-h\)" src/components/quotes/QuoteMobileActionBar.tsx` dá 1 (hoje não acha nada).
* Impacto: A · Esforço: M · Risco: B
* Depende de: —
* Status: [ ]

### E017 — Mostrar todas as condições do orçamento sem rolagem escondida

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A coluna de empresa, validade e condições tem altura limitada à janela e rola por dentro, inclusive no celular, cortando o cartão no meio.
* Usuário percebe: Frete, tributos e etiquetas aparecem ao rolar a página, sem cartão cortado no meio.
* Evidência: `src/pages/QuoteBuilderPage.tsx:186` · `src/pages/QuoteBuilderPage.tsx:222` (A 1366: 656 px visíveis de 1.450 ao criar e de 1.538 ao editar (55% e 57% escondidos). A 375: 700 visíveis de 1.333 ao criar e de 1.359 ao editar.)
* Mudança: Coluna do cliente: "sticky top-24 space-y-3 overflow-y-auto max-h-[calc(100vh-7rem)] pr-1" → "space-y-3" (rola com a página). Coluna de itens: "sticky top-24 flex flex-col max-h-[calc(100vh-7rem)]" → "flex flex-col lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)]".
* Arquivos: `src/pages/QuoteBuilderPage.tsx`
* Aceite: `rg -c 'space-y-3 overflow-y-auto max-h-\[calc\(100vh-7rem\)\]' src/pages/QuoteBuilderPage.tsx` deve dar 0 (hoje 1); a 1366 e 375 px, 'Frete', 'Tributos' e 'Etiquetas' aparecem só rolando a página.
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E018 — Separar produto e personalização na tabela do orçamento

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A tabela não tem largura mínima e a foto do produto não entra na conta da coluna, então código e nome invadem a coluna Personalização.
* Usuário percebe: O nome e o código do produto ficam na própria coluna e a descrição da gravação pode ser lida ao lado.
* Evidência: `src/components/quotes/QuoteItemsTable.tsx:116` · `src/components/quotes/QuoteItemsTable.tsx:76` · `src/components/quotes/QuoteItemsTable.tsx:76` (A 375 px a coluna Produto termina em x 178 e o nome vai até 213 (35 px sobre a outra coluna); a 1366 com nome de 90 letras a coluna termina em 498 e o nome em 534. Linhas de 265 a 281 px de altura no celular.)
* Mudança: QuoteItemsTable:116: "w-full border-collapse" → "w-full min-w-[880px] border-collapse". Linha 76: imagem "w-16 h-16 object-cover rounded" → "h-12 w-12 max-w-none shrink-0 object-cover rounded"; a \<div> sem classe em volta do código e do nome → \<div className="min-w-0">; selo do código recebe "whitespace-nowrap"; nome \<p className="font-medium"> → \<p className="line-clamp-2 text-sm font-medium" title={item.product_name}>. A rolagem lateral já existe na linha 115.
* Arquivos: `src/components/quotes/QuoteItemsTable.tsx`
* Aceite: A 375 px e a 1366 px com nome longo, o texto do produto termina antes do início da coluna Personalização (hoje passa 35 e 36 px). `rg -c 'min-w-\[880px\]' src/components/quotes/QuoteItemsTable.tsx` dá 1 (hoje não acha nada).
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E019 — Fazer o botão "Converter em Pedido" da faixa de orçamento aprovado abrir a confirmação

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O botão da faixa "Orçamento Aprovado" envia a ação convert_to_order, que a tela não trata, e no celular o botão do topo que funciona fica oculto.
* Usuário percebe: Um toque em "Converter em Pedido" abre a confirmação, no computador e no celular, onde hoje não há outro caminho.
* Evidência: `src/components/quotes/QuoteNextActionBanner.tsx:47` · `src/pages/QuoteViewPage.tsx:126` · `src/pages/QuoteViewPage.tsx:111` (1 botão, 0 tratamentos. Com orçamento aprovado: clique na faixa a 375 e a 1366 → 0 janelas e 0 avisos; clique no botão do topo a 1366 → 1 janela; a 375 o do topo está oculto.)
* Mudança: QuoteConvertToOrder: acrescentar as props opcionais open, onOpenChange e hideTrigger; passar open/onOpenChange ao \<AlertDialog> e só renderizar o \<AlertDialogTrigger> quando hideTrigger não for verdadeiro. QuoteViewPage, QuoteApprovalSection (150-152): criar const [convertOpen, setConvertOpen] = useState(false); trocar o onAction da faixa por (action) => runNextAction(state, action, () => setConvertOpen(true)); logo depois da faixa montar \<QuoteConvertToOrder quoteId={quoteId} status={quote.status} hideTrigger open={convertOpen} onOpenChange={setConvertOpen} onConverted={() => refreshQuote(state, quoteId)} />. runNextAction (125) ganha o terceiro parâmetro openConvert: () => void e a linha if (action === "convert_to_order") openConvert();. O botão do topo e a regra de conversão não mudam.
* Arquivos: `src/pages/QuoteViewPage.tsx`, `src/components/quotes/QuoteConvertToOrder.tsx`
* Aceite: `rg -c "convert_to_order" src/pages/QuoteViewPage.tsx` dá 1 (hoje não acha nada) e, com orçamento aprovado, 1 clique no botão da faixa abre "Converter Orçamento em Pedido?" a 375x812 e a 1366x768; Cancelar fecha sem criar pedido.
* Impacto: A · Esforço: P · Risco: M
* Depende de: —
* Status: [x]

### E020 — Destacar a etapa certa na linha do tempo do orçamento

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A etapa atual é calculada numa lista de 4 etapas e desenhada numa lista de 6, e "visualizado" e "convertido" não têm posição, então 9 das 12 situações mostram a etapa errada.
* Usuário percebe: A linha do tempo passa a destacar a situação real do orçamento: enviado, aprovado, visto pelo cliente ou já transformado em pedido.
* Evidência: `src/components/quotes/QuoteStatusTimeline.tsx:72` · `src/components/quotes/QuoteStatusTimeline.tsx:73` · `src/components/quotes/QuoteStatusTimeline.tsx:65` (9 de 12 situações erradas (certas: rascunho, alçada admin e análise singular). Pendente cai em "Alçada Admin"; enviado em "Pendente"; aprovado, recusado e expirado em "Enviando"; visualizado e convertido em "Rascunho".)
* Mudança: Em QuoteStatusTimeline.tsx, usar uma lista só. (1) Em buildTimeline, apagar `activeSteps`; `relevant` = as 6 etapas de `steps` quando a situação for pending_approval, pending_singular_approval, approved_singular ou rejected_singular; em todas as outras, as 4 de withoutApprovalSteps(). (2) timelineCurrentIndex passa a receber `displaySteps`: procura a posição pela `key`; sem achar, usa a última posição quando `(statusOrder[status] ?? 0) >= 5` e 0 nos demais casos; a regra do "Enviando" (isSyncing) continua igual. (3) Em statusOrder, acrescentar `viewed: 5` e `converted: 5`. (4) finalStep também troca o rótulo da última etapa, com ícone Check: "Aprovado" para approved e approved_singular, "Visualizado" para viewed e "Oficializado" para converted; "Rejeitado", "Expirado" e "Enviado" ficam como estão.
* Arquivos: `src/components/quotes/QuoteStatusTimeline.tsx`
* Aceite: `rg -c "activeSteps" src/components/quotes/QuoteStatusTimeline.tsx` sem resultado (hoje 6 linhas); em /orcamentos/:id com o mesmo orçamento em enviado, aprovado, visualizado e convertido, a etapa destacada (font-semibold) é a última da linha nos 4 casos (hoje em nenhum).
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E021 — Encaixar Ajustar, Reprovar e Aprovar do orçamento na tela do celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A faixa de decisão da Singular é uma linha que não quebra: a 375 px o texto fica com largura 0 embaixo dos botões e o "Aprovar" sai da tela.
* Usuário percebe: No celular o gestor lê o que está aprovando e alcança os três botões inteiros.
* Evidência: `src/components/quotes/QuoteSingularApprovalActions.tsx:62` · `src/components/quotes/QuoteSingularApprovalActions.tsx:65` (1 faixa, 3 botões. A 375 px o texto tem 0 px de largura e os botões vão de x=53 a x=377 num cartão que termina em x=351.)
* Mudança: QuoteSingularApprovalActions.tsx: na faixa, `flex items-center gap-3` → `flex flex-col gap-3 sm:flex-row sm:items-center`; no grupo de botões, `flex items-center gap-2 shrink-0` → `grid grid-cols-2 gap-2 sm:flex sm:shrink-0`, com `col-span-2` no botão "Aprovar" (Ajustar e Reprovar na primeira linha, Aprovar na segunda, em largura total); no texto manter `flex-1 min-w-0`; nos 3 botões remover `h-8` (a altura real já é 36 px pela altura mínima do Button).
* Arquivos: `src/components/quotes/QuoteSingularApprovalActions.tsx`
* Aceite: `rg -n "flex items-center gap-2 shrink-0" src/components/quotes/QuoteSingularApprovalActions.tsx` sem resultado (hoje 1) e, a 375 px, a borda direita de "Aprovar" fica em x ≤ 351 (hoje 377) com o texto acima dos botões e nenhum botão com conteúdo maior que ele (scrollWidth = clientWidth).
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E022 — Dar largura mínima de 220 px aos cartões da grade do Catálogo

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A grade usa o número de colunas escolhido (5 no computador, 3 no celular) sem olhar o espaço que sobra ao lado dos filtros, e o cartão fica com 110 px no notebook.
* Usuário percebe: Os cartões do Catálogo ficam largos o bastante para ler nome, preço e estoque em qualquer tela.
* Evidência: `src/components/products/VirtualizedProductGrid.tsx:84` · `src/components/products/VirtualizedProductGrid.tsx:67` · `src/components/products/VirtualizedProductGrid.tsx:65` · `src/components/products/ColumnSelector.tsx:70` · `src/components/products/ColumnSelector.tsx:72` · `src/pages/FiltersPage.tsx:165` (Em /produtos e /filtros (mesma grade): 5 colunas de 110 px em 1366, 3 colunas de 84 px em 375 e 5 colunas de 220 px em 1920.)
* Mudança: (1) Criar src/hooks/useColunasPorLargura.ts com `useColunasPorLargura({ maximo, recuo = 0, vao = 16 })`, que devolve `{ medirRef, colunas }`. `medirRef` é uma ref de função que liga um ResizeObserver ao elemento e guarda `clientWidth`; `minimo` = 160 quando `maximo` é 6 ou 8 (grade densa pedida pela pessoa) e 220 nos demais; `colunas = Math.max(2, Math.min(maximo, Math.floor((clientWidth - recuo + vao) / (minimo + vao))))`; com largura 0 ou sem ResizeObserver (testes), devolve `maximo`. (2) Em VirtualizedProductGrid.tsx, ligar `medirRef` na div interna de altura total (a que tem `position: "relative"` e `padding: "1rem"`), com recuo 32; gridMetrics recebe `colunas` no lugar de `columns` e a visão em lista continua com 1. (3) No mesmo arquivo, vão entre colunas `effectiveColumns >= 8 ? 16 : effectiveColumns >= 6 ? 24 : 32` → `16`; `paddingLeft: "0.5rem", paddingRight: "1.5rem"` → `paddingLeft: "1rem", paddingRight: "1rem"`. (4) Em FiltersPage.tsx 165, coluna de filtros `w-80` → `w-[17rem]` (272 px): com w-72 a terceira coluna de 220 px não cabe em 1366 quando a barra de rolagem do Windows ocupa espaço. (5) Em ProductCard.tsx 265, linha do código e do fornecedor: `flex items-center justify-between gap-2` → `flex flex-wrap items-center justify-between gap-x-2 gap-y-1`, para o código do produto não sair cortado no celular. ColumnSelector.tsx não muda: a escolha da pessoa vira o máximo.
* Arquivos: `src/hooks/useColunasPorLargura.ts`, `src/components/products/VirtualizedProductGrid.tsx`, `src/pages/FiltersPage.tsx`, `src/components/products/ProductCard.tsx`
* Aceite: Em /produtos, sem escolha salva de colunas: 2 colunas em 375 (hoje 3), 3 em 1366 (hoje 5) e 5 em 1920, com cartão ≥ 220 px em 1366 e 1920 (hoje 110 px em 1366), inclusive com barra de rolagem visível; em 375 o código do produto aparece inteiro (scrollWidth = clientWidth); `test -f src/hooks/useColunasPorLargura.ts` passa (hoje falha).
* Impacto: A · Esforço: M · Risco: M
* Depende de: —
* Status: [ ]

### E023 — Dar largura mínima aos cartões de Novidades, Reposição e Favoritos

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Duas cópias da mesma tabela de classes abrem 5 colunas pelo tamanho da janela, e em Novidades sobram 115 px por cartão ao lado do painel "+ Recentes".
* Usuário percebe: Preço e selo de estoque aparecem inteiros dentro do cartão em Novidades, Reposição e Favoritos.
* Evidência: `src/components/novelties/NoveltyProductGrid.tsx:50` · `src/components/novelties/NoveltyProductGrid.tsx:408` · `src/components/replenishments/VirtualizedReplenishmentGrid.tsx:11` · `src/components/replenishments/VirtualizedReplenishmentGrid.tsx:90` · `src/components/replenishments/ReplenishmentProductGrid.tsx:118` · `src/pages/FavoritesPage.tsx:757` (2 cópias da tabela de colunas em 3 telas (11 linhas citam as duas funções, em 4 arquivos). Em /novidades 1366, 33 de 33 selos de estoque passam da borda do cartão, em até 76 px.) — NÃO VERIFICADO VISUALMENTE
* Mudança: Usar o hook useColunasPorLargura criado em E022 e apagar getGridColsClass e getGridGapClass das duas cópias. (1) NoveltyProductGrid.tsx: em NoveltyGrid, `ref={medirRef}`, `className="grid gap-4"` e `` style={{ gridTemplateColumns: `repeat(${colunas}, minmax(0, 1fr))` }} ``, com maximo = props.columns. (2) FavoritesPage.tsx, grade `favorites-list`: o mesmo, com maximo = gridColumns. (3) VirtualizedReplenishmentGrid.tsx: `medirRef` na div interna de altura total; numCols = colunas; a linha usa `className="grid gap-x-4 pb-4"` e o mesmo gridTemplateColumns; trocar `` height: `${virtualRow.size}px` `` por `ref={virtualizer.measureElement}` + `data-index={virtualRow.index}`, para a altura seguir o conteúdo; estimateSize fica em 340 como estimativa; apagar também colsToNum e effectiveCols, que ficam sem uso. (4) ReplenishmentProductGrid.tsx: tirar as duas funções da importação e dar à grade de carregamento `medirRef`, `grid gap-4` e o mesmo gridTemplateColumns.
* Arquivos: `src/components/novelties/NoveltyProductGrid.tsx`, `src/components/replenishments/VirtualizedReplenishmentGrid.tsx`, `src/components/replenishments/ReplenishmentProductGrid.tsx`, `src/pages/FavoritesPage.tsx`
* Aceite: `rg -n "getGridColsClass|getGridGapClass" src` sem resultado (hoje 11 linhas); em /novidades 1366, 3 colunas com cartão ≥ 220 px (hoje 5 de 115 px) e nenhum selo de estoque além da borda do cartão (hoje 33 de 33).
* Impacto: M · Esforço: M · Risco: M
* Depende de: E022
* Status: [ ]

### E024 — Quebrar em linhas a barra de busca, filtros e ordem do Catálogo

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O bloco com busca, Filtros, ordenar, predefinições, Selecionar e layout não quebra linha, então passa da largura da tela e é cortado.
* Usuário percebe: Filtros, ordenação, seleção e troca de layout ficam todos visíveis e tocáveis, no celular e no notebook.
* Evidência: `src/pages/FiltersPage.tsx:320` · `src/pages/FiltersPage.tsx:322` · `src/pages/FiltersPage.tsx:326` · `src/pages/FiltersPage.tsx:318` (1 barra. Em 375 ela vai até x=713; em 1366 até x=1613 e a busca encolhe para 122 px; em 1920 cabe em uma linha.)
* Mudança: FiltersPage.tsx, FiltersToolbar: `flex items-center gap-2 flex-1 min-w-0` → `flex min-w-0 grow basis-[48rem] flex-wrap items-center gap-2`; na busca `className="flex-1"` → `className="min-w-0 basis-full sm:min-w-[200px] sm:flex-1 sm:basis-0"`; no ordenar `w-44 sm:w-52 shrink-0` → `min-w-0 flex-1 sm:w-52 sm:flex-none`.
* Arquivos: `src/pages/FiltersPage.tsx`
* Aceite: `rg -n "w-44 sm:w-52 shrink-0" src/pages/FiltersPage.tsx` sem resultado (hoje 1); em /produtos a 375, 1366 e 1920 a borda direita de todo botão e campo da barra fica dentro do conteúdo (hoje 713 em 375 e 1613 em 1366) e a busca tem ≥ 200 px a partir de 640.
* Impacto: A · Esforço: P · Risco: M
* Depende de: —
* Status: [ ]

### E025 — Impedir que preço e selo de estoque se atropelem no cartão

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Preço e estoque dividem uma linha que não quebra e o selo não tem trava, então "Em estoque" vira duas linhas e o preço alto é cortado.
* Usuário percebe: O selo de estoque fica numa linha só e o preço aparece inteiro, mesmo quando o valor é alto.
* Evidência: `src/components/products/ProductCard.tsx:226` · `src/components/products/ProductCard.tsx:228` · `src/components/novelties/NoveltyCards.tsx:57` · `src/components/novelties/NoveltyCards.tsx:62` · `src/components/replenishments/ReplenishmentCards.tsx:162` · `src/components/replenishments/ReplenishmentCards.tsx:176` (3 cartões com o mesmo trecho (Catálogo, Novidades e Reposição). Na página inicial em 1366, 24 de 24 selos com 2 linhas (43 px de altura); em /produtos o mesmo em 1366 e em quase todos em 1920.)
* Mudança: Em ProductCard.tsx, NoveltyCards.tsx e ReplenishmentCards.tsx: na linha de preço, `flex items-end justify-between pt-0.5 sm:pt-1` → `flex flex-wrap items-end justify-between gap-x-2 gap-y-1 pt-0.5 sm:pt-1`; no selo do cartão em grade, `stock-indicator text-[10px] sm:text-xs` → `stock-indicator whitespace-nowrap text-xs`. Para os cartões da mesma fileira terminarem juntos, somar "h-full" à classe do cartão: ProductCard.tsx "group relative overflow-hidden" → "group relative h-full overflow-hidden"; NoveltyCards.tsx (cartão em grade) e ReplenishmentCards.tsx "group cursor-pointer overflow-hidden" → "group h-full cursor-pointer overflow-hidden".
* Arquivos: `src/components/products/ProductCard.tsx`, `src/components/novelties/NoveltyCards.tsx`, `src/components/replenishments/ReplenishmentCards.tsx`
* Aceite: `rg -n "flex items-end justify-between pt-0.5 sm:pt-1" src/components/products/ProductCard.tsx src/components/novelties/NoveltyCards.tsx src/components/replenishments/ReplenishmentCards.tsx` sem resultado (hoje 3); em /produtos e /novidades com dados extremos, a 375, 1366 e 1920, selo com altura ≤ 24 px (hoje 43) e sem tocar o preço. Em /produtos, /novidades e / nas três larguras, os cartões da mesma fileira têm a mesma altura (diferença ≤ 1 px; hoje até 21 px em /produtos e /novidades a 1920).
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E026 — Fixar as abas do produto e o topo da Loja ao rolar a página

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: `overflow-x-hidden` cria uma área de rolagem própria, então as abas do produto e a foto descem sobre o conteúdo e, como o topo da Loja, não ficam presas ao rolar.
* Usuário percebe: As abas do produto param de cobrir as etiquetas e a foto e seguem à mão durante a leitura; na Loja, busca e carrinho acompanham a rolagem.
* Evidência: `src/pages/ProductDetail.tsx:348` · `src/pages/product-detail/ProductDetailHero.tsx:59` · `src/pages/sicoob/StorePage.tsx:244` · `src/components/products/ProductSectionNav.tsx:70` · `src/pages/product-detail/ProductDetailHeroSections.tsx:112` · `src/pages/sicoob/StorePage.tsx:251` (3 contêineres. Em 1366: abas em y=233 (certo 196), foto em y=349 (certo 269). Em 375: abas em y=221 (certo 168). Na Loja, após rolar 900 px, o topo está em y=-771.)
* Mudança: (1) `overflow-x-hidden` → `overflow-x-clip` em ProductDetail.tsx, ProductDetailHero.tsx e StorePage.tsx (o MainLayout já usa clip). (2) Loja: `sticky top-0 z-40` → `sticky top-[var(--header-h,56px)] z-30`. (3) Com as abas voltando a grudar, dar o recuo certo a elas e à foto: em ProductSectionNav.tsx, manter `sticky top-[calc(var(--header-h,56px)+var(--breadcrumb-h,0px))]` e somar `md:top-[calc(var(--header-h,56px)+3.5rem)]` (abaixo da barra fixa do produto, de 49 px); em ProductDetailHeroSections.tsx, `lg:top-20` → `lg:top-[calc(var(--header-h,56px)+7rem)]`.
* Arquivos: `src/pages/ProductDetail.tsx`, `src/pages/product-detail/ProductDetailHero.tsx`, `src/pages/product-detail/ProductDetailHeroSections.tsx`, `src/components/products/ProductSectionNav.tsx`, `src/pages/sicoob/StorePage.tsx`
* Aceite: `rg -n "overflow-x-hidden" src/pages/ProductDetail.tsx src/pages/product-detail/ProductDetailHero.tsx src/pages/sicoob/StorePage.tsx` sem resultado (hoje 3); em /produto/:id 1366, sem rolar, a foto começa na altura da coluna da direita (diferença ≤ 4 px, hoje 80); após rolar 350 px as abas não cobrem a foto e após 900 px seguem visíveis; na Loja, após 900 px, o topo está em y ≥ 48 (hoje -771).
* Impacto: M · Esforço: P · Risco: M
* Depende de: —
* Status: [ ]

### E027 — Fazer caber Carrinho, Orçamento e Comparar no cartão de preço do produto

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Os dois botões ficam lado a lado com 32 px de recuo interno cada num espaço de 235 px, e a linha de Favoritar e Comparar também não quebra.
* Usuário percebe: Carrinho, Orçamento e Comparar aparecem inteiros dentro do cartão de preço, prontos para clicar.
* Evidência: `src/pages/product-detail/ProductDetailHeroSections.tsx:205` · `src/pages/product-detail/ProductDetailHeroSections.tsx:210` · `src/pages/product-detail/ProductDetailHeroSections.tsx:208` · `src/pages/product-detail/ProductDetailHeroSections.tsx:237` (4 botões em 2 linhas. Em 1366 (cartão até x=1027), Orçamento termina em 1088 (+61) e Comparar em 1121 (+94); em 375 (cartão até 363), Comparar termina em 385 (+22). Em 1920 cabe.)
* Mudança: ProductDetailHeroSections.tsx: `flex gap-2.5` → `flex flex-wrap gap-2`; nos dois botões `flex-1 basis-0` → `flex-1 basis-[8rem] px-3`; na linha de Favoritar e Comparar, `flex items-center gap-3 pt-2` → `flex flex-wrap items-center gap-x-3 gap-y-1 pt-2`.
* Arquivos: `src/pages/product-detail/ProductDetailHeroSections.tsx`
* Aceite: `rg -n "flex-1 basis-0" src/pages/product-detail/ProductDetailHeroSections.tsx` sem resultado (hoje 2); em /produto/:id a 375, 1366 e 1920, a borda direita de Orçamento e de Comparar fica dentro do cartão de preço (hoje +61 e +94 px em 1366).
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E028 — Quebrar em linhas os atalhos e o envio por WhatsApp do produto

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A faixa de quatro atalhos mais o botão de envio não quebra linha e é cortada pela coluna.
* Usuário percebe: No celular dá para enviar o produto pelo WhatsApp e tocar em todos os atalhos.
* Evidência: `src/components/products/ProductQuickActions.tsx:44` · `src/components/products/ProductQuickActions.tsx:105` · `src/components/products/ShareActions.tsx:60` (4 atalhos e 1 botão de envio. Em 375 (coluna até x=363) o WhatsApp vai de 466 a 680 (+317) e Nicho termina em 458 (+95); em 1366 (até 1326) o WhatsApp termina em 1412 (+86). Em 1920 cabe.)
* Mudança: ProductQuickActions.tsx: grupo dos atalhos `flex items-center gap-2 flex-1` → `grid w-full min-w-0 grid-cols-2 gap-2 sm:grid-cols-4 2xl:flex-1`; linha externa `flex items-center gap-2 pt-2 w-full` → `flex w-full flex-col gap-2 pt-2 2xl:flex-row 2xl:items-center`. ShareActions.tsx: `inline-flex rounded-md shadow-sm` → `flex w-full rounded-md shadow-sm 2xl:w-auto` e somar `flex-1` ao className do botão principal ("Enviar - WhatsApp").
* Arquivos: `src/components/products/ProductQuickActions.tsx`, `src/components/products/ShareActions.tsx`
* Aceite: `rg -n "flex items-center gap-2 flex-1" src/components/products/ProductQuickActions.tsx` sem resultado (hoje 1); em /produto/:id a 375, 1366 e 1920, os 4 atalhos e o botão de WhatsApp terminam dentro da coluna (hoje +317 px em 375 e +86 px em 1366).
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E029 — Deixar legíveis a busca e o "Ver carrinho" da Loja no tema escuro

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A Loja tem cores claras fixas, mas a busca e o botão herdam o fundo do tema, e no escuro o texto verde-escuro fica sobre preto.
* Usuário percebe: No tema escuro, a busca e o botão "Ver carrinho" da Loja ficam nítidos como o resto da página.
* Evidência: `src/pages/sicoob/StorePage.tsx:263` · `src/pages/sicoob/StorePage.tsx:272` (2 controles. Texto rgb(23,62,64) sobre rgb(14,14,16): contraste 1,65:1; texto de exemplo da busca: 2,91:1 (mínimo 4,5:1).)
* Mudança: StorePage.tsx. Busca: `h-11 rounded-full border-[#D6E4E2] pl-11` → `h-11 rounded-full border-[#D6E4E2] bg-white pl-11 text-[#003641] placeholder:text-[#4D6869]`. Botão "Ver carrinho": `rounded-full border-[#C9DBD9]` → `rounded-full border-[#C9DBD9] bg-white text-[#003641] hover:bg-[#E3F5F2] hover:text-[#003641]`. São as cores que a página já usa.
* Arquivos: `src/pages/sicoob/StorePage.tsx`
* Aceite: Em /loja no tema escuro, contraste ≥ 4,5:1 no texto da busca, no texto de exemplo e no botão (hoje 1,65, 2,91 e 1,65); `rg -c "bg-white pl-11" src/pages/sicoob/StorePage.tsx` = 1 (hoje sem resultado).
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E030 — Limitar as colunas da vitrine e da coleção ao espaço disponível

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O número de colunas vem da largura da janela e ignora a coluna de categorias, então em 1366 a página inicial abre 5 colunas de 132 px.
* Usuário percebe: Na página inicial e nas coleções, os produtos ficam largos o bastante para ler nome, preço e botão no notebook.
* Evidência: `src/components/products/ProductGrid.tsx:94` · `src/components/catalog/CatalogContent.tsx:229` · `src/pages/Index.tsx:154` (1 grade usada em 2 telas (página inicial e coleção). Em 1366: 5 colunas de 132 px na inicial e de 180 px na coleção; na inicial, 48 textos passam da borda, em até 77 px.)
* Mudança: ProductGrid.tsx: apagar o mapa `columnClasses` e usar o hook useColunasPorLargura criado em E022, com maximo = columns: `ref={medirRef}` na div de role="grid", `className="grid w-full gap-4"` (no lugar de gap-4, gap-5 ou gap-6 conforme a coluna) e `style={{ gridTemplateColumns: `repeat(${colunas}, minmax(0, 1fr))` }}`. O hook é chamado antes dos retornos de carregamento e de lista vazia.
* Arquivos: `src/components/products/ProductGrid.tsx`
* Aceite: `rg -n "columnClasses" src/components/products/ProductGrid.tsx` sem resultado (hoje 2); em 1366 com categorias abertas, 3 colunas e cartão ≥ 220 px na página inicial (hoje 5 de 132 px); em 375, 2 colunas.
* Impacto: A · Esforço: P · Risco: M
* Depende de: E022
* Status: [ ]

### E031 — Mostrar inteiro o texto do botão de adicionar no cartão de produto

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O rótulo "Adicionar ao orçamento" não quebra linha e o recuo lateral de 32 px não cabe no cartão.
* Usuário percebe: O botão principal de cada produto mostra "Adicionar ao orçamento" por inteiro, no celular e no computador.
* Evidência: `src/components/products/ProductCard.tsx:270` · `src/components/products/ProductCard.tsx:270` · `src/components/ui/button.tsx:9` (24 de 24 botões cortados na página inicial em 375 (22 px) e em 1366 (45 px); em /produtos passam 63 px em 375 e 55 px em 1366.)
* Mudança: ProductCard.tsx, no className do QuickAddToQuote: `min-h-11 w-full rounded-full` → `h-auto min-h-11 w-full whitespace-normal rounded-full px-3 leading-tight [&_svg]:hidden sm:[&_svg]:block`. O texto completo fica em todas as telas e quebra em 2 linhas quando preciso; o ícone some só no celular. button.tsx não muda.
* Arquivos: `src/components/products/ProductCard.tsx`
* Aceite: Na página inicial em 360, 375, 1366 e 1920, scrollWidth ≤ clientWidth em todos os botões `[data-testid=product-card-quote-trigger]` (hoje 0 de 24 em 375 e em 1366).
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E032 — Manter total e Gerar Orçamento na tela com nome de cooperativa longo

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A coluna da esquerda do carrinho não pode encolher e empurra a coluna do total para fora da janela.
* Usuário percebe: O total e o botão Gerar Orçamento ficam sempre à vista, mesmo com nome de cooperativa comprido.
* Evidência: `src/pages/SellerCartsPage.tsx:276` · `src/pages/SellerCartsPage.tsx:277` · `src/pages/SellerCartsPage.tsx:259` · `src/pages/SellerCartsPage.tsx:316` · `src/pages/SellerCartsPage.tsx:320` (2 grades. Em 1366 com dados extremos: coluna esquerda de 1062 px (cabem 634) e coluna do total de x=1398 a 1738, fora da janela de 1366.)
* Mudança: SellerCartsPage.tsx: nas linhas 259 e 276, `xl:grid-cols-[1fr_340px]` → `xl:grid-cols-[minmax(0,1fr)_340px]`; na 277, `space-y-4` → `min-w-0 space-y-4`; em CartCompanyIdentity, `flex min-w-0 items-center gap-3` → `flex min-w-0 items-center gap-3 sm:flex-1` e a div do nome `min-w-0` → `min-w-0 flex-1`; na cidade, `flex items-center gap-1 truncate` → `flex min-w-0 items-center gap-1`, MapPin com `shrink-0` e o texto dentro de `<span className="truncate">`.
* Arquivos: `src/pages/SellerCartsPage.tsx`
* Aceite: `rg -n 'grid-cols-\[1fr_340px\]' src/pages/SellerCartsPage.tsx` sem resultado (hoje 2); com nome de 90 caracteres a 1366 px, a borda direita do cartão Subtotal fica em x ≤ 1310 (hoje 1738).
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E033 — Subir as barras de resumo do celular para cima do menu inferior

* Onda: 1 Quebras de design
* Tipo: Padronização
* Problema: Três barras fixas de resumo ficam coladas no pé da tela, atrás ou disputando o lugar do menu inferior, que tem 57 px de altura.
* Usuário percebe: No celular, o botão Gerar Orçamento e os resumos do kit e do simulador ficam inteiros acima do menu.
* Evidência: `src/components/cart/cart-utils/CartMobileSheet.tsx:28` · `src/components/kit-builder/KitMobileSummaryBar.tsx:43` · `src/components/simulator/wizard/MobilePersonalizationSummary.tsx:36` · `src/pages/SellerCartsPage.tsx:130` (3 barras. Em 375x812 o menu ocupa y=755 a 812; Gerar Orçamento vai de 748 a 792 (7 px livres de 44) e a barra do kit de 743 a 812 (12 px livres de 69).) — NÃO VERIFICADO VISUALMENTE
* Mudança: Nas 3 barras, `fixed bottom-0 left-0 right-0` → `fixed bottom-[calc(var(--nav-h)+env(safe-area-inset-bottom))] left-0 right-0 transition-[bottom] duration-300` (a variável --nav-h vem da E016: 56 px no celular, 64 a partir de 640 px e 0 quando o menu some ao rolar); na do simulador, `z-50` → `z-40` e `safe-bottom` removido. CartMobileSheet.tsx: apagar o `style` de paddingBottom e somar `pb-3` ao className. Folga no fim da página: o layout já soma 96 px, então basta SellerCartsPage.tsx 130, `pb-24` → `pb-24 sm:pb-24`, e SimuladorWizard.tsx 414, `pb-24` → `pb-24 sm:pb-24` e `md:pb-6` → `lg:pb-6`, porque a barra dele aparece até 1023 px. KitBuilderPage não muda.
* Arquivos: `src/components/cart/cart-utils/CartMobileSheet.tsx`, `src/components/kit-builder/KitMobileSummaryBar.tsx`, `src/components/simulator/wizard/MobilePersonalizationSummary.tsx`, `src/pages/SellerCartsPage.tsx`, `src/pages/SimuladorWizard.tsx`
* Aceite: `rg -n "fixed bottom-0 left-0 right-0" src/components/cart/cart-utils/CartMobileSheet.tsx src/components/kit-builder/KitMobileSummaryBar.tsx src/components/simulator/wizard/MobilePersonalizationSummary.tsx` sem resultado (hoje 1 em cada); em /carrinhos a 375 px, a base do botão Gerar Orçamento fica em y ≤ 755 com o menu visível (hoje 792). Rolando até o fim, quando o menu some, a base da barra encosta em y = 812, e os botões flutuantes de voltar e de voltar ao topo terminam acima do topo dela (y ≤ 651).
* Impacto: A · Esforço: P · Risco: B
* Depende de: E016
* Status: [ ]

### E034 — Mostrar o nome e todos os botões no cartão do kit

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Quatro colunas em 998 px deixam o cartão estreito demais para ícone, nome e dois botões na mesma linha.
* Usuário percebe: O nome do kit aparece inteiro, em até duas linhas, e os botões do cartão ficam todos visíveis, inclusive Excluir.
* Evidência: `src/pages/KitLibraryPage.tsx:209` · `src/pages/KitLibraryPage.tsx:222` · `src/pages/KitLibraryPage.tsx:257` · `src/pages/KitLibraryPage.tsx:299` · `src/pages/KitLibraryPage.tsx:336` · `src/components/kit-library/KitCardSkeleton.tsx:41` · `src/components/kit-library/KitCard.tsx:115` · `src/components/kit-library/KitCard.tsx:139` (6 grades iguais (5 na página e 1 no carregamento). Em 1366 o nome tem 42 px para 358 px de texto e os botões passam até 71 px do cartão; em 375 com valor alto passam 40 px; em 1920 o nome tem 180 px.)
* Mudança: KitLibraryPage.tsx (209, 222, 257, 299, 336) e KitCardSkeleton.tsx (41): `lg:grid-cols-3 xl:grid-cols-4` → `xl:grid-cols-3 2xl:grid-cols-4`. KitCard.tsx: (1) quando `selectable`, mostrar \<KitHeaderActions> no fim da linha do Comparar, dentro de `<div className="ml-auto">`; sem `selectable`, ele continua onde está; (2) ícone `w-12 h-12` → `h-10 w-10`; (3) nome `font-display font-semibold truncate` → `font-display text-base font-semibold line-clamp-2 break-words`; (4) rodapé `flex items-end justify-between pt-2` → `flex flex-wrap items-end justify-between gap-2 pt-2`; (5) botões do rodapé `flex items-center gap-1` → `ml-auto flex items-center gap-0.5`.
* Arquivos: `src/pages/KitLibraryPage.tsx`, `src/components/kit-library/KitCardSkeleton.tsx`, `src/components/kit-library/KitCard.tsx`
* Aceite: `rg -n "lg:grid-cols-3 xl:grid-cols-4" src/pages/KitLibraryPage.tsx src/components/kit-library/KitCardSkeleton.tsx` sem resultado (hoje 5 + 1); em /meus-kits a 375, 1366 e 1920, inclusive com valor alto, todo botão termina dentro do cartão e nenhum nome de kit de até 24 caracteres é cortado (hoje 42 px de largura em 1366).
* Impacto: M · Esforço: M · Risco: B
* Depende de: —
* Status: [ ]

### E035 — Devolver o nome do kit e o botão Salvar ao cabeçalho do montador

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Os botões do cabeçalho não encolhem nem quebram, então o campo do nome fica com largura zero.
* Usuário percebe: Dá para ver e escrever o nome do kit no notebook, e o botão Salvar fica ao alcance no celular.
* Evidência: `src/components/kit-builder/KitBuilderHeader.tsx:127` · `src/components/kit-builder/KitBuilderHeader.tsx:138` · `src/components/kit-builder/KitBuilderHeader.tsx:102` · `src/components/kit-builder/KitBuilderHeader.tsx:103` · `src/components/kit-builder/KitIdentityPicker.tsx:104` · `src/components/kit-builder/KitShareLinkDialog.tsx:77` (Campo Nome do kit: 0 px em 1366 e em 375, 533 px em 1920. Em 375 os botões vão de x=112 a 637 (Salvar em 396 a 505, Novo kit em 513 a 637).)
* Mudança: KitBuilderHeader.tsx: linha da identidade `flex items-center gap-3 mb-3` → `flex flex-wrap items-center gap-3 mb-3`; bloco do nome `flex-1 min-w-0` → `flex-1 min-w-[200px]`; grupo de botões `flex items-center gap-2 shrink-0` → `flex min-w-0 flex-wrap items-center gap-2`. Mostrar os rótulos só de 1536 px para cima: Biblioteca (103) e template (96) em KitBuilderHeader.tsx e Compartilhar em KitShareLinkDialog.tsx, `hidden md:inline` → `hidden 2xl:inline`; Identidade em KitIdentityPicker.tsx, `hidden sm:inline` → `hidden 2xl:inline`. Os quatro botões já têm nome acessível.
* Arquivos: `src/components/kit-builder/KitBuilderHeader.tsx`, `src/components/kit-builder/KitIdentityPicker.tsx`, `src/components/kit-builder/KitShareLinkDialog.tsx`
* Aceite: `rg -n 'gap-2 shrink-0"><HistoryActions' src/components/kit-builder/KitBuilderHeader.tsx` sem resultado (hoje 1); em /montar-kit a 375 e 1366 px, o campo Nome do kit tem ≥ 200 px (hoje 0) e Salvar e Novo kit terminam dentro da tela.
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E036 — Fazer a quantidade do simulador caber na tela do celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O cartão de quantidade tem 539 px, não quebra e não rola; a página corta a sobra.
* Usuário percebe: No celular dá para tocar em todas as quantidades prontas e digitar a sua.
* Evidência: `src/components/simulator/wizard/StepProduct.tsx:106` · `src/components/simulator/wizard/StepProduct.tsx:110` · `src/components/simulator/wizard/StepProduct.tsx:132` (1 cartão. Em 375 ele vai de x=24 a 563; o botão 1k fica em 390 a 434 e o campo em 450 a 546, os dois fora da tela.)
* Mudança: StepProduct.tsx: cartão `flex items-center gap-4 shrink-0` → `flex w-full flex-wrap items-center gap-3 sm:w-auto sm:shrink-0 sm:gap-4`; grupo dos botões `flex gap-1.5` → `flex flex-wrap gap-1.5`. O campo continua com `w-24` e os botões com `min-w-[44px]`, que já existem.
* Arquivos: `src/components/simulator/wizard/StepProduct.tsx`
* Aceite: `rg -n 'items-center gap-4 shrink-0' src/components/simulator/wizard/StepProduct.tsx` sem resultado (hoje 1); em /simulador a 375 px, o botão 1k e o campo de quantidade terminam em x ≤ 351 (hoje 434 e 546).
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E037 — Fazer os botões de exportação de Pedidos caberem no celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A linha "Mostrando N pedidos" + dois botões não quebra e empurra "Exportação em Lote" para fora do cartão.
* Usuário percebe: No celular, "Exportar" e "Exportação em Lote" aparecem inteiros dentro do cartão.
* Evidência: `src/pages/OrdersPage.tsx:83` · `src/pages/OrdersPage.tsx:87` (2 botões. "Exportação em Lote" vai de x=241 a 429 numa tela de 375 (54 px fora).)
* Mudança: OrdersPage.tsx, OrdersToolbar: linha 83, `flex items-center justify-between gap-2 border-t pt-4` → `flex flex-col gap-2 border-t pt-4 sm:flex-row sm:items-center sm:justify-between`; linha 87 (grupo dos botões), `flex items-center gap-2` → `flex flex-wrap items-center gap-2`.
* Arquivos: `src/pages/OrdersPage.tsx`
* Aceite: `rg -n "flex items-center justify-between gap-2 border-t pt-4" src/pages/OrdersPage.tsx` sem resultado (hoje 1); em /pedidos a 360 e 375 px, os dois botões terminam dentro do cartão (em 375, x ≤ 334; hoje 429) e nenhum texto é cortado.
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E038 — Manter situação e valor inteiros no cartão de pedido do celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Situação e valor dividem uma linha sem limite: a etiqueta não tem `whitespace-nowrap` e o bloco do valor não encolhe.
* Usuário percebe: No celular, a situação do pedido fica numa linha só e o valor aparece completo, mesmo quando é alto.
* Evidência: `src/components/orders/OrderCard.tsx:124` · `src/components/orders/OrderCard.tsx:126` · `src/components/orders/OrderCard.tsx:143` · `src/components/orders/OrderCard.tsx:137` (Em 375, etiquetas com 2 a 3 linhas (39 e 55 px, contra 22 de uma linha) e cartões de 161 a 214 px de altura; com dados extremos o valor passa até 23 px da borda do cartão.)
* Mudança: OrderCard.tsx: linha 124, `flex items-center justify-between sm:justify-end gap-6 flex-shrink-0` → `flex flex-wrap items-center justify-between gap-x-6 gap-y-2 sm:flex-nowrap sm:justify-end sm:flex-shrink-0`; na etiqueta (126), somar `whitespace-nowrap`; no grupo de duplicar e valor (137), `flex items-center gap-4` → `ml-auto flex items-center gap-4 sm:ml-0`; no valor (143), `text-right` → `min-w-0 text-right`.
* Arquivos: `src/components/orders/OrderCard.tsx`
* Aceite: `rg -n "gap-6 flex-shrink-0" src/components/orders/OrderCard.tsx` sem resultado (hoje 1); em /pedidos a 360 e 375 px, toda etiqueta de situação tem altura ≤ 24 px (hoje até 55) e nenhum valor passa da borda do cartão (x=350 em 375; hoje 372).
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E039 — Mostrar o nome dos itens do pedido no celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A linha do item põe foto, nome e valores lado a lado; o nome é o único que encolhe e some.
* Usuário percebe: No celular, dá para ler o nome de cada brinde do pedido, com quantidade e valor logo abaixo.
* Evidência: `src/components/orders/detail/OrderItemsList.tsx:25` · `src/components/orders/detail/OrderItemsList.tsx:37` · `src/components/orders/detail/OrderItemsList.tsx:30` · `src/components/orders/detail/OrderItemsList.tsx:32` · `src/components/orders/detail/OrderItemsList.tsx:42` (A 375 px, 18 de 18 nomes de item cortados (sobram 33 a 74 px para nomes que pedem 130 a 193 px); com textos muito longos o nome some.)
* Mudança: OrderItemsList.tsx. l.25: "flex items-center gap-4 p-3 rounded-lg border border-border/50 bg-muted/20" → "grid grid-cols-[3rem_minmax(0,1fr)] items-start gap-x-3 gap-y-1 rounded-lg border border-border/50 bg-muted/20 p-3 sm:flex sm:items-center sm:gap-4". l.30 (foto) e l.32 (quadro sem foto): "w-14 h-14" → "row-span-2 h-12 w-12 shrink-0 sm:h-14 sm:w-14" (demais classes iguais). l.37: "font-medium text-sm truncate" → "line-clamp-2 text-sm font-medium", com title={item.product_name}. l.42: "text-right" → "col-start-2 flex flex-wrap items-baseline justify-between gap-x-2 whitespace-nowrap tabular-nums sm:block sm:shrink-0 sm:text-right".
* Arquivos: `src/components/orders/detail/OrderItemsList.tsx`
* Aceite: `rg --no-ignore -n 'text-sm truncate' src/components/orders/detail/OrderItemsList.tsx` não retorna linha (hoje 1). A 375 px em /pedidos/:id, nenhum nome de item tem scrollWidth > clientWidth (hoje 18 de 18).
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E040 — Dar a linha inteira do painel às listas de alertas, clientes e relatórios agendados

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: As três listas ficam fora da relação de largura total e caem em colunas de um terço: em "Relatórios Agendados" as etiquetas não quebram, o conteúdo sai do cartão e a grade estica os vizinhos até a mesma altura.
* Usuário percebe: O painel fica mais curto, e cada relatório agendado aparece inteiro, em uma linha fácil de ler.
* Evidência: `src/pages/CustomizableDashboard.tsx:278` · `src/pages/CustomizableDashboard.tsx:373` · `src/components/reports/ScheduledReportsManager.tsx:142` (A 1366 px: cartão de 301 px de largura por 3024 px de altura, conteúdo até x=1347 (69 px fora do cartão); 2 vizinhos esticados a 3024 px para mostrar um número; página de 6581 px.)
* Mudança: CustomizableDashboard.tsx l.278 (fullWidthIds): acrescentar 'smart-alerts', 'my-clients' e 'scheduled-reports'. A ordem escolhida pela pessoa continua valendo entre os blocos de linha inteira. ScheduledReportsManager.tsx: linha do cabeçalho (acima do CardTitle) "flex items-center justify-between" → "flex flex-wrap items-center justify-between gap-2"; l.142 "flex items-center gap-3 p-3 rounded-lg border bg-card" → "flex flex-wrap items-center gap-3 rounded-lg border bg-card p-3"; coluna do texto "flex-1 min-w-0" → "min-w-0 flex-1 basis-40"; linha do nome "flex items-center gap-2" → "flex flex-wrap items-center gap-2"; l.159 "flex items-center gap-3 mt-1 text-[10px] text-muted-foreground" → "mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground"; o \<span> do e-mail recebe "min-w-0 [overflow-wrap:anywhere]". A quantidade de itens da lista não muda.
* Arquivos: `src/pages/CustomizableDashboard.tsx`, `src/components/reports/ScheduledReportsManager.tsx`
* Aceite: `rg --no-ignore -c "'scheduled-reports',$" src/pages/CustomizableDashboard.tsx` dá 1 (hoje não retorna linha). A 1366 px em /dashboard: "Relatórios Agendados" mede pelo menos 930 px de largura (hoje 301), nada nele passa de x=1278 (hoje 1347) e a página fica com no máximo 5400 px (hoje 6581).
* Impacto: M · Esforço: M · Risco: B
* Depende de: —
* Status: [ ]

### E041 — Impedir o painel de passar da largura do celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A grade dos cartões não declara coluna no celular; a coluna automática cresce até o conteúdo mais largo.
* Usuário percebe: No celular, todos os cartões do painel cabem na largura da tela.
* Evidência: `src/pages/CustomizableDashboard.tsx:373` (A 375 px, os cartões da grade vão de x=36 a x=631 (limite útil 363; 268 px fora).)
* Mudança: CustomizableDashboard.tsx l.373: "grid gap-4 md:grid-cols-2 lg:grid-cols-3" → "grid grid-cols-1 items-start gap-4 md:grid-cols-2 lg:grid-cols-3 `[&>*]`:min-w-0".
* Arquivos: `src/pages/CustomizableDashboard.tsx`
* Aceite: A 375 px em /dashboard, nenhum cartão da grade termina depois de x=363 (hoje 631). `rg --no-ignore -c 'grid grid-cols-1 items-start' src/pages/CustomizableDashboard.tsx` dá 1 (hoje não retorna linha).
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E042 — Fazer os indicadores de Clientes caberem no celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Cada indicador põe ícone e texto lado a lado em meia tela, e o bloco de texto não tem `min-w-0`.
* Usuário percebe: No celular, os cinco números de Clientes aparecem inteiros dentro dos cartões.
* Evidência: `src/pages/ClientsPage.tsx:358` · `src/pages/ClientsPage.tsx:361` · `src/pages/ClientsPage.tsx:366` (A 375 px, 2 de 5 indicadores passam da borda do cartão: texto até x=362 e x=367 em cartões que terminam em 347; o quinto fica sozinho em meia linha.)
* Mudança: ClientsPage.tsx. l.358: "grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4" → "grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-5". l.360 (Card): acrescentar "last:col-span-2 md:last:col-span-1". l.361: "p-5 flex items-center gap-4" → "flex items-center gap-3 p-4". Caixa do ícone (l.362): acrescentar "hidden shrink-0 sm:block". \<div> do texto: className="min-w-0". Rótulo (l.366): tirar "uppercase tracking-wider". Valor (l.367): acrescentar "tabular-nums max-sm:[overflow-wrap:anywhere]" (sem truncate: número não se corta).
* Arquivos: `src/pages/ClientsPage.tsx`
* Aceite: A 375 px em /clientes, nenhum texto dos 5 indicadores passa da borda do cartão (hoje 2 passam), inclusive com ticket de 9 dígitos. `rg --no-ignore -n 'p-5 flex items-center gap-4' src/pages/ClientsPage.tsx` não retorna linha (hoje 1).
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E043 — Fazer o topo de Notificações quebrar linha no celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Título e botões dividem uma linha sem quebra.
* Usuário percebe: No celular, "Preferências" e "Marcar todas como lidas" aparecem inteiros e podem ser tocados.
* Evidência: `src/pages/NotificationsPage.tsx:24` · `src/pages/NotificationsPage.tsx:44` · `src/pages/NotificationsPage.tsx:29` (A 375 px, o botão "Marcar todas como lidas" vai de x=326 a x=519 (limite útil 363) e a página não rola para o lado; o título ocupa 2 linhas.)
* Mudança: NotificationsPage.tsx. l.24: "flex items-center justify-between" → "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between". l.29 (grupo de botões): "flex items-center gap-2" → "flex flex-wrap items-center gap-2".
* Arquivos: `src/pages/NotificationsPage.tsx`
* Aceite: A 375 px em /notificacoes, os dois botões do topo terminam em x ≤ 363 (hoje 519). `rg --no-ignore -c '<div className="flex items-center justify-between">' src/pages/NotificationsPage.tsx` cai de 2 para 1.
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E044 — Encaixar o cabeçalho do pedido Sicoob sem cortar o botão de aprovar

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Título, selos e até 4 botões ficam numa linha só que não quebra: a 1366 px o número do pedido vira 4 linhas e o botão Aprovar passa da área da tela; a 375 px os botões de decisão ficam fora da vista.
* Usuário percebe: O número do pedido fica em uma linha só e, no celular, Aprovar, Rejeitar e Escalar aparecem inteiros.
* Evidência: `src/pages/sicoob/orders/OrderDetailPage.tsx:269` · `src/pages/sicoob/orders/OrderDetailPage.tsx:269` · `src/pages/sicoob/orders/OrderDetailPage.tsx:269` (A 1366 px: número do pedido em 4 linhas (128 px de altura) e botão Aprovar até x=1360, com limite de 1342. A 375 px: número em 4 linhas e botões até x=1092, com limite de 363.)
* Mudança: OrderDetailPage.tsx l.269: bloco externo "flex items-center gap-4" → "flex flex-wrap items-center gap-x-4 gap-y-3"; o \<div> do título → className="min-w-0 flex-1 basis-64"; linha do título "flex items-center gap-2" → "flex flex-wrap items-center gap-2"; o h1 recebe "whitespace-nowrap"; grupo de botões "ml-auto flex gap-2" → "flex w-full flex-wrap gap-2 xl:ml-auto xl:w-auto"; apagar o texto de 8 px "Relatório operacional" sob o botão de exportar (o nome do botão já diz o que ele faz). Nenhuma regra de quem pode aprovar muda.
* Arquivos: `src/pages/sicoob/orders/OrderDetailPage.tsx`
* Aceite: Em /sicoob/pedidos/:id com decisão pendente: a 1366 px o número do pedido ocupa 1 linha e nenhum botão passa de x=1342; a 375 px os botões terminam em x ≤ 363 (hoje 1092). `rg --no-ignore -n 'ml-auto flex gap-2' src/pages/sicoob/orders/OrderDetailPage.tsx` não retorna linha (hoje 1).
* Impacto: A · Esforço: M · Risco: M
* Depende de: —
* Status: [x]

### E045 — Mostrar inteiro o valor digitado no rateio por centro de custo

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O campo de valor, o seletor e a lixeira dividem uma coluna de ~240 px sem quebrar; o valor fica com ~45 px úteis e o botão Salvar rateio passa da borda.
* Usuário percebe: Quem divide o gasto entre centros de custo vê o valor inteiro que digitou, e o botão de salvar fica dentro do cartão.
* Evidência: `src/components/sicoob/orders/OrderCostCenterAllocation.tsx:79` · `src/components/sicoob/orders/OrderCostCenterAllocation.tsx:99` · `src/components/sicoob/orders/OrderCostCenterAllocation.tsx:175` · `src/components/sicoob/orders/OrderCostCenterAllocation.tsx:80` (A 1366 px: campo de valor com 69 px de largura, 19 px livres para o número; botão "Salvar rateio" até x=1378 em cartão que termina em 1317. A 375 px: botão até x=386 em cartão que termina em 338.)
* Mudança: OrderCostCenterAllocation.tsx. Linha 79: 'flex items-end gap-2' → 'flex flex-wrap items-end gap-2'. Linha 80: 'flex-1 space-y-1' → 'min-w-0 basis-full space-y-1' (seletor ocupa a linha toda). Linha 99: 'w-32 space-y-1' → 'min-w-0 flex-1 space-y-1' (valor e lixeira na linha de baixo). Linha 175: 'flex items-center justify-between' → 'flex flex-wrap items-center justify-between gap-2'.
* Arquivos: `src/components/sicoob/orders/OrderCostCenterAllocation.tsx`
* Aceite: A 1366 px em /sicoob/pedidos/:id, o campo de valor tem pelo menos 160 px e mostra '987654321.99' inteiro; o botão "Salvar rateio" termina dentro do cartão (hoje x=1378 para cartão até 1317). `rg --no-ignore -n 'w-32 space-y-1' src/components/sicoob/orders/OrderCostCenterAllocation.tsx` não retorna linha (hoje 1).
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E046 — Quebrar linha entre título e botões no topo de 5 telas do portal

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Em 5 telas o título e os botões dividem uma linha que não quebra: a 375 px o último botão sai da tela ou o título vira uma coluna estreita.
* Usuário percebe: No celular, Novo Pedido, Ver Todos os Pedidos, Novo Orçamento e Nova campanha aparecem inteiros.
* Evidência: `src/pages/sicoob/GestorDashboardPage.tsx:228` · `src/pages/sicoob/vendedor/SellerDashboardPage.tsx:22` · `src/pages/sicoob/vendedor/SellerDashboardPage.tsx:31` · `src/pages/sicoob/orders/OrdersPage.tsx:262` · `src/pages/sicoob/admin/CostCentersPage.tsx:234` · `src/pages/sicoob/admin/CampaignsPage.tsx:811` (5 telas a 375 px (limite útil 363): painel do gestor até x=456; carteira do vendedor 469; pedidos 563; campanhas 371; centros de custo com o título espremido em 126 px.)
* Mudança: GestorDashboardPage:228 e SellerDashboardPage:31: "flex gap-2" → "flex flex-wrap gap-2". OrdersPage:262: "flex items-center gap-2" (o que envolve ExportMenu) → "flex flex-wrap items-center gap-2". SellerDashboardPage:22: "flex items-center justify-between" → "flex flex-col items-start justify-between gap-4 md:flex-row md:items-center". CostCentersPage:234 e CampaignsPage:811: "flex items-start justify-between gap-4" → "flex flex-col items-start gap-4 sm:flex-row sm:justify-between". A lista de orçamentos fica com a E013.
* Arquivos: `src/pages/sicoob/GestorDashboardPage.tsx`, `src/pages/sicoob/vendedor/SellerDashboardPage.tsx`, `src/pages/sicoob/orders/OrdersPage.tsx`, `src/pages/sicoob/admin/CostCentersPage.tsx`, `src/pages/sicoob/admin/CampaignsPage.tsx`
* Aceite: A 375 px nas 5 telas, todo botão do topo termina em x ≤ 363 (hoje até 563). `rg --no-ignore -n '<div className="flex gap-2">' src/pages/sicoob/GestorDashboardPage.tsx src/pages/sicoob/vendedor/SellerDashboardPage.tsx` não retorna linha (hoje 2).
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E047 — Fixar a coluna de ações à direita em 7 tabelas do portal Sicoob

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: No celular as tabelas rolam por dentro e a coluna de ações é a última: os botões ficam fora da vista, sem sinal de que existem.
* Usuário percebe: No celular, o gestor abre a fila e já vê os botões de ver, rejeitar e aprovar ao lado de cada pedido.
* Evidência: `src/pages/sicoob/GestorApprovalsPage.tsx:276` · `src/pages/sicoob/GestorApprovalsPage.tsx:326` · `src/components/sicoob/LimitIncreaseApprovalsCard.tsx:160` · `src/pages/admin/sicoob/tabs/ApprovalDelegationsTab.tsx:368` · `src/pages/sicoob/admin/CostCentersPage.tsx:269` · `src/pages/sicoob/admin/BrandCompetencesPage.tsx:80` · `src/pages/sicoob/admin/CampaignsPage.tsx:302` · `src/pages/sicoob/marketing/BrandArtworkQueuePage.tsx:248` (7 tabelas. A 375 px, sem arrastar, a coluna de ações começa em x=749 (aprovações), 729 (aumento de limite), 791 (delegações), 421 (centros de custo) e 394 (competências); a janela da tabela termina entre x=305 e x=338. Campanhas e fila de artes têm o mesmo código, sem dados para medir.) — NÃO VERIFICADO VISUALMENTE
* Mudança: Na coluna de ações, cabeçalho: "text-right" → "sticky right-0 bg-card bg-gradient-to-r from-primary/5 to-primary/5 px-2 text-right"; em GestorApprovalsPage e LimitIncreaseApprovalsCard, cujo \<TableHeader> usa bg-muted/50, "from-muted/50 to-muted/50" no lugar de "from-primary/5 to-primary/5"; célula: "text-right" → "sticky right-0 bg-card px-2 text-right". Linhas (cabeçalho/célula): GestorApprovalsPage 276/326; LimitIncreaseApprovalsCard 160/77; ApprovalDelegationsTab 368/142; CostCentersPage 269/283; BrandCompetencesPage 80/95; CampaignsPage 302/334; BrandArtworkQueuePage 248/134 (mantém "space-x-1"). A tabela de dentro do diálogo de campanhas não muda.
* Arquivos: `src/pages/sicoob/GestorApprovalsPage.tsx`, `src/components/sicoob/LimitIncreaseApprovalsCard.tsx`, `src/pages/admin/sicoob/tabs/ApprovalDelegationsTab.tsx`, `src/pages/sicoob/admin/CostCentersPage.tsx`, `src/pages/sicoob/admin/BrandCompetencesPage.tsx`, `src/pages/sicoob/admin/CampaignsPage.tsx`, `src/pages/sicoob/marketing/BrandArtworkQueuePage.tsx`
* Aceite: A 375 px em /gestor/aprovacoes, sem arrastar a tabela, os botões ver, rejeitar e aprovar da 1ª linha terminam em x ≤ 313 (hoje começam em 765), e o cabeçalho "Ações" tem a mesma cor do resto do cabeçalho no claro e no escuro. `rg --no-ignore -o 'sticky right-0' src/pages/sicoob/GestorApprovalsPage.tsx src/components/sicoob/LimitIncreaseApprovalsCard.tsx src/pages/admin/sicoob/tabs/ApprovalDelegationsTab.tsx src/pages/sicoob/admin/CostCentersPage.tsx src/pages/sicoob/admin/BrandCompetencesPage.tsx src/pages/sicoob/admin/CampaignsPage.tsx src/pages/sicoob/marketing/BrandArtworkQueuePage.tsx | wc -l` dá 14 (hoje 0).
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E048 — Encaixar a tabela de verbas dos PAs a 1366 px

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: As 8 colunas não cabem: o cadeado de fechar o mês encosta e passa da moldura e o nome do PA fica com ~80 px.
* Usuário percebe: Na tela de verbas, a tabela cabe inteira no notebook e o nome do posto ocupa no máximo duas linhas.
* Evidência: `src/pages/admin/sicoob/tabs/BudgetsTab.tsx:655` · `src/pages/admin/sicoob/tabs/BudgetsTab.tsx:659` · `src/pages/admin/sicoob/tabs/BudgetsTab.tsx:710` · `src/pages/admin/sicoob/tabs/BudgetsTab.tsx:295` · `src/pages/admin/sicoob/tabs/BudgetsTab.tsx:693` (A 1366 px: tabela até x=1327 para moldura em 1309 (1463 com valores de 9 dígitos); nome do posto em até 3 linhas; linha de 126 px em média.)
* Mudança: BudgetsTab.tsx. l.655: "border rounded-md" → "overflow-hidden rounded-md border [&_td]:px-2 [&_th]:px-2". l.659: \<TableHead className="min-w-[140px]">Singular / PA. l.693: \<TableCell className="whitespace-nowrap"> (período). l.710: "w-24" → "w-16". l.291-292: o texto visível vira "Fechada" ou "Aberta", e o texto de hoje ("Fechada em \<data>" ou "Aberta para lançamentos") vai para o title do \<span> da l.295, que recebe "whitespace-nowrap".
* Arquivos: `src/pages/admin/sicoob/tabs/BudgetsTab.tsx`
* Aceite: A 1366 px em /gestor/verbas, com dados comuns, a tabela termina junto com a moldura (x ≤ 1310; hoje 1327) e o nome do posto usa no máximo 2 linhas (hoje 3). `rg --no-ignore -c '"border rounded-md"' src/pages/admin/sicoob/tabs/BudgetsTab.tsx` cai de 2 para 1.
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E049 — Caber o total de pedidos do mês no cartão da Gestão de Compras

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O painel 'Situação agora' divide uma coluna de 312 px em dois cartões de 138 px, e o valor em reais passa da borda já com dados comuns.
* Usuário percebe: O total de pedidos do mês aparece inteiro dentro do cartão, mesmo com valores altos.
* Evidência: `src/components/sicoob/GestorComprasMetrics.tsx:98` · `src/components/sicoob/GestorComprasMetrics.tsx:31` · `src/components/sicoob/GestorComprasMetrics.tsx:44` · `src/components/sicoob/GestorComprasMetrics.tsx:73` (A 1366 px: "R$ 70.003,25" ocupa 135 px em 104 px úteis e "R$ 10.864.197.541,89" ocupa 207 px. A 1536 px são 132 px úteis: também vaza.)
* Mudança: GestorComprasMetrics.tsx. l.73 e l.98: "grid gap-3 sm:grid-cols-2" → "grid gap-3 sm:grid-cols-2 lg:grid-cols-1" (um cartão por linha do notebook em diante). l.31 e l.44: "text-xl font-bold" → "text-lg font-semibold tabular-nums", para os números do painel seguirem iguais entre si.
* Arquivos: `src/components/sicoob/GestorComprasMetrics.tsx`
* Aceite: A 1366, 1536 e 1920 px em /gestor/compras, 'R$ 70.003,25' e 'R$ 10.864.197.541,89' cabem no cartão (largura do texto ≤ largura útil; hoje 135 em 104 a 1366 px). `rg --no-ignore -c 'lg:grid-cols-1' src/components/sicoob/GestorComprasMetrics.tsx` dá 2 (hoje não retorna linha).
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E050 — Tirar o código interno de cima do status no cartão de pedido

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O selo com os 6 primeiros caracteres do código interno fica em posição absoluta no canto do cartão e cobre parte do selo de status.
* Usuário percebe: O status de cada pedido pode ser lido inteiro na lista.
* Evidência: `src/pages/sicoob/orders/OrdersPage.tsx:311` · `src/pages/sicoob/orders/OrdersPage.tsx:311` (O selo sai em todos os cartões da lista; na primeira página a 1366 px cobre o status em 9 de 9. O código é escrito em 8 px.)
* Mudança: Em OrderCard, apagar o \<div className="absolute top-2 right-2"> com o Badge e escrever o mesmo código no CardFooter, depois da data de criação, como \<span className="font-mono text-xs text-muted-foreground">#{order.id.slice(0, 6)}\</span>.
* Arquivos: `src/pages/sicoob/orders/OrdersPage.tsx`
* Aceite: `rg --no-ignore -n 'absolute top-2 right-2' src/pages/sicoob/orders/OrdersPage.tsx` não retorna linha (hoje 1). Em /sicoob/pedidos a 1366 px, nada fica sobre o selo de status e o código aparece no rodapé do cartão.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E051 — Encurtar o botão final da assinatura para caber no celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O botão final da assinatura não quebra linha e é mais estreito que o texto: no celular o ícone some e a palavra sai cortada em "Eletronicamen".
* Usuário percebe: No celular, o cliente lê o botão inteiro, com o ícone, na hora de assinar.
* Evidência: `src/components/quotes/QuoteSignaturePad.tsx:102` · `src/components/quotes/QuoteSignaturePad.tsx:104` · `src/components/quotes/QuoteSignaturePad.tsx:103` (A 375 px o botão tem 275 px e o conteúdo pede 295 px: o ícone de escudo fica em x=30, fora do botão, que começa em x=50.)
* Mudança: QuoteSignaturePad.tsx. l.102: "w-full h-12 text-base font-semibold shadow-lg shadow-primary/20" → "h-auto min-h-11 w-full whitespace-normal py-2 text-sm font-semibold". l.103 e l.104: tirar "mr-2" dos ícones (o botão já separa ícone e texto) e usar "h-4 w-4 shrink-0" no lugar de "h-5 w-5" (mantendo "animate-spin" no de espera). l.104: texto → "Confirmar e assinar".
* Arquivos: `src/components/quotes/QuoteSignaturePad.tsx`
* Aceite: `rg --no-ignore -n 'shadow-lg shadow-primary/20' src/components/quotes/QuoteSignaturePad.tsx` não retorna linha (hoje 1). Em /proposta/:token a 375 px, depois de tocar em Aprovar, scrollWidth do botão = clientWidth (hoje 295 em 275).
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E052 — Manter o quadro da assinatura branco também no tema escuro

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A caneta da assinatura é preta fixa e, no escuro, o quadro fica quase preto: o cliente assina e não vê o que desenhou.
* Usuário percebe: No tema escuro, a assinatura aparece enquanto a pessoa desenha, como em uma folha de papel.
* Evidência: `src/components/quotes/QuoteSignaturePad.tsx:90` · `src/components/quotes/QuoteSignaturePad.tsx:91` · `src/components/quotes/QuoteSignaturePad.tsx:89` (Medido após desenhar: traço preto sobre rgb(24,24,27) = 1,18:1. No claro, 21:1.)
* Mudança: QuoteSignaturePad.tsx. l.89: "bg-muted/20" → "bg-white". l.90: "border-primary/40 bg-white dark:bg-zinc-900" → "border-primary/40". O fundo é branco nos dois estados e nos dois temas (papel); a caneta e a imagem gravada continuam pretas. O branco fixo é intencional; a trava da E148 não conta bg-white, então não precisa de exceção.
* Arquivos: `src/components/quotes/QuoteSignaturePad.tsx`
* Aceite: `rg --no-ignore -n 'dark:bg-zinc-900' src/components/quotes/QuoteSignaturePad.tsx` não retorna linha (hoje 1). No tema escuro, o fundo do quadro é rgb(255, 255, 255) antes e depois do traço (hoje rgb(24, 24, 27) depois).
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E053 — Levar o cliente até a assinatura e dizer se ele está aprovando ou recusando

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Ao clicar em Aprovar ou Recusar, o formulário nasce abaixo da dobra, a tela não se move e nada nele diz qual decisão será assinada.
* Usuário percebe: Ao clicar em Aprovar ou Recusar, a assinatura aparece na hora e diz com clareza o que será confirmado.
* Evidência: `src/pages/QuoteApprovalPage.tsx:95` · `src/pages/QuoteApprovalPage.tsx:100` · `src/components/quotes/QuoteSignaturePad.tsx:12` · `src/components/quotes/QuoteSignaturePad.tsx:116` (Com 3 itens, a 1366×768, o título da assinatura fica em y=843 depois do clique (75 px abaixo da dobra); a 375×812, em y=838. O formulário é idêntico para aprovar e recusar.)
* Mudança: QuoteApprovalPage.tsx l.99-101: envolver o quadro em \<div ref={quadroRef} tabIndex={-1} className="scroll-mt-4 outline-none"> e, em um efeito que roda quando pendingResponse muda, chamar quadroRef.current?.scrollIntoView?.({ block: "start" }) e depois focus({ preventScroll: true }); rolagem instantânea, sem animação. Passar decision={pendingResponse}. QuoteSignaturePad.tsx: nova prop decision: "approved" | "rejected" (l.12); l.116 "Assinatura Eletrônica" → "Assine para aprovar" ou "Assine para recusar"; l.104 "Confirmar e assinar" (texto da E051) → "Confirmar e assinar aprovação" ou "Confirmar e assinar recusa"; na recusa o botão usa variant="destructive". O rótulo "Assine no quadro abaixo" e o envio da resposta não mudam.
* Arquivos: `src/components/quotes/QuoteSignaturePad.tsx`, `src/pages/QuoteApprovalPage.tsx`
* Aceite: Em /proposta/:token a 1366×768, clicar em Recusar: o título da assinatura fica entre y=0 e y=200 (hoje y=843) e contém "recusar". `rg --no-ignore -c 'decision=' src/pages/QuoteApprovalPage.tsx` dá 1 (hoje não retorna linha).
* Impacto: A · Esforço: P · Risco: B
* Depende de: E051
* Status: [ ]

### E054 — Quebrar o e-mail do vendedor que alarga a página do orçamento no celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O e-mail do vendedor não quebra linha: sai da caixa cinza e, se for comprido, alarga a página inteira e o celular encolhe tudo.
* Usuário percebe: O orçamento abre no tamanho certo no celular, com o contato do vendedor dentro da caixa.
* Evidência: `src/components/quotes/QuoteApprovalCard.tsx:104` · `src/components/quotes/QuoteApprovalCard.tsx:103` · `src/components/quotes/QuoteApprovalCard.tsx:106` (A 375 px: e-mail de 39 letras passa 20 px da caixa; de 53 letras alarga a página de 375 para 447 px; de 79 letras, para 633 px. A 1366 px, o de 79 letras sai 10 px da caixa. (O valor exato varia com as letras.))
* Mudança: QuoteApprovalCard.tsx. l.104 (e-mail) e l.106 (telefone): "underline underline-offset-2" → "min-w-0 max-w-full underline underline-offset-2 [overflow-wrap:anywhere]".
* Arquivos: `src/components/quotes/QuoteApprovalCard.tsx`
* Aceite: `rg --no-ignore -o 'overflow-wrap:anywhere' src/components/quotes/QuoteApprovalCard.tsx | wc -l` dá 2 (hoje 0). Com e-mail de 53 letras a 375 px, a largura da página continua 375 (hoje 447).
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E055 — Desfazer a sobreposição de nome, etiquetas e cor nos itens do kit no celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A cor do item nunca encolhe e divide a linha com o nome: no celular os nomes saem cortados e a cor cobre as etiquetas.
* Usuário percebe: No celular, o cliente lê o nome inteiro de cada item do kit e nada fica por cima de nada.
* Evidência: `src/pages/PublicKitViewPage.tsx:208` · `src/pages/PublicKitViewPage.tsx:209` · `src/pages/PublicKitViewPage.tsx:226` (A 375 px, 5 de 5 nomes comuns cortados ("Caneta metálica executiva" tem 149 px e pede 204). Com cor de nome longo, o nome do item fica com 1 px e a cor começa em x=130, por cima das etiquetas, que vão até x=234.)
* Mudança: PublicKitViewPage.tsx. l.208: "truncate font-medium" → "line-clamp-2 text-sm font-medium", com title={item.name}. l.209: "mt-0.5 flex items-center gap-2" → "mt-1 flex flex-wrap items-center gap-2"; no fim dessa linha, repetir o bloco da cor com className="flex min-w-0 items-center gap-1.5 sm:hidden". l.226 (cor à direita): "flex flex-shrink-0 items-center gap-1.5" → "hidden shrink-0 items-center gap-1.5 sm:flex". Nos dois blocos, o nome da cor passa a "max-w-40 truncate text-xs text-muted-foreground", com title.
* Arquivos: `src/pages/PublicKitViewPage.tsx`
* Aceite: `rg --no-ignore -n 'truncate font-medium' src/pages/PublicKitViewPage.tsx` não retorna linha (hoje 1). A 375 px em /kit/:token, nenhum nome de item tem scrollWidth > clientWidth (hoje 5 de 5) e nenhuma etiqueta fica sob a cor.
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E056 — Escrever em formato brasileiro os valores da tela pública de aprovação

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A tela em que o cliente aprova ou recusa o orçamento monta o valor com "R$ " + toFixed(2), que usa ponto no lugar da vírgula e não separa o milhar.
* Usuário percebe: O cliente lê "R$ 7.958,25", no formato a que está acostumado, justamente no valor que vai assinar.
* Evidência: `src/components/quotes/QuoteApprovalCard.tsx:54` · `src/components/quotes/QuoteApprovalCard.tsx:63` · `src/components/quotes/QuoteApprovalCard.tsx:76` · `src/components/quotes/QuoteApprovalCard.tsx:132` (4 valores na mesma tela (unitário, total do item, frete e total geral); 4 de 4 fora do padrão.)
* Mudança: QuoteApprovalCard.tsx: importar formatCurrency de "@/lib/format" e trocar os 4 trechos (l.54, l.63, l.76 e l.132): "R$ {Number(x).toFixed(2)}" → "{formatCurrency(Number(x))}"; no total, "R$ {total.toFixed(2)}" → "{formatCurrency(total)}". Nenhum cálculo muda.
* Arquivos: `src/components/quotes/QuoteApprovalCard.tsx`
* Aceite: `rg --no-ignore -n 'toFixed' src/components/quotes/QuoteApprovalCard.tsx` não retorna linha (hoje 4). Em /approve/:token, um item de 7958.25 aparece como "R$ 7.958,25".
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E057 — Empilhar título e botões no celular em 15 telas de administração

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A linha de título não quebra: a 375 px o botão mantém a largura e espreme o texto em uma coluna estreita, ou sai da tela, que não rola para o lado.
* Usuário percebe: No celular, "Novo template", "Nova Verba", "Exportar Relatório", "Importar" e "Exportar" aparecem inteiros e o texto usa a largura da tela.
* Evidência: `src/pages/admin/AdminUsuariosPage.tsx:361` · `src/pages/admin/AdminCentraisPage.tsx:126` · `src/pages/admin/AdminSingularesPage.tsx:116` · `src/pages/admin/AdminPAsPage.tsx:111` · `src/pages/admin/AdminCooperativasPage.tsx:243` · `src/pages/admin/AdminCMSPage.tsx:189` · `src/pages/admin/AdminCMSPage.tsx:301` · `src/components/admin/cms/BlogPostsTab.tsx:173` (18 blocos em 17 arquivos (15 telas). Borda direita do último botão a 375 px (limite útil 363): Permissões por papel 690, Newsletter 657, Usuários 545, Templates de Kits 496, Permissões 466, Categorias 427, Auditoria 397, Verbas 389, Cooperativas 373. Nas demais o botão cabe, mas o texto fica espremido.)
* Mudança: 1) Nos 11 CardHeader das evidências: "flex flex-row items-center justify-between" → "flex flex-col items-start gap-3 space-y-0 sm:flex-row sm:items-center sm:justify-between". 2) AdminNewsletterPage:264, AdminVideoVariantsPage:54, KitTemplatesAdminPage:100, SellerDiscountLimitsAdminPage:362 e RolePermissionsPage:264: "flex items-center justify-between" (com ou sem gap-3/gap-4) → "flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between". 3) Grupos de botões → "flex flex-wrap items-center gap-2": AdminUsuariosPage (dentro do CardHeader da l.361), AdminVerbasPage (dentro do da l.322), AdminNewsletterPage:274, KitTemplatesAdminPage:109, AdminAuditPage:231, CategoriesManager:286 e RolePermissionsPage:269.
* Arquivos: `src/components/admin/categories/CategoriesManager.tsx`, `src/components/admin/cms/BlogPostsTab.tsx`, `src/components/admin/cms/PortfolioItemsTab.tsx`, `src/pages/PermissionsPage.tsx`, `src/pages/RolePermissionsPage.tsx`, `src/pages/admin/AdminAuditPage.tsx`, `src/pages/admin/AdminCMSPage.tsx`, `src/pages/admin/AdminCentraisPage.tsx`, `src/pages/admin/AdminCooperativasPage.tsx`, `src/pages/admin/AdminNewsletterPage.tsx`, `src/pages/admin/AdminPAsPage.tsx`, `src/pages/admin/AdminSingularesPage.tsx`, `src/pages/admin/AdminUsuariosPage.tsx`, `src/pages/admin/AdminVerbasPage.tsx`, `src/pages/admin/AdminVideoVariantsPage.tsx`, `src/pages/admin/KitTemplatesAdminPage.tsx`, `src/pages/admin/SellerDiscountLimitsAdminPage.tsx`
* Aceite: `rg --no-ignore -n 'CardHeader className="flex flex-row items-center justify-between"' src/pages/admin/{AdminUsuariosPage,AdminCentraisPage,AdminSingularesPage,AdminPAsPage,AdminCooperativasPage,AdminCMSPage,AdminVerbasPage}.tsx src/components/admin/cms src/pages/PermissionsPage.tsx` não retorna linha (hoje 11). A 375 px, os botões desses 18 blocos de título terminam em x ≤ 363 (hoje até 690). Abas, paginação e botões de linha ficam fora desta conta.
* Impacto: M · Esforço: M · Risco: B
* Depende de: E001
* Status: [ ]

### E058 — Fazer a tabela de Usuários caber no notebook com o nome em uma linha

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A tabela tem 7 colunas e até 5 ações por linha, duas delas com texto ("Alterar Role" e "Promover"), e por isso passa da largura do notebook: o nome quebra em 3 linhas e as ações ficam fora da área visível.
* Usuário percebe: No notebook o nome fica em uma linha, a data aparece inteira e os botões de editar, trocar papel e excluir ficam à vista, sem rolar a tabela para o lado.
* Evidência: `src/components/admin/users/UserTable.tsx:55` · `src/components/admin/users/UserTable.tsx:56` · `src/components/admin/users/UserTable.tsx:69` · `src/components/admin/users/UserTable.tsx:34` · `src/components/admin/users/UserTable.tsx:34` (Em 1366px: tabela de 1100px numa caixa de 948px; linha mediana 79px e máxima 101px; 0 dos 36 botões de ação visíveis (18 linhas).)
* Mudança: Só em UserTable.tsx. 1) UserRow: toda TableCell ganha "px-3 py-2" e toda TableHead ganha "px-3". 2) Juntar o e-mail ao nome: o "\<div className="flex items-center gap-2">" que envolve nome e selo Você vira um componente UserIdentity({ user, isCurrentUser }) no mesmo arquivo (dentro do UserRow o lint reprova por complexidade), que devolve "\<div className="min-w-0 max-w-64">\<div className="flex items-center gap-2 whitespace-nowrap">\<span className="truncate" title={user.full_name || undefined}>{nome}\</span>{selo Você}\</div>\<div className="truncate text-xs text-muted-foreground" title={user.email || undefined}>{user.email || "-"}\</div>\</div>"; apagar a TableCell do e-mail e o TableHead "Email"; o cabeçalho "Usuário" vira "Usuário / e-mail". 3) UserActions: "Promover" e "Alterar Role" viram botão só de ícone, variant="ghost" size="icon": ArrowUpCircle com aria-label e title "Promover a Supervisor"; ShieldCheck com aria-label e title "Alterar papel", mantendo o Loader2 enquanto updatingUserId for o usuário. 4) As 5 ações usam className "h-8 w-8 [@media(pointer:fine)]:min-h-8 [@media(pointer:fine)]:min-w-8" (hoje o min-h/min-w de 44px do size="icon" anula o h-8; no toque continua 44px). É provisório: a E083 troca por size="icon-sm" e apaga essas quatro classes; a de duplicar ganha aria-label "Duplicar usuário". 5) TableCell da data ganha "whitespace-nowrap". 6) TableHead "Role" vira "Papel".
* Arquivos: `src/components/admin/users/UserTable.tsx`
* Aceite: `rg -n '<TableHead>(Email|Role)</TableHead>|/>Promover</Button>|"Alterar Role"' src/components/admin/users/UserTable.tsx | wc -l` → 0 (hoje 3). Em 1366px, em /admin/usuarios: scrollWidth da tabela = clientWidth da caixa (hoje 1100 x 948), linha ≤ 56px e todos os botões de ação visíveis, também com nome e e-mail de 90 caracteres (hoje 1472 x 948).
* Impacto: M · Esforço: M · Risco: B
* Depende de: —
* Status: [ ]

# Onda 2 — Fundação (tokens) (15)

Impacto A desta onda, para fazer primeiro (respeitando as dependências): E065, E064, E067, E068, E070.

### E059 — Criar os nomes de texto do padrão na configuração

* Onda: 2 Fundação (tokens)
* Tipo: Padronização
* Problema: Não existem nomes para título, corpo, legenda e número, então cada tela escolhe à mão entre os 11 tamanhos da escala e mais de 10 tamanhos soltos.
* Usuário percebe: Título, texto e número passam a ter um tamanho só cada um; a diferença aparece nas telas conforme elas adotam esses nomes (E079, E081 e E096).
* Evidência: `tailwind.config.ts:21` · `src/index.css:1265` · `src/lib/utils.ts:5` (0 nomes de texto em tailwind.config.ts; 27,3% das 9.061 classes de tamanho estão fora da escala-alvo) — NÃO VERIFICADO VISUALMENTE
* Mudança: 1) tailwind.config.ts, theme.extend.fontSize: 'page-title' ['1.5rem',{lineHeight:'2rem',letterSpacing:'-0.01em',fontWeight:'700'}]; 'section-title' ['1.125rem',{lineHeight:'1.5rem',fontWeight:'600'}]; 'card-title' ['1rem',{lineHeight:'1.5rem',fontWeight:'600'}]; body ['0.875rem',{lineHeight:'1.25rem'}]; caption ['0.75rem',{lineHeight:'1rem'}]; metric ['1.5rem',{lineHeight:'2rem',fontWeight:'700'}] (usar sempre junto de tabular-nums); lead ['1rem',{lineHeight:'1.5rem'}]; display ['1.875rem',{lineHeight:'2.25rem',letterSpacing:'-0.02em',fontWeight:'700'}]; 'display-lg' ['3rem',{lineHeight:'3.25rem',letterSpacing:'-0.02em',fontWeight:'700'}] (os dois display só em vitrine). 2) src/lib/utils.ts: trocar twMerge por const twMerge = extendTailwindMerge({ extend: { classGroups: { 'font-size': [{ text: ['page-title','section-title','card-title','body','caption','metric','lead','display','display-lg'] }] } } }), sem mudar cn(). 3) src/index.css: apagar .text-display, .text-display-xl e .text-display-2xl. 4) PAWalletPage.tsx:390: classe text-display → font-display. Até a E076, em span, p, td e th o peso 450 global vence o peso do token: usar font-semibold/font-bold junto nesses casos.
* Arquivos: `tailwind.config.ts`, `src/lib/utils.ts`, `src/index.css`, `src/pages/sicoob/PAWalletPage.tsx`
* Aceite: `rg -o --no-filename -e 'page-title|section-title|card-title|"?metric"?: \[' tailwind.config.ts | wc -l` → 4 (hoje 0); `rg -c 'text-display' src/index.css` → nenhum resultado (hoje 3); e `node --input-type=module -e "const {cn}=await import(process.cwd()+'/src/lib/utils.ts');console.log(cn('text-page-title','text-foreground'))"` imprime as duas classes (hoje só text-foreground).
* Impacto: B · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E060 — Reduzir os cantos arredondados a 4, 12 e 14 px na configuração

* Onda: 2 Fundação (tokens)
* Tipo: Padronização
* Problema: A configuração gera 6 raios muito próximos (sm 10, md 12, lg 14, xl 18, 2xl 22 e 3xl 26 px), além do "rounded" de 4, e o mesmo bloco mistura vários deles.
* Usuário percebe: Cartão, foto e botão do mesmo bloco passam a ter o mesmo canto, e a tela fica mais arrumada.
* Evidência: `tailwind.config.ts:171` · `tailwind.config.ts:172` · `tailwind.config.ts:173` · `tailwind.config.ts:170` (649 usos diretos de rounded-xl/2xl/3xl em 286 arquivos; em 165 telas: 1.062 elementos com 18 px, 210 com 22 px, 318 com 10 px)
* Mudança: tailwind.config.ts borderRadius: sm → "4px"; md → "calc(var(--radius) - 2px)" (12); lg, xl, 2xl e 3xl → "var(--radius)" (14). Nenhuma tela precisa ser editada.
* Arquivos: `tailwind.config.ts`
* Aceite: `rg -o --no-filename  -e 'calc\(var\(--radius\) (\+ (4|8|12)px|- 4px)\)' tailwind.config.ts | wc -l` → deve dar 0 (hoje dá 4)
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E061 — Reduzir as sombras a três níveis na configuração

* Onda: 2 Fundação (tokens)
* Tipo: Padronização
* Problema: A configuração tem 14 sombras e shadow-2xl nem é definida, caindo na do Tailwind (preto a 25%), a mais pesada do portal.
* Usuário percebe: Janelas e cartões passam a ter sombras suaves e iguais entre si, sem brilho colorido em volta.
* Evidência: `tailwind.config.ts:187` · `tailwind.config.ts:188` · `tailwind.config.ts:193` · `src/components/ui/switch.tsx:12` · `src/components/ui/button.tsx:19` · `src/pages/QuotesListPage.tsx:407` · `src/styles/design-polish.css:44` (87 usos de shadow-xl/2xl em 66 arquivos; brilho usado em 5 pontos (switch, botão orange, QuoteSummary, QuotesListPage, PresetCard); elevated, glow-cart e glow-orange têm 0 usos) — NÃO VERIFICADO VISUALMENTE
* Mudança: 1) tailwind.config.ts boxShadow: xl e "2xl" → "var(--shadow-lg)"; apagar glow, glow-primary, glow-secondary, glow-success, glow-warning, glow-orange, glow-cart e elevated. 2) Usos: ui/switch.tsx:12 apagar data-[state=checked]:shadow-glow-primary; ui/button.tsx:19 hover:shadow-glow-warning → hover:shadow-md; QuoteSummary.tsx:27 apagar shadow-glow-success; QuotesListPage.tsx:407 apagar shadow-glow-primary/10; PresetCard.tsx:28 apagar shadow-glow-primary. 3) src/index.css: linha 1152 var(--shadow-xl) → var(--shadow-lg); linhas 1358, 1704 e 1762 var(--shadow-glow) → var(--shadow-md); apagar .glow-primary, .glow-secondary, .glow-success e .shadow-elevated (0 usos). 4) src/styles/design-polish.css: apagar .shadow-glow-primary e .shadow-glow-orange. As classes shadow-xl/2xl das telas ficam como estão e passam a valer shadow-lg.
* Arquivos: `tailwind.config.ts`, `src/index.css`, `src/styles/design-polish.css`, `src/components/ui/switch.tsx`, `src/components/ui/button.tsx`, `src/components/quotes/QuoteSummary.tsx`, `src/pages/QuotesListPage.tsx`, `src/components/settings/theme/PresetCard.tsx`
* Aceite: `rg -n -P 'var\(--shadow-(xl|glow)|"glow-(orange|cart)"|elevated: "0' tailwind.config.ts src/index.css | wc -l` → 0 (hoje 16); e `rg --no-ignore -n 'shadow-glow' src -g '*.tsx' | wc -l` → 0 (hoje 5)
* Impacto: B · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E062 — Ligar as camadas `--z-*` do tema na configuração

* Onda: 2 Fundação (tokens)
* Tipo: Padronização
* Problema: Os 8 tokens `--z-*` existem em index.css sem nenhum uso, e janela, menu suspenso e dica ficam todos na camada 50.
* Usuário percebe: Menus, dicas e listas abertos dentro de uma janela aparecem sempre na frente dela.
* Evidência: `src/index.css:258` · `src/index.css:265` · `tailwind.config.ts:182` · `src/components/ui/dialog.tsx:70` · `src/components/ui/popover.tsx:31` · `src/components/ui/select.tsx:76` · `src/components/security/MfaChallengeDialog.tsx:75` (8 tokens declarados, 0 usos; 14 linhas com z-50 em 9 componentes base; 242 classes `z-*` com 18 valores distintos) — NÃO VERIFICADO VISUALMENTE
* Mudança: 1) tailwind.config.ts theme.extend.zIndex: dropdown, sticky, overlay, modal, popover, toast, tooltip e spotlight → "var(--z-dropdown)" … "var(--z-spotlight)". 2) src/lib/utils.ts: no extendTailwindMerge criado na E059, acrescentar ao classGroups z: [{ z: [os 8 nomes] }]. 3) Trocar z-50 em src/components/ui: dialog.tsx (22 e 70), alert-dialog.tsx (19 e 37), sheet.tsx (22 e 32) e drawer.tsx (21 e 34) → z-modal; popover.tsx, select.tsx, dropdown-menu.tsx (47 e 64) e hover-card.tsx → z-popover (90, acima da janela 80); tooltip.tsx → z-tooltip. Os valores próprios de MfaEnrollmentDialog e MfaChallengeDialog ficam como estão.
* Arquivos: `tailwind.config.ts`, `src/lib/utils.ts`, `src/components/ui/dialog.tsx`, `src/components/ui/alert-dialog.tsx`, `src/components/ui/sheet.tsx`, `src/components/ui/drawer.tsx`, `src/components/ui/popover.tsx`, `src/components/ui/select.tsx`, `src/components/ui/dropdown-menu.tsx`, `src/components/ui/hover-card.tsx`, `src/components/ui/tooltip.tsx`
* Aceite: `rg -o --no-filename -e 'var\(--z-' tailwind.config.ts | wc -l` → 8 (hoje 0); `rg -n 'z-50' src/components/ui/{dialog,alert-dialog,sheet,drawer,popover,select,dropdown-menu,hover-card,tooltip}.tsx | wc -l` → 0 (hoje 14); em /filtros a 1920 px, abrir "Presets de filtros salvos", o menu ⋯ de um preset e Editar: a lista se fecha e a janela "Editar Preset" aparece na frente; em Usuários, a lista de opções aberta dentro da janela de novo usuário aparece por cima dela.
* Impacto: M · Esforço: P · Risco: M
* Depende de: E059
* Status: [ ]

### E063 — Criar a largura de página única (max-w-page)

* Onda: 2 Fundação (tokens)
* Tipo: Padronização
* Problema: A largura da página é escrita à mão em cada arquivo, com dezenas de valores diferentes.
* Usuário percebe: O conteúdo deixa de alargar e estreitar ao trocar de tela, conforme as páginas adotam esta largura (E118).
* Evidência: `src/components/layout/MainLayout.tsx:263` · `tailwind.config.ts:182` (`max-w-*` tem 69 valores distintos em 736 usos; max-w-[1920px] sozinho aparece 87 vezes em 73 arquivos) — NÃO VERIFICADO VISUALMENTE
* Mudança: 1) tailwind.config.ts theme.extend: maxWidth: { page: '1920px' }. 2) src/lib/utils.ts: no extendTailwindMerge criado na E059, acrescentar ao classGroups 'max-w': [{ 'max-w': ['page'] }]. 3) MainLayout.tsx:263: max-w-[1920px] → max-w-page. As páginas são trocadas na E118; as de administração ficam no backlog; container.screens não muda.
* Arquivos: `tailwind.config.ts`, `src/lib/utils.ts`, `src/components/layout/MainLayout.tsx`
* Aceite: `rg -o --no-filename -e 'maxWidth: \{' tailwind.config.ts | wc -l` → 1 (hoje 0); `rg -c 'max-w-\[1920px\]' src/components/layout/MainLayout.tsx` → nenhum resultado (hoje 1); em 1920px a barra de caminho mantém a mesma largura.
* Impacto: B · Esforço: P · Risco: B
* Depende de: E059
* Status: [ ]

### E064 — Escurecer o token muted-foreground do tema claro

* Onda: 2 Fundação (tokens)
* Tipo: Ajuste
* Problema: O token claro vale 190 12% 46%, abaixo do mínimo de leitura, e aparece em dica de campo, em hover e em toda variação com opacidade.
* Usuário percebe: Texto de apoio e dica dentro do campo ficam legíveis em qualquer fundo claro.
* Evidência: `src/lib/theme-presets.ts:265` · `src/components/ui/input.tsx:13` · `src/index.css:109` (Token: 4,26:1 no branco, 4,01 no fundo, 3,44 no muted. Placeholder em 13 arquivos (inclui input, select, textarea e command). Alvo: 5,81 / 5,46 / 4,69.)
* Mudança: src/lib/theme-presets.ts:265 (tema claro do buildPreset): 'muted-foreground' de `${h} 12% 46%` para `${h} 12% 38%` (vale para todas as skins). src/index.css:109 (:root): --muted-foreground de 190 40% 25% para 190 12% 38%. Não mexer nos blocos de alto contraste (linhas 2032 e 2044). Na mesma PR, apagar de src/index.css a regra temporária ":root:where(:not(.dark)) .text-muted-foreground { color: hsl(220 12% 38%); }", criada na E008: com o token escurecido ela não é mais necessária e prenderia o texto a um cinza fixo nas outras skins.
* Arquivos: `src/lib/theme-presets.ts`, `src/index.css`
* Aceite: `rg -n "12% 46%" src/lib/theme-presets.ts | wc -l` → 0 (hoje 1) e `rg -c -e "--muted-foreground: 190 12% 38%" src/index.css` → 1 (hoje nenhum resultado); e `rg -c -F ":root:where(:not(.dark)) .text-muted-foreground" src/index.css` → nenhum resultado (1 depois da E008).
* Impacto: A · Esforço: P · Risco: B
* Depende de: E008
* Status: [ ]

### E065 — Clarear o primary no tema escuro

* Onda: 2 Fundação (tokens)
* Tipo: Correção
* Problema: O preset usa o mesmo verde-escuro #003742 nos dois temas, e no escuro todo texto, ícone, carregamento e cabeçalho de tabela em text-primary some no cartão.
* Usuário percebe: No tema escuro, títulos de coluna, links, ícones e carregamentos ficam claros e fáceis de ver.
* Evidência: `src/lib/theme-presets.ts:326` · `src/index.css:314` · `src/components/ui/table.tsx:49` · `src/components/ui/LoadingState.tsx:54` · `src/components/sicoob/orders/OrderAddItemDialog.tsx:78` · `src/components/mockup/MockupLightbox.tsx:42` · `src/components/simulator/wizard/StepComparison.tsx:73` · `src/components/products/ZoomableGallery.tsx:42` (text-primary no escuro: 1,37:1 no cartão, 1,49 no fundo, 1,34 em bg-primary/10; 1.376 usos em 622 arquivos (com estados e opacidade). Alvo: 10,66 no cartão e 8,65 em /10. text-primary-foreground usado como branco fora de fundo primary: 24 arquivos.)
* Mudança: 1) theme-presets.ts, preset corporate, junto dos outros base.dark: primary '190 40% 75%'; primary-hover '190 40% 80%'; primary-active '190 40% 68%'; primary-foreground '190 100% 9%'; primary-glow '175 90% 42%'; sidebar-primary '190 40% 75%'; sidebar-primary-foreground '190 100% 9%'; chart-1 '175 90% 42%'; gradient-primary 'linear-gradient(135deg, hsl(190 40% 75%), hsl(175 90% 42%))'. Escrever como base.dark.primary = '190 40% 75%'. O claro não muda. 2) Trocar text-primary-foreground (com ou sem opacidade) por text-white onde o fundo é foto, preto, cor do produto ou degradê fixo: ComponentMediaManager.tsx (75, 78, 80); VideoGrid.tsx (65, 66, 78 a 82, 91, 97, 100, 113; a 46 fica); EditUserDialog.tsx (22); SalesOverviewChart.tsx (64, 102); AdImageResult.tsx (77, 105); TechniqueColorConfigDialog.tsx (84); TechniqueTooltip.tsx (179, 182); ProductVariantSelector.tsx (58); ProductColorSelector.tsx (72); ZoomableGallery.tsx (42); GalleryColorVariations.tsx (69); GalleryVideoPlayer.tsx (44, 61, 66); ShareAllColorsDialog.tsx (126); SharePreviewDialog.tsx (73); WhatsAppPreview.tsx (27); ConfirmedSummary.tsx (155); WizardMockupPreview.tsx (137); ColorGroupFilter.tsx (52); PresetFormParts.tsx (21); UpcomingDatesWidget.tsx (185, 243, 245); BusinessIntelligencePage.tsx (59); ClientComparatorPage.tsx (57); CommercialIntelligencePage.tsx (83); PublicDossierPage.tsx (99). No tema claro nada muda (os dois são branco). Nos 4 botões de VideoGrid.tsx sobre a miniatura (79 a 82), somar a cor de passar o mouse, porque o fundo fica claro no escuro: hover:text-primary-foreground (79 e 80), hover:text-warning-foreground (81) e hover:text-destructive-foreground (82). 3) MockupLightbox.tsx (42, 67, 84, 87, 89), que fica sobre bg-card/bg-muted: text-primary-foreground → text-foreground. 4) TechniqueTooltip.tsx, degradês das linhas 65 e 113: from-primary … → from-sicoob-green-dark to-sicoob-green-dark (mesmo #003641 de hoje). 5) TechniqueSLACard.tsx: linhas 56-59 color → "bg-muted text-muted-foreground", "bg-primary text-primary-foreground", "bg-warning text-warning-foreground", "bg-destructive text-destructive-foreground"; linha 209 apagar "text-primary-foreground". 6) OrderAddItemDialog.tsx:78 bg-primary text-white → bg-primary text-primary-foreground. 7) StepComparison.tsx:73 botão bg-white text-primary hover:bg-primary/5 → bg-background text-foreground hover:bg-muted. 8) MockupApprovalTemplate.tsx:182 (documento) bg-primary → bg-sicoob-green-dark.
* Arquivos: `src/lib/theme-presets.ts`, `src/components/admin/products/kit-components/ComponentMediaManager.tsx`, `src/components/admin/products/video-gallery/VideoGrid.tsx`, `src/components/admin/users/EditUserDialog.tsx`, `src/components/intelligence/SalesOverviewChart.tsx`, `src/components/magic-up/AdImageResult.tsx`, `src/components/mockup/TechniqueColorConfigDialog.tsx`, `src/components/mockup/TechniqueTooltip.tsx`, `src/components/pricing/simulator/ProductVariantSelector.tsx`, `src/components/products/ProductColorSelector.tsx`, `src/components/products/ZoomableGallery.tsx`, `src/components/products/gallery/GalleryColorVariations.tsx`, `src/components/products/gallery/GalleryVideoPlayer.tsx`, `src/components/products/share/ShareAllColorsDialog.tsx`, `src/components/products/share/SharePreviewDialog.tsx`, `src/components/products/share/WhatsAppPreview.tsx`, `src/components/simulator/wizard/ConfirmedSummary.tsx`, `src/components/simulator/wizard/WizardMockupPreview.tsx`, `src/components/filters/ColorGroupFilter.tsx`, `src/components/filters/PresetFormParts.tsx`, `src/components/dashboard/UpcomingDatesWidget.tsx`, `src/pages/BusinessIntelligencePage.tsx`, `src/pages/ClientComparatorPage.tsx`, `src/pages/CommercialIntelligencePage.tsx`, `src/pages/PublicDossierPage.tsx`, `src/components/mockup/MockupLightbox.tsx`, `src/components/personalization/TechniqueSLACard.tsx`, `src/components/sicoob/orders/OrderAddItemDialog.tsx`, `src/components/simulator/wizard/StepComparison.tsx`, `src/components/mockup/approval/MockupApprovalTemplate.tsx`
* Aceite: `rg -n "base\.dark\.primary = '190 40% 75%'" src/lib/theme-presets.ts | wc -l` → 1 (hoje 0); `rg --no-ignore -n 'text-primary-foreground' src/components/mockup/MockupLightbox.tsx src/components/products/ZoomableGallery.tsx src/components/products/gallery/GalleryVideoPlayer.tsx src/components/magic-up/AdImageResult.tsx src/components/products/share/WhatsAppPreview.tsx | wc -l` → 0 (hoje 12); `rg -c 'hover:text-(primary|warning|destructive)-foreground' src/components/admin/products/video-gallery/VideoGrid.tsx` → 4 (hoje 1); no tema escuro, o cabeçalho de qualquer tabela tem contraste ≥ 4,5:1 com o cartão.
* Impacto: A · Esforço: M · Risco: M
* Depende de: —
* Status: [ ]

### E066 — Tornar o anel de foco visível no tema escuro

* Onda: 2 Fundação (tokens)
* Tipo: Correção
* Problema: No tema escuro a cor do anel de foco é o mesmo verde-escuro #003742 do primary, e quem navega por teclado não vê onde está.
* Usuário percebe: Quem usa o teclado enxerga em qual campo ou botão está no tema escuro.
* Evidência: `src/lib/theme-presets.ts:339` · `src/lib/theme-presets.ts:357` · `src/index.css:681` · `src/index.css:690` · `src/index.css:2052` · `src/components/ui/button.tsx:9` (1,37:1 no cartão e 1,49:1 no fundo (mínimo 3:1); 14 de 14 paradas de Tab medidas em /pedidos no escuro com anel rgb(0,55,66). Alvo: 8,69 e 9,46. No claro já dá 12,88.) — NÃO VERIFICADO VISUALMENTE
* Mudança: 1) theme-presets.ts, preset corporate, junto dos outros base.dark: base.dark.ring = '175 90% 42%'; base.dark['sidebar-ring'] = '175 90% 42%'. 2) src/index.css, regra button:focus-visible, [role='button']:focus-visible: hsl(var(--primary)) → hsl(var(--ring)) e hsl(var(--primary) / 0.35) → hsl(var(--ring) / 0.35). O tema claro não muda (ring = primary).
* Arquivos: `src/lib/theme-presets.ts`, `src/index.css`
* Aceite: `rg -c "base\.dark(\.ring|\['sidebar-ring'\]) = '175 90% 42%'" src/lib/theme-presets.ts` → 2 (hoje nenhum resultado); `sed -n '/button:focus-visible/,/}/p' src/index.css | rg -c 'var\(--primary\)'` → nenhum resultado (hoje 2); Tab em /pedidos no escuro: anel com ≥ 3:1 contra o fundo.
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E067 — Trocar o realce amarelo de hover por cinza neutro

* Onda: 2 Fundação (tokens)
* Tipo: Correção
* Problema: O preset define accent como o amarelo #FFBB00, que é o fundo de hover de botão, menu e lista; no escuro o texto quase branco some em cima dele.
* Usuário percebe: Passar o mouse em menus e botões mostra um cinza discreto, e no tema escuro o texto continua legível.
* Evidência: `src/lib/theme-presets.ts:669` · `src/lib/theme-presets.ts:675` · `src/components/ui/button.tsx:17` · `src/components/ui/select.tsx:130` · `src/components/ui/button.tsx:19` · `src/components/layout/Header.tsx:110` · `src/types/sicoob/orders.ts:13` · `src/pages/CollectionsPage.tsx:53` (Escuro: 1,62:1 (texto sobre accent), alvo 14,25; claro 9,83 → 14,08. 134 usos de bg-accent em qualquer estado, 90 deles em hover; 7 botões variant="orange"; text-accent no claro 1,70:1 (4 usos).) — NÃO VERIFICADO VISUALMENTE
* Mudança: 1) theme-presets.ts: apagar as linhas base.light.accent = sicoobYellow e base.dark.accent = sicoobYellow, e a constante sicoobYellow, que fica sem uso (volta o neutro: claro 190 14% 92%, escuro 240 5% 16%). 2) ui/button.tsx: orange e sicoobAccent → "bg-brand text-brand-foreground hover:bg-brand/90 active:bg-brand-active shadow-sm hover:shadow-md active:translate-y-[1px]"; outline: hover:border-accent → hover:border-border. 3) Header.tsx (110 e 119): contadores bg-accent text-accent-foreground → bg-brand text-brand-foreground. 4) types/sicoob/orders.ts:13 → "bg-warning/10 text-warning border-warning/20"; lib/stock-chart-utils.ts:21 → "bg-warning/15 text-warning border-warning/30". 5) UpsellPlusPlus.tsx:57 → "border-l-warning bg-warning/10" e :129 text-accent → text-warning; CollectionsPage.tsx:53 e APIInspector.tsx:89 text-accent → text-warning. 6) AIComparisonAdvisor.tsx: :78 from-accent → from-brand; :87 text-accent → text-brand; :117 border-accent/40 e from-accent/10 → border-brand/40 e from-brand/10. 7) RouteLoadingBar.tsx:42 to-accent → to-brand. Os demais bg-accent ficam e viram cinza.
* Arquivos: `src/lib/theme-presets.ts`, `src/components/ui/button.tsx`, `src/components/layout/Header.tsx`, `src/types/sicoob/orders.ts`, `src/lib/stock-chart-utils.ts`, `src/components/pricing/simulator/upsell/UpsellPlusPlus.tsx`, `src/pages/CollectionsPage.tsx`, `src/components/compare/AIComparisonAdvisor.tsx`, `src/components/debug/APIInspector.tsx`, `src/components/common/RouteLoadingBar.tsx`
* Aceite: `rg -n "\.accent = sicoobYellow" src/lib/theme-presets.ts | wc -l` → 0 (hoje 2); `rg -n "(orange|sicoobAccent): \"bg-accent|hover:border-accent" src/components/ui/button.tsx | wc -l` → 0 (hoje 3); `rg --no-ignore -n -P "(?<![\w-])text-accent(?![\w-])" src -g "*.tsx" | wc -l` → 0 (hoje 4); no escuro, passar o mouse em item de menu mantém o texto legível.
* Impacto: A · Esforço: M · Risco: M
* Depende de: —
* Status: [ ]

### E068 — Ajustar o vermelho destructive para texto e botão legíveis

* Onda: 2 Fundação (tokens)
* Tipo: Ajuste
* Problema: O vermelho atual reprova como texto, dentro do selo claro e como fundo de botão com letra branca.
* Usuário percebe: Mensagens de erro e botões de excluir ficam fáceis de ler nos dois temas.
* Evidência: `src/index.css:123` · `src/index.css:354` · `src/components/ui/StatusBadge.tsx:17` (Claro: 3,78:1 no cartão, 3,56 no fundo, 3,32 em /10, 3,78 na letra branca. Escuro: 3,69 no cartão, 3,45 em /10. 984 usos de text-destructive em 522 arquivos + 220 fundos em /10.)
* Mudança: src/index.css. :root (123): --destructive 0 84% 60% → 0 74% 40% (6,89 no cartão; 5,80 em /10; letra branca 6,89). .dark (354 e 355): --destructive 0 72% 51% → 0 84% 72% e --destructive-foreground 0 0% 100% → 0 60% 10% (6,72 no cartão; 5,81 em /10; 6,99 no botão).
* Arquivos: `src/index.css`
* Aceite: `rg -n -P -e "--destructive: 0 (84% 60%|72% 51%)" src/index.css | wc -l` → 0 (hoje 2) e `rg -c -e "--destructive-foreground: 0 60% 10%" src/index.css` → 1 (hoje nenhum resultado)
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E069 — Ajustar o verde success para texto e botão legíveis

* Onda: 2 Fundação (tokens)
* Tipo: Ajuste
* Problema: O verde de sucesso reprova como texto no claro e, no escuro, o botão verde tem letra branca.
* Usuário percebe: Valores positivos e selos "aprovado" ficam legíveis nos dois temas.
* Evidência: `src/index.css:127` · `src/index.css:359` · `src/components/ui/button.tsx:24` (Claro: 3,51:1 no cartão, 3,14 em /10. Escuro: letra branca sobre o verde 2,41:1. 358 usos de text-success em 209 arquivos + 101 fundos em /10.)
* Mudança: src/index.css. :root (127): --success 155 60% 38% → 155 72% 24% (6,69 no cartão; 5,76 em /10; letra branca 6,69). .dark (359): manter --success 155 65% 45% e trocar --success-foreground 0 0% 100% → 190 100% 9% (6,60).
* Arquivos: `src/index.css`
* Aceite: `rg -n -e "--success: 155 60% 38%" src/index.css | wc -l` → 0 (hoje 1) e `rg -c -e "--success-foreground: 190 100% 9%" src/index.css` → 1 (hoje nenhum resultado)
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E070 — Dar ao amarelo warning um tom próprio para texto

* Onda: 2 Fundação (tokens)
* Tipo: Correção
* Problema: O mesmo amarelo serve de fundo e de letra; como letra no claro quase não aparece.
* Usuário percebe: Avisos como "vence em 3 dias" e porcentagens em alerta passam a ser lidos sem esforço.
* Evidência: `src/index.css:129` · `tailwind.config.ts:65` · `src/lib/order-status-config.ts:43` (Claro: 2,14:1 no cartão, 2,01 no fundo, 1,98 em /10. 391 usos de text-warning em 218 arquivos + 135 fundos em /10. Fundo cheio com warning-foreground: 6,02 (ok).)
* Mudança: src/index.css: criar --warning-text logo abaixo de --warning: em :root 32 95% 26% (7,43 no cartão; 6,88 em /10) e em .dark 44 100% 55% (10,92). tailwind.config.ts, theme.extend: textColor: { warning: { DEFAULT: 'hsl(var(--warning-text))' } }. Toda classe text-warning muda sem editar tela; bg-warning, border-warning e text-warning-foreground ficam iguais.
* Arquivos: `src/index.css`, `tailwind.config.ts`
* Aceite: `rg -n -e "--warning-text" src/index.css tailwind.config.ts | wc -l` → 3 (hoje 0); no claro, a cor calculada de um .text-warning é rgb(129, 71, 3), com tolerância de 1 por canal.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E071 — Escurecer o turquesa do item ativo do menu (token orange)

* Onda: 2 Fundação (tokens)
* Tipo: Ajuste
* Problema: O token chamado orange é, na prática, o turquesa do item ativo do menu, do contador e dos filtros, e no tema claro não atinge o contraste mínimo.
* Usuário percebe: O item do menu em que a pessoa está fica nítido.
* Evidência: `src/lib/theme-presets.ts:665` · `src/components/layout/sidebar/SidebarNavGroup.tsx:163` · `src/components/layout/sidebar/SidebarNavGroup.tsx:102` (2,81:1 no cartão, 2,64 no fundo, 2,54 em /10; letra branca sobre ele 2,81. 220 usos em 57 arquivos; aparece no menu de todas as telas internas.) — NÃO VERIFICADO VISUALMENTE
* Mudança: theme-presets.ts, preset corporate: apagar as 4 constantes `sicoobTurquesa*` e atribuir direto. base.light: orange '175 100% 22%' (5,96 no cartão; 5,15 em /10), orange-hover '175 100% 19%', orange-active '175 100% 16%', orange-glow '175 100% 26%'. base.dark: orange '175 90% 42%' (8,69), orange-hover '175 90% 48%', orange-active '175 90% 38%', orange-glow '175 100% 50%', orange-foreground '190 100% 9%' (7,82).
* Arquivos: `src/lib/theme-presets.ts`
* Aceite: `rg -n "173 100%" src/lib/theme-presets.ts | wc -l` → 0 (hoje 4) e `rg -n "base\.dark\['orange-foreground'\] = '190 100% 9%'" src/lib/theme-presets.ts | wc -l` → 1 (hoje 0)
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E072 — Igualar os tokens do index.css aos do preset corporate

* Onda: 2 Fundação (tokens)
* Tipo: Padronização
* Problema: Os mesmos 63 tokens têm um valor no index.css e outro no preset, e quem lê o index.css, inclusive o verificador de contraste, vê cores que nunca chegam à tela.
* Usuário percebe: As cores já nascem certas enquanto a página carrega, sem trocar de tom logo depois.
* Evidência: `src/index.css:119` · `src/lib/theme-presets.ts:662` · `src/index.css:97` · `src/lib/theme-presets.ts:262` · `src/index.css:154` · `src/lib/theme-presets.ts:665` (63 tokens existem nos dois lugares; 57 divergem em ao menos um tema (42 no claro, 53 no escuro). Ex.: accent roxo × amarelo; secondary verde × cinza.) — NÃO VERIFICADO VISUALMENTE
* Mudança: src/index.css, blocos :root e .dark: reescrever os 63 tokens listados em CSS_VARS_TO_APPLY com o valor final do preset corporate (light em :root, dark em .dark), copiando o texto exato que o objeto do preset devolve, e criar --gradient-novelty no .dark, que não existe. No .dark, --reward (fora da lista) passa de 271 60% 60% para 271 60% 61%: com o --background novo ele cai a 4,48:1 e reprova o `npm run check:wcag-colors`, que trava a PR. Apagar os comentários "Turquesa Sicoob" ao lado de --interactive, que passa a ser verde. Os demais tokens fora da lista (brand, destructive, success, warning, info, z, espaçamento) não mudam. O preset continua sendo a fonte. A E147 depois passa a ler o preset.
* Arquivos: `src/index.css`
* Aceite: Na raiz do repo (Node 22.18+): `node --input-type=module -e "import {readFileSync as r} from 'node:fs';const m=await import(process.cwd()+'/src/lib/theme-presets.ts');const c=r('src/index.css','utf8');const p=m.THEME_PRESETS.find(x=>x.id==='corporate');const b=s=>{const i=c.indexOf(s);return c.slice(i,c.indexOf('\n  }',i))};let n=0;for(const [s,k] of [['  :root {','light'],['  .dark {','dark']]){const t=b(s);for(const v of m.CSS_VARS_TO_APPLY){const g=t.match(new RegExp('--'+v+':\\\\s*([^;]+);'));if(!g||g[1].replace(/\s+/g,'')!==String(p[k][v]).replace(/\s+/g,'')){n++;if(process.env.V)console.log(k,v,g&&g[1],'|',p[k][v])}}}console.log(n)"` → 0 (hoje 95; 90 depois das etapas de que esta depende); e `npm run check:wcag-colors` termina com "Todos os pares aprovados"
* Impacto: B · Esforço: M · Risco: M
* Depende de: E064, E065, E066, E067, E071
* Status: [ ]

### E073 — Usar um só formatador de moeda no portal

* Onda: 2 Fundação (tokens)
* Tipo: Padronização
* Problema: Existe um formatador oficial de moeda, mas 83 arquivos recriam o seu, com nomes diferentes e duas regras de centavos: 19 cortam os centavos e os demais mostram 2 casas.
* Usuário percebe: O mesmo valor aparece escrito do mesmo jeito em todas as telas, com centavos onde o centavo importa.
* Evidência: `src/lib/format.ts:18` · `src/components/dashboard/QuickActionsPanel.tsx:13` · `src/components/products/ProductCard.tsx:196` · `src/components/bi/ClientComparator.tsx:20` · `src/components/pdf/proposal/ProposalTotals.tsx:3` · `src/components/intelligence/RevenueTrendChart.tsx:7` (83 arquivos com formatador próprio de reais; 19 deles sem centavos, todos nas telas de análise. O oficial é importado em 55 arquivos.) — NÃO VERIFICADO VISUALMENTE
* Mudança: 1) Apagar a função local e importar formatCurrency de "@/lib/format". 2) Funções exportadas e usadas por outros arquivos (utils/quote-calculations.ts, utils/excelExport.ts, pricing/simulator/utils.ts, pricing/calculator/types.ts, advanced-price-search/types.ts, cart/CartUtilComponents.tsx, quotes-dashboard/useQuotesDashboard.ts, pdf/ProposalStyles.ts, personalization/transformers.ts) viram reexportação: export { formatCurrency } from "@/lib/format" (com "as formatPrice" ou "as fmt" quando o nome for outro; se o próprio arquivo usar, importar também). 3) formatCurrencyCompact (sem centavos) só em BIBriefingMode, ClientCategoryRadar, ClientOverview360, ExecutiveSummaryButton, IntelligenceKPICards, ProductRankingSearch, RevenueTrendChart, useSmartAlerts, pptxGenerator e no limite do filtro de preço (formatPriceBound, TechniqueSLACard). Os outros 10 de análise (ClientComparator, ClientLookalikes, ConfirmQuoteSuggestionsModal, EnrichedOrdersTimeline, IndustryTrendingProducts, CategoryRanking, SegmentAnalysis, SupplierSales, TopClients, TrendingProducts) passam a formatCurrency. 4) Onde a função tratava vazio, manter o texto no ponto de uso: x == null ? "—" : formatCurrency(x) (BridgeProductsPreviewPanel, gravacao-constants, productPdfExport); em TechniqueSLACard e TechniqueSelector o zero também mostra "—": !x ? "—" : formatCurrency(x). Quando o arquivo usa isso mais de uma vez (productPdfExport, TechniqueSLACard, TechniqueSelector), guardar numa função de uma linha, formatCurrencyOrDash, em vez de repetir a condição na tela. Em gravacao-constants o "-" vira "—". 5) Apagar formatCurrency de src/lib/utils.ts:10 e apontar CartApprovalThresholdNotice e CartPaBudgetBalance para "@/lib/format". Não mexer em AdminAiUsagePage e AiTables (dólar) nem em useIntelligenceExport (CSV). 6) Em tests/components/bi/ComparisonAvailability.test.tsx:72, esperar "R$ 12.000,00" no lugar de "R$ 12.000" (manter o espaço que o teste já usa).
* Arquivos: `src/components/admin/DiscountManagementPanel.tsx`, `src/components/admin/connections/BridgeProductsPreviewPanel.tsx`, `src/components/admin/products/ProductPreviewPanel.tsx`, `src/components/admin/products/sections/ProductSupplierSection.tsx`, `src/components/bi/BIBriefingMode.tsx`, `src/components/bi/BIProductCard.tsx`, `src/components/bi/ClientCategoryRadar.tsx`, `src/components/bi/ClientComparator.tsx`, `src/components/bi/ClientLookalikes.tsx`, `src/components/bi/ClientOverview360.tsx`, `src/components/bi/ConfirmQuoteSuggestionsModal.tsx`, `src/components/bi/EnrichedOrdersTimeline.tsx`, `src/components/bi/ExecutiveSummaryButton.tsx`, `src/components/bi/IndustryTrendingProducts.tsx`, `src/components/cart/CartApprovalThresholdNotice.tsx`, `src/components/cart/CartHeaderButton.tsx`, `src/components/cart/CartPaBudgetBalance.tsx`, `src/components/cart/CartUtilComponents.tsx`, `src/components/cart/SortableCartItem.tsx`, `src/components/clients/ClientStatsCards.tsx`, `src/components/compare/SupplierComparisonModal.tsx`, `src/components/dashboard/QuickActionsPanel.tsx`, `src/components/engraving/PricingPanel.tsx`, `src/components/favorites/PriceDropBadge.tsx`, `src/components/goals/SalesGoalsCard.tsx`, `src/components/intelligence/CategoryRanking.tsx`, `src/components/intelligence/IntelligenceKPICards.tsx`, `src/components/intelligence/ProductRankingSearch.tsx`, `src/components/intelligence/RevenueTrendChart.tsx`, `src/components/intelligence/SegmentAnalysis.tsx`, `src/components/intelligence/SupplierSales.tsx`, `src/components/intelligence/TopClients.tsx`, `src/components/intelligence/TrendingProducts.tsx`, `src/components/novelties/NoveltyCards.tsx`, `src/components/pdf/ProposalStyles.ts`, `src/components/pdf/proposal/ProposalProductTable.tsx`, `src/components/pdf/proposal/ProposalTotals.tsx`, `src/components/personalization/TechniqueSLACard.tsx`, `src/components/personalization/TechniqueSelector.tsx`, `src/components/pricing/calculator/types.ts`, `src/components/pricing/simulator/utils.ts`, `src/components/products/EnhancedProductCard.tsx`, `src/components/products/InlinePriceCalculator.tsx`, `src/components/products/ProductCard.tsx`, `src/components/products/ProductHoverPreview.tsx`, `src/components/products/ProductListItem.tsx`, `src/components/products/ProductQuickView.tsx`, `src/components/products/ProductStickyHeader.tsx`, `src/components/products/ProductTableView.tsx`, `src/components/products/share/MessageTemplates.ts`, `src/components/quotes/AdminTemplatesManager.tsx`, `src/components/quotes/QuoteItemDetailSheet.tsx`, `src/components/quotes/QuoteItemsList.tsx`, `src/components/quotes/QuoteItemsTable.tsx`, `src/components/quotes/QuoteListCellRenderer.tsx`, `src/components/quotes/QuoteProductCustomization.tsx`, `src/components/quotes/QuoteSummary.tsx`, `src/components/quotes/QuoteTemplateForm.tsx`, `src/components/quotes/QuoteTotalsSummary.tsx`, `src/components/quotes/QuoteVersionCompare.tsx`, `src/components/quotes/QuoteVersionHistory.tsx`, `src/components/replenishments/ReplenishmentCards.tsx`, `src/components/sicoob/orders/OrderPaymentReceiptsCard.tsx`, `src/hooks/bi/useSmartAlerts.ts`, `src/hooks/gravacao/gravacao-constants.ts`, `src/lib/bi/pptxGenerator.ts`, `src/lib/personalization/transformers.ts`, `src/lib/utils.ts`, `src/pages/ClientDetailPage.tsx`, `src/pages/ComparePage.tsx`, `src/pages/FavoritesPage.tsx`, `src/pages/QuotesListPage.tsx`, `src/pages/admin/sicoob/tabs/BudgetsTab.tsx`, `src/pages/advanced-price-search/types.ts`, `src/pages/product-detail/ProductDetailHeroSections.tsx`, `src/pages/product-match/MatchCards.tsx`, `src/pages/product-match/ProductSearchPanel.tsx`, `src/pages/quotes-dashboard/useQuotesDashboard.ts`, `src/pages/sicoob/StorePage.tsx`, `src/pages/sicoob/admin/CampaignsPage.tsx`, `src/pages/sicoob/orders/OrderDetailPage.tsx`, `src/utils/excelExport.ts`, `src/utils/productPdfExport.ts`, `src/utils/quote-calculations.ts`, `src/utils/sicoob/orderDossierExport.ts`, `tests/components/bi/ComparisonAvailability.test.tsx`
* Aceite: Na raiz do repo: `rg --no-ignore -l -U -P "(const|function) (format\w*(Currency|Price|PriceBound|BRL)|fmt\w*|brl|moeda|currency)\b[\s\S]{0,190}?(style: ?['\"]currency|R\\$)" src -g '*.ts' -g '*.tsx' -g '!src/lib/format.ts' -g '!*.test.*' -g '!*.spec.*' | wc -l` → 0 (hoje 83); npm run typecheck:baseline sem erro novo; `npx vitest run tests/components/bi/ComparisonAvailability.test.tsx` passa; em /inteligencia-comercial a 375 px, Faturamento e Ticket Médio cabem no cartão.
* Impacto: M · Esforço: G · Risco: M
* Depende de: —
* Status: [ ]

# Onda 3 — Fontes e proporções globais (6)

Impacto A desta onda, para fazer primeiro (respeitando as dependências): E078.

### E074 — Tirar a fonte Inter do carregamento e usar uma só letra nos temas

* Onda: 3 Fontes e proporções globais
* Tipo: Ajuste
* Problema: O index.html pede 3 famílias e 11 pesos, mas a Inter só é usada nas skins GX, que quase ninguém escolhe.
* Usuário percebe: O portal usa a mesma letra em todos os temas, inclusive nos temas de jogo, e carrega uma lista de fontes menor ao abrir.
* Evidência: `index.html:22` · `index.html:23` · `src/lib/theme-presets.ts:631` · `tests/lib/theme-presets.test.ts:174` · `src/pages/admin/AdminCMSPage.tsx:517` (11 pesos carregados em 3 famílias; 4 deles (36%) são de Inter; em 165 telas capturadas no tema padrão, 0 textos em Inter (18.815 em Plus Jakarta Sans, 1.098 em Outfit, 1.652 em letra de máquina)) — NÃO VERIFICADO VISUALMENTE
* Mudança: 1) index.html:22 e :23: remover 'family=Inter:wght@400;500;600;700&amp;' da URL. 2) theme-presets.ts:631: GX_FONT_STACK → "'Plus Jakarta Sans', system-ui, sans-serif"; atualizar o comentário da linha 188. 3) tests/lib/theme-presets.test.ts: nos testes das skins GX (171-175, 347-363 e 377-381) esperar 'Plus Jakarta Sans' no lugar de 'Inter' e apagar a comparação de ordem entre as duas. Trocar também nas linhas 556, 568, 579 e 604 do mesmo arquivo (o teste da linha 826 fica). Em tests/lib/theme-radius-smoke.test.ts, linhas 61, 68 e 99: Inter → Plus Jakarta Sans. Em tests/lib/theme-fonts-preload.test.ts, linhas 21-22: o teste passa a exigir que index.html não contenha "family=Inter"; linha 32: Inter → Outfit; ajustar o comentário do topo. 4) AdminCMSPage.tsx:517: remover a opção Inter. public/offline.html fica como está (usa fonte do sistema, não baixa nada).
* Arquivos: `index.html`, `src/lib/theme-presets.ts`, `tests/lib/theme-presets.test.ts`, `src/pages/admin/AdminCMSPage.tsx`, `tests/lib/theme-radius-smoke.test.ts`, `tests/lib/theme-fonts-preload.test.ts`
* Aceite: `rg -n "family=Inter|'Inter'|value=\"Inter\"" index.html src | wc -l` → 0 (hoje 4); `npx vitest run tests/lib/theme-presets.test.ts tests/lib/theme-radius-smoke.test.ts tests/lib/theme-fonts-preload.test.ts` passa; em uma skin GX, o texto da página aparece em Plus Jakarta Sans.
* Impacto: B · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E075 — Tirar os pesos 550, 650 e 750 do tema claro

* Onda: 3 Fontes e proporções globais
* Tipo: Correção
* Problema: O index.css redefine font-medium, font-semibold e font-bold para 550, 650 e 750, pesos que a fonte carregada não tem (só 400, 500, 600 e 700).
* Usuário percebe: Textos em destaque ficam com o mesmo peso no tema claro e no escuro.
* Evidência: `src/index.css:528` · `src/index.css:531` · `src/index.css:534` (7.985 de 15.462 textos (51,6%) capturados em 165 telas usam peso 550, 650 ou 750, que não existem na fonte)
* Mudança: src/index.css, só os números: ":root .font-medium" 550 → 500 (linha 528), ":root .font-semibold" 650 → 600 (531), ":root .font-bold" 750 → 700 (534). Manter os seletores: enquanto existir o peso 450 global, são eles que seguram o negrito em span, p, td e text-sm.
* Arquivos: `src/index.css`
* Aceite: `rg -o --no-filename -e 'font-weight: (550|650|750)' src/index.css | wc -l` → 0 (hoje 3) e, no navegador, um span.font-medium, um span.font-semibold e um span.font-bold dão 500, 600 e 700 nos dois temas
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E076 — Remover o peso 450 imposto a todo p, span, label, td, th e li

* Onda: 3 Fontes e proporções globais
* Tipo: Correção
* Problema: A regra global que impõe peso 450 a p, span, label, td, th e li impede o texto interno de herdar o negrito do pai no tema claro.
* Usuário percebe: Palavras em negrito dentro de títulos e botões aparecem realmente em negrito no tema claro, iguais ao escuro.
* Evidência: `src/index.css:504` · `src/index.css:517` · `src/index.css:521` · `src/index.css:510` (7.272 de 15.462 textos (47,0%) capturados em 165 telas renderizam em 450; medido: h2 em negrito > span = 450 no claro e 700 no escuro; botão semibold > span = 450 no claro e 600 no escuro)
* Mudança: src/index.css: 1) ":root body": font-weight 450 → 400. 2) Apagar o bloco ":root p, :root span, … :root dt {450}" e o bloco ":root .text-sm, :root .text-xs {450}". 3) Apagar o bloco ":root .text-muted-foreground" inteiro: depois da E008 ele só tem o font-weight. 4) Apagar ".dark body {400}", o bloco ".dark p, .dark span … {inherit}" e os seis ":root `.font-*`" e ".dark `.font-*`", que passam a repetir o Tailwind. 5) No mesmo @layer base, criar "th { font-weight: 500; }".
* Arquivos: `src/index.css`
* Aceite: `rg -o --no-filename -e 'font-weight: 450' src/index.css | wc -l` → 0 (hoje 4); `rg -n -e '^  (:root|\.dark) \.font-(medium|semibold|bold)' src/index.css | wc -l` → 0 (hoje 6); e um span dentro de h2.font-bold dá peso 700 nos dois temas
* Impacto: M · Esforço: P · Risco: M
* Depende de: E008, E075
* Status: [ ]

### E077 — Fixar os títulos sem tamanho definido em 24, 18, 16 e 14 px

* Onda: 3 Fontes e proporções globais
* Tipo: Correção
* Problema: A base em index.css faz h1–h4 crescerem com a largura da janela: em 1366 px, um título sem classe de tamanho sai com 48 px (h1), 36 (h2), 30 (h3) e 24 (h4).
* Usuário percebe: Os títulos ficam proporcionais: o nome da página é o maior texto, o do cartão vem logo abaixo, e sobra espaço para o conteúdo na primeira tela.
* Evidência: `src/index.css:580` · `src/index.css:594` · `src/index.css:608` · `src/pages/admin/KitTemplatesAdminPage.tsx:151` · `src/components/kit-library/KitCard.tsx:115` · `src/pages/GestorCompras.tsx:69` (8 regras responsivas de h1–h4; 55 títulos visíveis no código sem classe de tamanho (1 h1, 5 h2, 31 h3, 18 h4). Medido a 1366 px: 48/36/30/24 px.)
* Mudança: src/index.css, @layer base: apagar os 8 blocos @screen md/lg de h1–h4 e deixar h1 { @apply text-2xl font-bold leading-8; } h2 { @apply text-lg leading-6; } h3 { @apply text-base leading-6; } h4 { @apply text-sm leading-5; }. O peso de h2–h4 continua vindo da regra comum que já existe. Em DemoPortalPage.tsx:274 (vitrine), acrescentar text-2xl ao h2 para ele não encolher além do necessário. Títulos que já têm classe de tamanho não mudam.
* Arquivos: `src/index.css`, `src/pages/sicoob/DemoPortalPage.tsx`
* Aceite: `rg -U --count-matches --no-filename -g '*.css' -e '@screen (md|lg) \{\n\s+h[1-4] \{' src/index.css | awk '{s+=$1} END {print s+0}'` → 0 (hoje 8); e, a 1366 px, um \<h3> sem classe mede 16 px (hoje 30)
* Impacto: M · Esforço: P · Risco: M
* Depende de: —
* Status: [ ]

### E078 — Tirar a entrelinha de 1,625 imposta a todo p, span e div

* Onda: 3 Fontes e proporções globais
* Tipo: Correção
* Problema: A regra "p, span, div { leading-relaxed }" sobrepõe a altura de linha do elemento pai: um título de 18 px com span dentro ocupa 29 px de linha e leading-none deixa de valer.
* Usuário percebe: Títulos, etiquetas e linhas de tabela ficam mais compactos e alinhados, e cabe mais informação na mesma tela sem diminuir a letra.
* Evidência: `src/index.css:630` (1 regra global. Medido no navegador: span dentro de h2 text-lg = 29,25 px (sem a regra, 28); span dentro de div leading-none text-2xl = 39 px (sem a regra, 24); p sem classe = 26 px (sem a regra, 24). Linha de admin_cooperativas perde 10 px.) — NÃO VERIFICADO VISUALMENTE
* Mudança: src/index.css: apagar o bloco "p, span, div { @apply leading-relaxed; }". O texto passa a usar a entrelinha do próprio tamanho (16/24, 14/20, 12/16). Nenhuma tela precisa de ajuste: quem já escreve leading-relaxed na classe continua igual.
* Arquivos: `src/index.css`
* Aceite: `rg -o --no-filename -e '@apply leading-relaxed' src/index.css | wc -l` → 0 (hoje 1); e getComputedStyle de um span dentro de .text-lg dá lineHeight 28px (hoje 29,25px)
* Impacto: A · Esforço: P · Risco: M
* Depende de: —
* Status: [ ]

### E079 — Fazer o CardTitle nascer com 16 px, o tamanho de título de cartão

* Onda: 3 Fontes e proporções globais
* Tipo: Padronização
* Problema: CardTitle nasce em 24 px, o mesmo tamanho do título da página; 3 em cada 4 usos desfazem isso à mão e os que esquecem competem com o título da página.
* Usuário percebe: Fica claro qual é o título da página e qual é o de cada cartão, com o mesmo tamanho em todas as telas.
* Evidência: `src/components/ui/card.tsx:27` · `src/pages/PermissionsPage.tsx:130` · `src/pages/trends/TrendsCharts.tsx:53` · `src/pages/admin/AdminCentraisPage.tsx:128` (555 usos de CardTitle em 316 arquivos: 139 ficam no padrão de 24 px, 163 trocam para text-base, 138 para text-sm, 83 para text-lg, 21 para text-xs e 11 usam text-xl ou maior. Na tela, a 1366 px: 66 CardTitle em 24 px, em 44 de 165 rotas medidas.)
* Mudança: src/components/ui/card.tsx, CardTitle: `text-2xl font-semibold leading-none tracking-tight` → `text-card-title font-semibold` (16/24, peso 600). O font-semibold fica porque, quando o uso passa text-sm, o cn() descarta text-card-title e o peso iria junto. Em dois lugares o CardTitle é o único título da página e encolheria junto: em QuoteApprovalCard.tsx:121 (orçamento enviado ao cliente) usar className="text-page-title font-bold" e em FeatureDisabledPage.tsx:16 somar "text-page-title font-bold" às classes. Nenhum outro arquivo muda: os usos com tamanho próprio continuam valendo, inclusive os 11 de text-xl ou maior.
* Arquivos: `src/components/ui/card.tsx`, `src/components/quotes/QuoteApprovalCard.tsx`, `src/components/common/FeatureDisabledPage.tsx`
* Aceite: `rg -o 'text-2xl' src/components/ui/card.tsx | wc -l` → 0 (hoje 1); e, a 1366 px, os CardTitle de admin_centrais e admin_permissoes medem 16 px (hoje 24); na página pública de aprovação do orçamento, "Orçamento \<número>" continua com 24 px.
* Impacto: M · Esforço: P · Risco: M
* Depende de: E059
* Status: [ ]

# Onda 4 — Componentes base (16)

Impacto A desta onda, para fazer primeiro (respeitando as dependências): E080, E082, E084, E086, E089, E093.

### E080 — Criar um único bloco de erro com "Tentar novamente" e usá-lo na ficha do cliente

* Onda: 4 Componentes base
* Tipo: Padronização
* Problema: Não existe componente comum para "a consulta falhou": cada tela inventa o seu ou não tem nenhum.
* Usuário percebe: Quando um dado não carrega, a pessoa vê um aviso claro em português correto e um botão para tentar de novo, sempre com a mesma aparência.
* Evidência: `src/pages/ClientDetailPage.tsx:38` · `src/pages/sicoob/GestorDashboardPage.tsx:29` · `src/pages/OrdersPage.tsx:388` · `src/pages/admin/AdminTestSuitesPage.tsx:217` · `src/components/catalog/CatalogContent.tsx:165` (17 componentes locais de erro de carga, em 17 arquivos, cada um com desenho próprio; ConsultaFalhou aparece em 3 linhas de ClientDetailPage (1 definição e 2 usos).) — NÃO VERIFICADO VISUALMENTE
* Mudança: Mover ConsultaFalhou de src/pages/ClientDetailPage.tsx para o novo src/components/common/ErrorState.tsx, exportado como ErrorState, com as mesmas props (titulo, descricao, onRetry), role="alert", o mesmo Card border-destructive/30 bg-destructive/5 e o botão outline sm "Tentar novamente". Trocar os 2 usos da ficha do cliente pelo import e acentuar os textos deles e o aviso solto "Nao foi possivel carregar os pedidos deste cliente." do mesmo arquivo ("Não foi possível carregar…"), atualizando o teste que lê esses 3 textos. As etapas de aviso de falha (E125 a E128 e E131) passam a usar este componente.
* Arquivos: `src/components/common/ErrorState.tsx`, `src/pages/ClientDetailPage.tsx`, `tests/pages/ClientDetailPage.falha-de-consulta.test.tsx`
* Aceite: `test -f src/components/common/ErrorState.tsx && rg -o 'ConsultaFalhou|Nao foi' src/pages/ClientDetailPage.tsx | wc -l` → 0 (hoje o arquivo não existe e o comando falha); e `npx vitest run tests/pages/ClientDetailPage.falha-de-consulta.test.tsx` passa
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E081 — Padronizar o cabeçalho de página no componente PageHeader

* Onda: 4 Componentes base
* Tipo: Padronização
* Problema: O componente de cabeçalho existe e ninguém usa, e ele ainda repete a barra de caminho que o layout já mostra.
* Usuário percebe: Título, descrição e botões ficam sempre no mesmo lugar e com o mesmo tamanho, a partir da E096, que leva este cabeçalho às telas.
* Evidência: `src/components/layout/PageHeader.tsx:32` · `src/components/layout/PageHeader.tsx:20` · `src/components/layout/PageHeader.tsx:56` (0 importadores de PageHeader e de PageHeaderCompact; 7 linhas com "Breadcrumb" no arquivo; navigation/Breadcrumbs.tsx só é importado por ele.) — NÃO VERIFICADO VISUALMENTE
* Mudança: PageHeader passa a receber { title, description?, actions?, badge?, className? }: `<header className="mb-6 flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">`; bloco do título com `min-w-0 space-y-1 sm:flex-1 sm:basis-64`; h1 `font-display text-page-title` com o badge ao lado em `flex flex-wrap items-center gap-2`; descrição `text-sm text-muted-foreground`; ações `flex min-w-0 flex-wrap items-center gap-2`, para os botões descerem de linha em vez de vazar quando não cabem. Apagar breadcrumbs, showBreadcrumbs, PageHeaderCompact e o arquivo src/components/navigation/Breadcrumbs.tsx, que fica sem uso.
* Arquivos: `src/components/layout/PageHeader.tsx`, `src/components/navigation/Breadcrumbs.tsx`
* Aceite: `rg -o 'Breadcrumb|PageHeaderCompact' src/components/layout/PageHeader.tsx | wc -l` → 0 (hoje 12); e `rg -c 'text-page-title' src/components/layout/PageHeader.tsx` → 1 (hoje não acha nada)
* Impacto: B · Esforço: P · Risco: B
* Depende de: E059
* Status: [ ]

### E082 — Igualar a altura do botão à do campo (40/36/32) e parar de anular tamanhos

* Onda: 4 Componentes base
* Tipo: Correção
* Problema: O botão padrão pede 40 px, mas uma altura mínima fixa o leva a 44 px enquanto campo e seletor têm 40, e a mesma altura mínima anula em silêncio qualquer tamanho menor pedido pela tela.
* Usuário percebe: Botões e campos lado a lado ficam alinhados e as barras de ação ocupam menos espaço no computador; no celular, tudo continua fácil de tocar.
* Evidência: `src/components/ui/button.tsx:27` · `src/components/ui/button.tsx:28` · `src/components/ui/button.tsx:31` · `src/components/ui/input.tsx:11` · `src/components/ui/select.tsx:20` (5 linhas com altura mínima fixa em button.tsx. Medido a 1366 px pela auditoria: 537 de 1.108 botões do conteúdo saem mais altos que a classe escrita e 35 de 37 pares campo+botão têm alturas diferentes. Remedido nesta revisão: botão mediano de admin_centrais, admin_usuarios e admin_cooperativas com 44 px.)
* Mudança: src/components/ui/button.tsx, size: default `h-10 px-4`; sm `h-9 px-3`; novo xs `h-8 px-2 text-xs`; lg `h-12 px-8 text-base` (só para vitrine; tela de trabalho usa no máximo o padrão de 40); icon `h-10 w-10`; novo icon-sm `h-8 w-8`; apagar xl (0 usos) e tirar "xl" do tipo de buttonSize em QuickAddToQuote.tsx. Tirar os min-h/min-w fixos e pôr na base `min-h-8 [@media(pointer:coarse)]:min-h-11`; em icon e icon-sm também `min-w-8 [@media(pointer:coarse)]:min-w-11`. Em input.tsx e no SelectTrigger de select.tsx acrescentar `[@media(pointer:coarse)]:min-h-11`, para campo e botão continuarem iguais no toque. Testes: em tests/e2e/ui-components.test.tsx, o teste de alvo de toque passa a esperar `[@media(pointer:coarse)]:min-h-11` no lugar de `min-h-[44px]`; regravar o retrato de Magic Up com `npx vitest run tests/components/magic-up-onda5.test.tsx --update` (o --update vai no fim: antes do caminho ele roda a suíte inteira).
* Arquivos: `src/components/ui/button.tsx`, `src/components/ui/input.tsx`, `src/components/ui/select.tsx`, `src/components/products/QuickAddToQuote.tsx`, `tests/e2e/ui-components.test.tsx`, `tests/components/__snapshots__/magic-up-onda5.test.tsx.snap`
* Aceite: `rg -o 'min-[hw]-\[(36|44|48|56)px\]' src/components/ui/button.tsx | wc -l` → 0 (hoje 6); e, a 1366 px com mouse, botão padrão, Input e SelectTrigger medem 40 px (hoje 44/40/40); com pointer: coarse, os três medem 44 px; e `npx vitest run tests/e2e/ui-components.test.tsx tests/components/magic-up-onda5.test.tsx` passa
* Impacto: A · Esforço: M · Risco: M
* Depende de: —
* Status: [ ]

### E083 — Trocar as alturas escritas à mão nos botões por size="xs" e size="icon-sm"

* Onda: 4 Componentes base
* Tipo: Padronização
* Problema: As telas pedem botões compactos repetindo a mesma combinação de classes em vez de usar um tamanho do componente.
* Usuário percebe: Botões pequenos ficam com a mesma altura e letra legível em todas as telas, em vez de cada barra ter o seu tamanho.
* Evidência: `src/components/admin/DiscountManagementPanel.tsx:341` · `src/components/admin/ProductPersonalizationManager.tsx:234` · `src/components/orders/OrderTemplatesSheet.tsx:98` · `src/components/admin/connections/ExportButton.tsx:103` (559 botões em 285 arquivos com altura h-4 a h-8 escrita à mão (sm+h-7 171, icon+h-8 100, sm+h-8 90, icon+h-7 71, icon+h-6 49, sm+h-6 47, icon+h-5 11, outros 20). O comando de aceite enxerga 557 (554 depois das etapas anteriores). Outros 71 botões só repetem h-9 ou h-10 sobre o tamanho que já tem essa altura; 24 arquivos têm apenas esses.)
* Mudança: size="sm", sem size ou com size variável + h-5…h-8 → size="xs", apagando `h-*`, text-xs, text-[9..11px] e px-2. size="icon" + h-4…h-8 w-4…w-8, e size="sm" com largura igual à altura e p-0 → size="icon-sm", apagando `h-*`, `w-*` e p-0. size="icon" + h-9/h-10 w-9/w-10 → só size="icon". h-9 repetido sobre sm e h-10 repetido sobre o padrão → apagar. Em admin/users/UserTable.tsx sai também o provisório da E058: `[@media(pointer:fine)]:min-h-8 [@media(pointer:fine)]:min-w-8`. Exceção: em ui/carousel.tsx, as duas setas continuam com size={size} e o valor padrão da prop passa de "icon" para "icon-sm"; só saem h-8 e w-8. As demais classes (cor, posição, w-full, px-1, px-1.5, px-2.5, px-3 e variações como sm:h-9) ficam. Regravar o retrato de Magic Up com `npx vitest run tests/components/magic-up-onda5.test.tsx --update` (o --update vai no fim: antes do caminho ele roda a suíte inteira). Nada muda no clique nem no rótulo.
* Arquivos: `src/components/admin/CouponManager.tsx`, `src/components/admin/DiscountManagementPanel.tsx`, `src/components/admin/GoalTracker.tsx`, `src/components/admin/ImageUploadButton.tsx`, `src/components/admin/InlineEditField.tsx`, `src/components/admin/ProductPersonalizationManager.tsx`, `src/components/admin/ProductsManager.tsx`, `src/components/admin/SystemFeatureToggles.tsx`, `src/components/admin/access-security/CityWhitelistTab.tsx`, `src/components/admin/access-security/IpWhitelistTab.tsx`, `src/components/admin/categories/CategoryTreeDiagram.tsx`, `src/components/admin/common/AdminDataTable.tsx`, `src/components/admin/connections/AutoTestJobStatusCard.tsx`, `src/components/admin/connections/BridgeProductsPreviewPanel.tsx`, `src/components/admin/connections/ConnectionTestDetailsDialog.tsx`, `src/components/admin/connections/ConnectionsOverviewFilters.tsx`, `src/components/admin/connections/ConnectionsOverviewTable.tsx`, `src/components/admin/connections/CredentialsChangedBanner.tsx`, `src/components/admin/connections/ErrorDetailsDialog.tsx`, `src/components/admin/connections/ExportButton.tsx`, `src/components/admin/connections/FailedDeliveriesPanel.tsx`, `src/components/admin/connections/FieldSourceDrillDownDialog.tsx`, `src/components/admin/connections/InboundEventsPanel.tsx`, `src/components/admin/connections/IntegrationsHealthCard.tsx`, `src/components/admin/connections/NotificationWebhooksPanel.tsx`, `src/components/admin/connections/RetestButton.tsx`, `src/components/admin/connections/SecretErrorAlert.tsx`, `src/components/admin/connections/WebhookPlaygroundPanel.tsx`, `src/components/admin/connections/WebhooksTab.tsx`, `src/components/admin/connections/ZoneSection.tsx`, `src/components/admin/group-personalization/GroupLocationCard.tsx`, `src/components/admin/personalization-manager/ComponentAccordionItem.tsx`, `src/components/admin/products/NewSupplierDialog.tsx`, `src/components/admin/products/ProductFiltersBar.tsx`, `src/components/admin/products/ProductFormFullscreen.tsx`, `src/components/admin/products/ProductMaterialsSection.tsx`, `src/components/admin/products/ProductVariantsSection.tsx`, `src/components/admin/products/ProductVideoGallery.tsx`, `src/components/admin/products/SupplierFiscalInfo.tsx`, `src/components/admin/products/image-gallery/ImageBulkToolbar.tsx`, `src/components/admin/products/image-gallery/ImageGrid.tsx`, `src/components/admin/products/image-gallery/ImageMetaEditor.tsx`, `src/components/admin/products/image-gallery/ImageUploadArea.tsx`, `src/components/admin/products/kit-components/ComponentMediaManager.tsx`, `src/components/admin/products/kit-components/PrintAreaForm.tsx`, `src/components/admin/products/kit-components/PrintAreasManager.tsx`, `src/components/admin/products/kit-components/ProductKitComponentsSection.tsx`, `src/components/admin/products/new-supplier/tabs/ContactsTab.tsx`, `src/components/admin/products/sections/ProductEngravingSection.tsx`, `src/components/admin/products/sections/ProductSupplierSection.tsx`, `src/components/admin/products/video-gallery/VideoGrid.tsx`, `src/components/admin/products/video-gallery/VideoMetaEditor.tsx`, `src/components/admin/products/video-gallery/VideoUploadArea.tsx`, `src/components/admin/ramos-segmentos-manager/RamoCard.tsx`, `src/components/admin/security/ActiveIpsList.tsx`, `src/components/admin/security/RecentAuditTable.tsx`, `src/components/admin/security/SecurityAnalytics.tsx`, `src/components/admin/security/SuspiciousTokensPanel.tsx`, `src/components/admin/suppliers-manager/SupplierFormDialog.tsx`, `src/components/admin/suppliers-manager/SupplierListHeader.tsx`, `src/components/admin/suppliers-manager/SupplierTable.tsx`, `src/components/admin/telemetry/AppHealthDashboard.tsx`, `src/components/admin/telemetry/EdgeFunctionLogsPanel.tsx`, `src/components/admin/telemetry/ResolveProductsSelectComparisonCard.tsx`, `src/components/admin/users/EditUserDialog.tsx`, `src/components/admin/users/UserTable.tsx`, `src/components/ai/AIChat.tsx`, `src/components/ai/AIMockupAssistant.tsx`, `src/components/bi/BIProductCard.tsx`, `src/components/bi/BITourGuide.tsx`, `src/components/bi/ClientComparator.tsx`, `src/components/bi/ClientVsIndustryComparison.tsx`, `src/components/cart/BundleSuggestionCard.tsx`, `src/components/cart/CartCompanyPicker.tsx`, `src/components/cart/CartCompanyPickerDialog.tsx`, `src/components/cart/CartHeaderButton.tsx`, `src/components/cart/CouponInput.tsx`, `src/components/cart/cart-utils/CartDialogs.tsx`, `src/components/catalog/CatalogToolbar.tsx`, `src/components/categories/CategorySidebarPanel.tsx`, `src/components/categories/CategoryTreeNavigation.tsx`, `src/components/cms/BannerCarousel.tsx`, `src/components/collections/CollectionGridCard.tsx`, `src/components/collections/CollectionListItem.tsx`, `src/components/collections/CollectionTableView.tsx`, `src/components/collections/CollectionsTrashView.tsx`, `src/components/collections/ExternalCollectionCard.tsx`, `src/components/collections/ExternalCollectionTableView.tsx`, `src/components/compare/CompareEmptyStateSmart.tsx`, `src/components/compare/OtherSuppliersRow.tsx`, `src/components/compare/RecentComparisonsSidebar.tsx`, `src/components/compare/SimilarProductsRail.tsx`, `src/components/compare/SyncedZoomGallery.tsx`, `src/components/dashboard/widget-filters/WidgetFiltersBar.tsx`, `src/components/debug/APIInspector.tsx`, `src/components/dev/DiagnosticOverlay.tsx`, `src/components/expert/FlowFilterPanel.tsx`, `src/components/expert/chat/ChatHeader.tsx`, `src/components/expert/chat/ChatHistoryPanel.tsx`, `src/components/favorites/FavoriteListsSidebar.tsx`, `src/components/favorites/FavoritesClientPicker.tsx`, `src/components/favorites/FavoritesSortBar.tsx`, `src/components/favorites/FavoritesTrashView.tsx`, `src/components/favorites/ItemNoteEditor.tsx`, `src/components/favorites/QuickListPicker.tsx`, `src/components/filters/ColorGroupFilter.tsx`, `src/components/filters/PresetsBar.tsx`, `src/components/filters/SavedFilters.tsx`, `src/components/filters/StickyFilterBar.tsx`, `src/components/filters/filter-panel/FilterPanelHeader.tsx`, `src/components/intelligence/CategoryRanking.tsx`, `src/components/intelligence/HotSearchesCard.tsx`, `src/components/intelligence/IntelligenceEmptyState.tsx`, `src/components/intelligence/IntelligenceFilterBar.tsx`, `src/components/intelligence/RankingFilterToolbar.tsx`, `src/components/intelligence/UnmetDemandCard.tsx`, `src/components/inventory/FutureStockDialog.tsx`, `src/components/inventory/StockAlertCard.tsx`, `src/components/inventory/StockAlertsIndicator.tsx`, `src/components/inventory/StockFilterToolbar.tsx`, `src/components/inventory/VariantStockTable.tsx`, `src/components/inventory/risk/ProductRiskDetail.tsx`, `src/components/inventory/rows/ProductRow.tsx`, `src/components/kit-builder/BoxSelector.tsx`, `src/components/kit-builder/FreightEstimator.tsx`, `src/components/kit-builder/IdentitySuggestionButton.tsx`, `src/components/kit-builder/KitBuilderHeader.tsx`, `src/components/kit-builder/KitCollaborationPanel.tsx`, `src/components/kit-builder/KitMarginSimulator.tsx`, `src/components/kit-builder/KitMobileSummaryBar.tsx`, `src/components/kit-builder/KitOccasionSelector.tsx`, `src/components/kit-builder/KitOnboardingTour.tsx`, `src/components/kit-builder/KitShareLinkDialog.tsx`, `src/components/kit-builder/KitSmartSuggestions.tsx`, `src/components/kit-builder/KitVariantsManager.tsx`, `src/components/kit-builder/PersonalizationConfig.tsx`, `src/components/kit-builder/SelectedItemsBadges.tsx`, `src/components/kit-builder/VariantSelector.tsx`, `src/components/kit-builder/kit-summary/KitCompositionCard.tsx`, `src/components/kit-library/KitCard.tsx`, `src/components/kit-library/KitCategoryChips.tsx`, `src/components/kit-library/KitLibraryFilters.tsx`, `src/components/layout/Header.tsx`, `src/components/layout/PanelComponents.tsx`, `src/components/layout/SidebarReorganized.tsx`, `src/components/magic-up/AdImageResult.tsx`, `src/components/magic-up/MagicUpBatchGenerationPanel.tsx`, `src/components/magic-up/MagicUpCurationStatus.tsx`, `src/components/magic-up/MagicUpFeedbackPanel.tsx`, `src/components/magic-up/MagicUpLogoLibrary.tsx`, `src/components/magic-up/MagicUpVariationComparator.tsx`, `src/components/mockup/AreaCard.tsx`, `src/components/mockup/MockupAnnotations.tsx`, `src/components/mockup/MockupHistoryPanel.tsx`, `src/components/mockup/MockupLightbox.tsx`, `src/components/mockup/MockupProductSelector.tsx`, `src/components/mockup/MockupResultCard.tsx`, `src/components/mockup/MockupTemplateMenu.tsx`, `src/components/mockup/MockupTemplatesMenu.tsx`, `src/components/mockup/ProductSearchCombobox.tsx`, `src/components/mockup/TemplateSelector.tsx`, `src/components/mockup/logo-editor/LogoSizeControls.tsx`, `src/components/notifications/NotificationDrawer.tsx`, `src/components/notifications/SystemAlertsSection.tsx`, `src/components/novelties/NoveltyProductGrid.tsx`, `src/components/onboarding/OnboardingTour.tsx`, `src/components/onboarding/RestartTourButton.tsx`, `src/components/orders/BatchExportDialog.tsx`, `src/components/orders/ConsolidationHistoryColumn.tsx`, `src/components/orders/OrderAuditTimeline.tsx`, `src/components/orders/OrderComments.tsx`, `src/components/orders/OrderConsolidationPanel.tsx`, `src/components/orders/OrderDetailSheet.tsx`, `src/components/orders/OrderFilters.tsx`, `src/components/orders/OrderTemplatesSheet.tsx`, `src/components/orders/PilotApprovalPanel.tsx`, `src/components/orders/QuickReplySelector.tsx`, `src/components/personalization/TechniqueSLACard.tsx`, `src/components/personalization/TechniqueSelector.tsx`, `src/components/pricing/QuantityPriceCalculator.tsx`, `src/components/pricing/calculator/TechniqueConfigCard.tsx`, `src/components/pricing/simulator/EngravingList.tsx`, `src/components/pricing/simulator/ProductSearch.tsx`, `src/components/product-registration/sections/MediaAttributesSection.tsx`, `src/components/products/BulkActionBar.tsx`, `src/components/products/EnhancedProductCard.tsx`, `src/components/products/LayoutPopover.tsx`, `src/components/products/PriceFreshnessThresholdEditor.tsx`, `src/components/products/ProductInfoBar.tsx`, `src/components/products/QuickAddToQuote.tsx`, `src/components/products/RecentlyViewedBar.tsx`, `src/components/products/RecentlyViewedPopover.tsx`, `src/components/products/SmartRecommendations.tsx`, `src/components/products/StatsPopover.tsx`, `src/components/products/StockHistoryChart.tsx`, `src/components/products/gallery/GalleryFullscreen.tsx`, `src/components/products/kit-composition/KitComponentCard.tsx`, `src/components/products/list-item/ListItemActions.tsx`, `src/components/products/table-view/TableRowActions.tsx`, `src/components/products/variant-grid/BulkToolbar.tsx`, `src/components/quotes/DraggableQuoteItems.tsx`, `src/components/quotes/OneClickReorderQuote.tsx`, `src/components/quotes/QuoteBuilderSummaryColumn.tsx`, `src/components/quotes/QuoteCommentsSection.tsx`, `src/components/quotes/QuoteConsolidationPanel.tsx`, `src/components/quotes/QuoteHistoryPanel.tsx`, `src/components/quotes/QuoteItemArtVersionsPanel.tsx`, `src/components/quotes/QuoteItemDetailSheet.tsx`, `src/components/quotes/QuoteKanbanBoard.tsx`, `src/components/quotes/QuoteProductCustomization.tsx`, `src/components/quotes/QuoteRowQuickActions.tsx`, `src/components/quotes/QuoteSignaturePad.tsx`, `src/components/quotes/QuoteSingularApprovalActions.tsx`, `src/components/quotes/QuoteTemplateForm.tsx`, `src/components/quotes/QuoteTemplateSelector.tsx`, `src/components/quotes/QuoteTemplatesList.tsx`, `src/components/quotes/QuoteValidityBanner.tsx`, `src/components/quotes/QuoteVersionHistory.tsx`, `src/components/quotes/QuotesConfigurableList.tsx`, `src/components/quotes/QuotesViewSwitcher.tsx`, `src/components/quotes/TagManager.tsx`, `src/components/quotes/admin-templates/TemplateGridView.tsx`, `src/components/quotes/admin-templates/TemplateTableView.tsx`, `src/components/quotes/builder/CommercialConditions.tsx`, `src/components/replenishments/ReplenishmentToolbar.tsx`, `src/components/reports/ScheduledReportsManager.tsx`, `src/components/search/AdvancedSearch.tsx`, `src/components/search/SearchWithSuggestions.tsx`, `src/components/search/SmartSearchInput.tsx`, `src/components/settings/NotificationOmnichannelPanel.tsx`, `src/components/sicoob/BudgetAuditCard.tsx`, `src/components/sicoob/invitations/InvitationEventsTimeline.tsx`, `src/components/sicoob/orders/AIOrderPredictor.tsx`, `src/components/sicoob/orders/LogisticsCommandCenter.tsx`, `src/components/sicoob/orders/OrderAddItemDialog.tsx`, `src/components/sicoob/orders/OrderCommentsTab.tsx`, `src/components/sicoob/orders/OrderIncidentDialog.tsx`, `src/components/sicoob/orders/OrderIncidentsTab.tsx`, `src/components/simulator/wizard/ConfirmedSummary.tsx`, `src/components/simulator/wizard/PersonalizationSummary.tsx`, `src/components/simulator/wizard/PersonalizationTabs.tsx`, `src/components/simulator/wizard/QuantityRangeComparison.tsx`, `src/components/simulator/wizard/RemovePersonalizationDialog.tsx`, `src/components/simulator/wizard/ScenarioComparePanel.tsx`, `src/components/simulator/wizard/StepProduct.tsx`, `src/components/simulator/wizard/StepSpecs.tsx`, `src/components/system/BridgeStatusBanner.tsx`, `src/components/system/CloudStatusBanner.tsx`, `src/components/ui/carousel.tsx`, `src/components/ui/sidebar.tsx`, `src/components/workflows/WorkflowStepCard.tsx`, `src/pages/Auth.tsx`, `src/pages/BusinessIntelligencePage.tsx`, `src/pages/CollectionsPage.tsx`, `src/pages/CustomizableDashboard.tsx`, `src/pages/DropboxBrowserPage.tsx`, `src/pages/FavoritesPage.tsx`, `src/pages/FiltersPage.tsx`, `src/pages/MagicUpPublicSharePage.tsx`, `src/pages/NotificationsPage.tsx`, `src/pages/QuotesKanbanPage.tsx`, `src/pages/SellerCartsPage.tsx`, `src/pages/SimuladorWizard.tsx`, `src/pages/admin/AdminCentraisPage.tsx`, `src/pages/admin/AdminPAsPage.tsx`, `src/pages/admin/AdminRbacRoutesPage.tsx`, `src/pages/admin/AdminSegurancaAcessoPage.tsx`, `src/pages/admin/AdminSingularesPage.tsx`, `src/pages/admin/DevChallengeExamplesPage.tsx`, `src/pages/admin/KitTemplatesAdminPage.tsx`, `src/pages/admin/PriceFreshnessSettings.tsx`, `src/pages/admin/ai-usage/AiQuotaManager.tsx`, `src/pages/admin/qa/QARunDetailPage.tsx`, `src/pages/admin/qa/ReleaseEvidencesPage.tsx`, `src/pages/admin/sicoob/tabs/BudgetsTab.tsx`, `src/pages/magic-up/MagicUpConfigPanel.tsx`, `src/pages/magic-up/MagicUpResultPanel.tsx`, `src/pages/mockup-generator/MockupToolbar.tsx`, `src/pages/product-detail/ProductDetailHeroSections.tsx`, `src/pages/product-match/MatchCards.tsx`, `src/pages/seller-carts/CartSidebar.tsx`, `src/pages/sicoob/orders/OrdersPage.tsx`, `src/pages/sicoob/reports/SicoobReportsPage.tsx`, `src/pages/trends/TrendsCharts.tsx`, `src/components/admin/DiscountApprovalHeaderBadge.tsx`, `src/components/admin/products/CategoryCascadeSelector.tsx`, `src/components/admin/products/NewCategoryDialog.tsx`, `src/components/admin/products/new-supplier/tabs/AddressTab.tsx`, `src/components/admin/products/new-supplier/tabs/BasicDataTab.tsx`, `src/components/cart/CartActionsMenu.tsx`, `src/components/catalog/CatalogHeader.tsx`, `src/components/compare/FloatingCompareBar.tsx`, `src/components/expert/chat/ChatInputBar.tsx`, `src/components/mobile/MobileProductActions.tsx`, `src/components/products/ProductGallery.tsx`, `src/components/products/ProductQuickView.tsx`, `src/components/products/ProductStickyHeader.tsx`, `src/components/products/ZoomableGallery.tsx`, `src/components/products/quick-view/QuickViewGallery.tsx`, `src/components/products/zoomable-gallery/GalleryToolbar.tsx`, `src/components/quotes/AdminTemplatesManager.tsx`, `src/components/quotes/QuoteDiscountApprovalActions.tsx`, `src/components/search/GlobalSearchPaletteView.tsx`, `src/components/sicoob/orders/OrderActionDialog.tsx`, `src/pages/admin/AdminProductFormPage.tsx`, `src/pages/sicoob/orders/OrderDetailPage.tsx`, `src/pages/sicoob/orders/OrdersKanbanPage.tsx`, `src/pages/sicoob/reports/SicoobKpiPage.tsx`, `tests/components/__snapshots__/magic-up-onda5.test.tsx.snap`
* Aceite: `rg --no-ignore -oU '<Button\b(?:=>|[^>])*?\bh-(4|5|6|7|8)\b' src -g '*.tsx' -g '!**/*.test.tsx' -g '!**/__tests__/**' | rg -c '<Button'` → não imprime nada, ou seja, zero (hoje 557); e `npx vitest run tests/components/magic-up-onda5.test.tsx` passa
* Impacto: M · Esforço: G · Risco: M
* Depende de: E082
* Status: [ ]

### E084 — Compactar as tabelas: cabeçalho de 40 px e linha com 16 px a menos

* Onda: 4 Componentes base
* Tipo: Padronização
* Problema: Cabeçalho de 48 px e célula com 16 px de respiro em cima e embaixo, somados a botões de 44 px, deixam cada linha com cerca de 77 px.
* Usuário percebe: Cabem mais registros na tela antes de rolar e os números ficam alinhados em coluna, fáceis de comparar.
* Evidência: `src/components/ui/table.tsx:49` · `src/components/ui/table.tsx:60` · `src/components/ui/table.tsx:8` (104 tabelas em 87 arquivos usam este componente; 6 de 669 células usam tabular-nums. Linha mediana a 1366 px, hoje e com a mudança simulada (já com E082): admin_centrais 77→56, admin_cooperativas 91,5→75,5, admin_usuarios 78,5→62,5, orcamentos_historico-aprovacoes 55→39 (de 6 para 9 linhas visíveis).)
* Mudança: src/components/ui/table.tsx: TableHead `h-12 px-4` → `h-10 px-3`; TableCell `p-4` → `px-3 py-2`; Table `text-sm` → `text-sm tabular-nums`. Nenhuma tela muda: as células que já pedem espaço próprio (py-1.5 nas densas; py-6 a py-12 nas mensagens de lista vazia) continuam valendo.
* Arquivos: `src/components/ui/table.tsx`
* Aceite: `rg -o 'h-12 px-4|"p-4 align' src/components/ui/table.tsx | wc -l` → 0 (hoje 2); e, a 1366×768, linha mediana de até 57 px em admin_centrais (hoje 77) e de até 40 px com 8 ou mais linhas visíveis em orcamentos_historico-aprovacoes (hoje 55 px e 6 linhas)
* Impacto: A · Esforço: P · Risco: M
* Depende de: E082
* Status: [ ]

### E085 — Manter o cabeçalho da tabela visível ao rolar no computador

* Onda: 4 Componentes base
* Tipo: Ajuste
* Problema: Ao rolar uma lista longa, o cabeçalho sai da tela e a pessoa perde o nome das colunas.
* Usuário percebe: Os nomes das colunas ficam sempre à vista enquanto a pessoa percorre uma lista longa.
* Evidência: `src/components/ui/table.tsx:7` · `src/components/ui/table.tsx:15` · `src/components/admin/telemetry/EdgeFunctionLogsPanel.tsx:396` (1 de 106 TableHeader é fixo. Tabelas longas medidas: admin_cadastros tem 48 linhas e 3.936 px de altura; admin_rbac-rotas tem 166 linhas. 6 TableHeader pedem fundo translúcido próprio (bg-muted/30 ou bg-muted/50).)
* Mudança: src/components/ui/table.tsx: invólucro `relative w-full overflow-auto` → `relative w-full overflow-auto lg:max-h-[calc(100dvh-10rem)] print:max-h-none`; TableHeader `[&_tr]:border-b border-primary/10 bg-primary/5` → `sticky top-0 z-10 bg-card print:static [&_tr]:border-b border-primary/10`; TableHead ganha `bg-primary/5`. Apagar o className="bg-muted/30" ou "bg-muted/50" dos 6 TableHeader que o têm, porque ele anula o fundo opaco e as linhas aparecem por trás do cabeçalho fixo; o de EdgeFunctionLogsPanel já é opaco e fica. Abaixo de lg não há altura máxima, para não criar rolagem dentro de rolagem no celular. Tabelas menores que a tela não mudam. As 12 tabelas que já ficam em caixa com rolagem própria seguem como estão.
* Arquivos: `src/components/ui/table.tsx`, `src/components/sicoob/LimitIncreaseApprovalsCard.tsx`, `src/pages/admin/AdminCentraisPage.tsx`, `src/pages/admin/AdminPAsPage.tsx`, `src/pages/admin/AdminSingularesPage.tsx`, `src/pages/sicoob/GestorApprovalsPage.tsx`, `src/pages/sicoob/GestorAuditPage.tsx`
* Aceite: `rg -o 'sticky top-0' src/components/ui/table.tsx | wc -l` → 1 (hoje 0); `rg --no-ignore -n '<TableHeader[^>]*bg-muted' src -g '*.tsx' | wc -l` → 0 (hoje 6); e, em admin_cadastros a 1366×768, com a tabela rolada até o fim, o topo do thead coincide com o topo da caixa da tabela
* Impacto: M · Esforço: P · Risco: M
* Depende de: —
* Status: [ ]

### E086 — Dar um tamanho compacto ao Badge e acabar com letra abaixo de 12 px

* Onda: 4 Componentes base
* Tipo: Padronização
* Problema: Quase metade das etiquetas reduz a letra à mão para 8, 9, 10 ou 11 px.
* Usuário percebe: As etiquetas de situação, prazo e contagem ficam legíveis sem esforço e com o mesmo formato em todas as telas.
* Evidência: `src/components/quotes/QuoteCard.tsx:36` · `src/pages/sicoob/orders/OrdersPage.tsx:253` · `src/components/ui/badge.tsx:7` (598 de 1.244 Badge com letra menor que 12 px, em 309 arquivos: 10 px 465, 9 px 102, 8 px 19, 11 px 12; 156 forçam altura h-4 ou h-5. O comando de aceite enxerga 596.)
* Mudança: src/components/ui/badge.tsx: novo `size`: default `min-h-6 px-2 py-0.5 text-xs`, sm `min-h-5 px-2 py-0 text-xs`; peso `font-semibold` → `font-medium`. Nos usos: text-[8..11px] com h-4/h-5/px-1/px-1.5/py-0 → size="sm" sem essas classes, apagando também h-3.5, h-5.5, h-6, px-2 e py-0.5 quando vierem junto. As demais (font-mono, font-bold, cor, posição) ficam. Contador (os 18 que já têm min-w ou largura fixa, como sino, carrinho e filtros): size="sm" com `min-w-5 justify-center px-1`. As cores ficam como estão. Altura mínima em vez de fixa, para etiqueta que quebra em duas linhas não vazar. Regravar o retrato de Magic Up com `npx vitest run tests/components/magic-up-onda5.test.tsx --update` (o --update vai no fim: antes do caminho ele roda a suíte inteira).
* Arquivos: `src/components/ui/badge.tsx`, `src/components/admin/DiscountApprovalHeaderBadge.tsx`, `src/components/admin/FreightTableEditor.tsx`, `src/components/admin/OwnershipRepairDialog.tsx`, `src/components/admin/ProductsManager.tsx`, `src/components/admin/SystemFeatureToggles.tsx`, `src/components/admin/categories/CategoriesManager.tsx`, `src/components/admin/connections/AutoTestJobStatusCard.tsx`, `src/components/admin/connections/BridgeProductsPreviewPanel.tsx`, `src/components/admin/connections/CardSourceDiagnostic.tsx`, `src/components/admin/connections/ConnectionDetailsDialog.tsx`, `src/components/admin/connections/ConnectionTestDetailsDialog.tsx`, `src/components/admin/connections/ConnectionsIncidentStrip.tsx`, `src/components/admin/connections/ConnectionsOverviewFilters.tsx`, `src/components/admin/connections/ConnectionsPulseBar.tsx`, `src/components/admin/connections/CredentialCacheMetricsPanel.tsx`, `src/components/admin/connections/CredentialsSourceIndicator.tsx`, `src/components/admin/connections/DataSourceDebugTab.tsx`, `src/components/admin/connections/ErrorDetailsDialog.tsx`, `src/components/admin/connections/EventsMultiSelect.tsx`, `src/components/admin/connections/ExpectedKeysMatchPanel.tsx`, `src/components/admin/connections/FailedDeliveriesPanel.tsx`, `src/components/admin/connections/FieldSourceDrillDownDialog.tsx`, `src/components/admin/connections/InboundEventsPanel.tsx`, `src/components/admin/connections/IncidentDetailsDrawer.tsx`, `src/components/admin/connections/KeysValidationTab.tsx`, `src/components/admin/connections/LastSyncRunPanel.tsx`, `src/components/admin/connections/NotificationWebhookLogsDialog.tsx`, `src/components/admin/connections/NotificationWebhooksPanel.tsx`, `src/components/admin/connections/RotationHistoryDialog.tsx`, `src/components/admin/connections/SecretErrorAlert.tsx`, `src/components/admin/connections/SecretsManagerHealthPanel.tsx`, `src/components/admin/connections/SmokeTestChecklist.tsx`, `src/components/admin/connections/TestAllConnectionsButton.tsx`, `src/components/admin/connections/WebhookPlaygroundPanel.tsx`, `src/components/admin/connections/WebhooksTab.tsx`, `src/components/admin/products/BulkImportDialog.tsx`, `src/components/admin/products/ProductFiltersBar.tsx`, `src/components/admin/products/ProductPreviewPanel.tsx`, `src/components/admin/products/ProductVariantsSection.tsx`, `src/components/admin/products/ProductVariationAxesConfig.tsx`, `src/components/admin/products/ProductVideoGallery.tsx`, `src/components/admin/products/SupplierFiscalInfo.tsx`, `src/components/admin/products/bulk-import/StepPreview.tsx`, `src/components/admin/products/image-gallery/ImageFilterBar.tsx`, `src/components/admin/products/image-gallery/ImageGrid.tsx`, `src/components/admin/products/image-gallery/ImagePreviewDialog.tsx`, `src/components/admin/products/kit-components/ComponentMediaManager.tsx`, `src/components/admin/products/kit-components/PrintAreasManager.tsx`, `src/components/admin/products/kit-components/ProductKitComponentsSection.tsx`, `src/components/admin/products/kit-components/VolumeValidation.tsx`, `src/components/admin/products/sections/ProductClassificationSection.tsx`, `src/components/admin/products/sections/ProductEngravingSection.tsx`, `src/components/admin/products/sections/ProductMediaSection.tsx`, `src/components/admin/products/sections/ProductSupplierSection.tsx`, `src/components/admin/products/sections/engraving/EngravingAreaCard.tsx`, `src/components/admin/products/video-gallery/VideoGrid.tsx`, `src/components/admin/ramos-segmentos-manager/RamoCard.tsx`, `src/components/admin/security/RlsAuditPanel.tsx`, `src/components/admin/security/SecureUploadManager.tsx`, `src/components/admin/security/TopOffenderIpsCard.tsx`, `src/components/admin/security/keys/McpKeyRow.tsx`, `src/components/admin/security/keys/audit/AutoRevocationsPanel.tsx`, `src/components/admin/security/keys/audit/FullScopeGrantsPanel.tsx`, `src/components/admin/security/keys/audit/McpAuditRow.tsx`, `src/components/admin/security/keys/audit/StepUpAttemptsPanel.tsx`, `src/components/admin/security/keys/diagnostics/FullOpDiagnosticsPanel.tsx`, `src/components/admin/security/role-migration/RoleMigrationPanel.tsx`, `src/components/admin/suppliers-manager/SupplierTable.tsx`, `src/components/admin/telemetry/AppHealthDashboard.tsx`, `src/components/admin/telemetry/BreakerStatusCard.tsx`, `src/components/admin/telemetry/BridgeAlertsCard.tsx`, `src/components/admin/telemetry/BridgeCallDetailDrawer.tsx`, `src/components/admin/telemetry/BridgesLiveCard.tsx`, `src/components/admin/telemetry/ColdStartRetriesPanel.tsx`, `src/components/admin/telemetry/ColdVsWarmCrmCard.tsx`, `src/components/admin/telemetry/EdgeFunctionLogsPanel.tsx`, `src/components/admin/telemetry/HighLimitTelemetryCard.tsx`, `src/components/admin/telemetry/OptimizationQueuePanel.tsx`, `src/components/admin/telemetry/PlatformFailureAlertBanner.tsx`, `src/components/admin/telemetry/ProductsListingLatencyAlert.tsx`, `src/components/admin/telemetry/QaBlockMonitorCard.tsx`, `src/components/admin/telemetry/RegressionGuardrailBanner.tsx`, `src/components/admin/telemetry/ResolveProductsSelectComparisonCard.tsx`, `src/components/admin/telemetry/WebVitalsPanel.tsx`, `src/components/admin/users/RoleAuditLogPanel.tsx`, `src/components/ai/AIMockupAssistant.tsx`, `src/components/bi/BIBriefingMode.tsx`, `src/components/bi/BIDataSourceBadge.tsx`, `src/components/bi/BIProductCard.tsx`, `src/components/bi/BundleSuggestions.tsx`, `src/components/bi/ChurnRiskBanner.tsx`, `src/components/bi/ClientAffinityProducts.tsx`, `src/components/bi/ClientCategoryRadar.tsx`, `src/components/bi/ClientComparator.tsx`, `src/components/bi/ClientLookalikes.tsx`, `src/components/bi/ClientOverview360.tsx`, `src/components/bi/ClientSeasonalityHeatmap.tsx`, `src/components/bi/ClientVsIndustryComparison.tsx`, `src/components/bi/ConfirmQuoteSuggestionsModal.tsx`, `src/components/bi/EmpiricalRecommendations.tsx`, `src/components/bi/EnrichedOrdersTimeline.tsx`, `src/components/bi/IndustryTrendingProducts.tsx`, `src/components/cart/cart-utils/CartDialogs.tsx`, `src/components/catalog/BulkVariantWizard.tsx`, `src/components/catalog/CatalogHeader.tsx`, `src/components/catalog/CatalogToolbar.tsx`, `src/components/categories/CategorySidebarPanel.tsx`, `src/components/clients/ClientCard.tsx`, `src/components/collections/AddToCollectionModal.tsx`, `src/components/collections/CollectionFormDialog.tsx`, `src/components/collections/CollectionsTrashView.tsx`, `src/components/collections/ExternalCollectionCard.tsx`, `src/components/command/CommandActionGroup.tsx`, `src/components/compare/AIComparisonAdvisor.tsx`, `src/components/compare/CompareTableView.tsx`, `src/components/compare/ComparisonMobileView.tsx`, `src/components/compare/ComparisonPresentationLauncher.tsx`, `src/components/compare/HistoricalPriceOverlay.tsx`, `src/components/compare/OtherSuppliersRow.tsx`, `src/components/compare/StockRiskBadge.tsx`, `src/components/compare/SupplierComparisonModal.tsx`, `src/components/dashboard/MyClientsWidget.tsx`, `src/components/dashboard/MyDiscountRequestsWidget.tsx`, `src/components/dashboard/MyPendingOrdersWidget.tsx`, `src/components/dashboard/MyRecentQuotesWidget.tsx`, `src/components/dashboard/QuickActionsPanel.tsx`, `src/components/dashboard/RecentKitsWidget.tsx`, `src/components/dashboard/SmartAlertsWidget.tsx`, `src/components/dashboard/UpcomingDatesWidget.tsx`, `src/components/debug/APIInspector.tsx`, `src/components/dev/DiagnosticOverlay.tsx`, `src/components/expert/FlowFilterPrimitives.tsx`, `src/components/expert/chat/ChatHeader.tsx`, `src/components/favorites/FavoriteListsSidebar.tsx`, `src/components/favorites/FavoritesTrashView.tsx`, `src/components/favorites/FavoritesViewHeader.tsx`, `src/components/filters/ColorGroupFilter.tsx`, `src/components/filters/InlineColorGroupFilter.tsx`, `src/components/filters/PresetsBar.tsx`, `src/components/filters/StickyFilterBar.tsx`, `src/components/filters/filter-panel/sections/MaterialsFilter.tsx`, `src/components/intelligence/CategoryRanking.tsx`, `src/components/intelligence/IntelligenceFilterBar.tsx`, `src/components/intelligence/IntelligenceKPICards.tsx`, `src/components/intelligence/MarketIntelligenceChart.tsx`, `src/components/intelligence/MarketIntelligenceInsightsCard.tsx`, `src/components/intelligence/OpportunitiesCard.tsx`, `src/components/intelligence/RankingResultRow.tsx`, `src/components/intelligence/SupplierSales.tsx`, `src/components/intelligence/TopProductFamiliesCard.tsx`, `src/components/intelligence/TrendsForecastChart.tsx`, `src/components/inventory/FutureStockDialog.tsx`, `src/components/inventory/StockAlertsIndicator.tsx`, `src/components/inventory/StockFilterToolbar.tsx`, `src/components/inventory/SupplierRiskPanel.tsx`, `src/components/inventory/risk/ProductRiskDetail.tsx`, `src/components/inventory/risk/RiskTooltip.tsx`, `src/components/kit-builder/DiscontinuedItemsAlert.tsx`, `src/components/kit-builder/FreightEstimator.tsx`, `src/components/kit-builder/IdentitySuggestionButton.tsx`, `src/components/kit-builder/KitAIPromptDialog.tsx`, `src/components/kit-builder/KitBuilderHeader.tsx`, `src/components/kit-builder/KitCollaborationPanel.tsx`, `src/components/kit-builder/KitComparisonDialog.tsx`, `src/components/kit-builder/KitHealthCard.tsx`, `src/components/kit-builder/KitHeroPricingCard.tsx`, `src/components/kit-builder/KitIsometricPreview.tsx`, `src/components/kit-builder/KitMobileSummaryBar.tsx`, `src/components/kit-builder/KitPersonalizationPreview.tsx`, `src/components/kit-builder/KitPresentablePreview.tsx`, `src/components/kit-builder/KitShareLinkDialog.tsx`, `src/components/kit-builder/KitSmartSuggestions.tsx`, `src/components/kit-builder/KitTemplates.tsx`, `src/components/kit-builder/KitVisualPreview.tsx`, `src/components/kit-builder/PersonalizationConfig.tsx`, `src/components/kit-builder/SimilarKitsWidget.tsx`, `src/components/kit-builder/VariantSelector.tsx`, `src/components/kit-builder/kit-summary/KitCompositionCard.tsx`, `src/components/kit-library/KitCard.tsx`, `src/components/kit-library/KitTemplatePreviewDialog.tsx`, `src/components/layout/Header.tsx`, `src/components/magic-up/AdImageResult.tsx`, `src/components/magic-up/MagicUpBatchGenerationPanel.tsx`, `src/components/magic-up/MagicUpBrandKitPanel.tsx`, `src/components/magic-up/MagicUpCampaignPanel.tsx`, `src/components/magic-up/MagicUpCreativeControls.tsx`, `src/components/magic-up/MagicUpFeedbackPanel.tsx`, `src/components/magic-up/MagicUpLogoLibrary.tsx`, `src/components/magic-up/MagicUpRefinementActions.tsx`, `src/components/magic-up/MagicUpVariationComparator.tsx`, `src/components/magic-up/PromptBank.tsx`, `src/components/magic-up/PromptCustomizationPanel.tsx`, `src/components/magic-up/PromptGenerator.tsx`, `src/components/mockup/LogoColorAnalyzer.tsx`, `src/components/mockup/MockupBeforeAfter.tsx`, `src/components/mockup/MockupCompareDialog.tsx`, `src/components/mockup/MockupHistoryPanel.tsx`, `src/components/mockup/MockupLightbox.tsx`, `src/components/mockup/MockupProductSelector.tsx`, `src/components/mockup/ProductSearchCombobox.tsx`, `src/components/mockup/TechniqueColorConfigDialog.tsx`, `src/components/mockup/TechniqueTooltip.tsx`, `src/components/mockup/TemplateSelector.tsx`, `src/components/mockup/logo-editor/LogoPreviewCanvas.tsx`, `src/components/mockup/logo-editor/LogoSizeControls.tsx`, `src/components/notifications/NotificationDrawer.tsx`, `src/components/novelties/ExpiringNoveltiesWidget.tsx`, `src/components/novelties/NoveltyCards.tsx`, `src/components/novelties/NoveltyProductGrid.tsx`, `src/components/orders/ConsolidationHistoryColumn.tsx`, `src/components/orders/OrderAuditTimeline.tsx`, `src/components/orders/OrderCard.tsx`, `src/components/orders/OrderComments.tsx`, `src/components/orders/OrderInvoicesManager.tsx`, `src/components/orders/PilotApprovalPanel.tsx`, `src/components/personalization/TechniqueSelector.tsx`, `src/components/pricing/simulator/upsell/UpsellPlusPlus.tsx`, `src/components/products/EnhancedProductCard.tsx`, `src/components/products/FutureStockModal.tsx`, `src/components/products/GenderBadge.tsx`, `src/components/products/ProductCardImage.tsx`, `src/components/products/ProductListItem.tsx`, `src/components/products/ProductTableView.tsx`, `src/components/products/ProductVariations.tsx`, `src/components/products/RecentlyViewedPopover.tsx`, `src/components/products/SalesHistoryChart.tsx`, `src/components/products/SimilarProducts.tsx`, `src/components/products/StatsPopover.tsx`, `src/components/products/StockHistoryChart.tsx`, `src/components/products/SupplierComparisonCards.tsx`, `src/components/products/VariantGridMatrix.tsx`, `src/components/products/customization/TechniqueCard.tsx`, `src/components/products/customization/VariationSelector.tsx`, `src/components/products/kit-composition/KitComponentCard.tsx`, `src/components/quote/NegotiationMarkupCard.tsx`, `src/components/quotes/DraggableQuoteItems.tsx`, `src/components/quotes/QuoteAccessLogCard.tsx`, `src/components/quotes/QuoteAutoSave.tsx`, `src/components/quotes/QuoteBuilderSummaryColumn.tsx`, `src/components/quotes/QuoteCard.tsx`, `src/components/quotes/QuoteConsolidationPanel.tsx`, `src/components/quotes/QuoteHistoryPanel.tsx`, `src/components/quotes/QuoteKanbanBoard.tsx`, `src/components/quotes/QuoteListCellRenderer.tsx`, `src/components/quotes/QuoteOrderBadge.tsx`, `src/components/quotes/QuoteRowQuickActions.tsx`, `src/components/quotes/QuoteSummary.tsx`, `src/components/quotes/QuoteTemplateSelector.tsx`, `src/components/quotes/QuoteTemplatesList.tsx`, `src/components/quotes/QuoteVersionCompare.tsx`, `src/components/quotes/QuoteVersionHistory.tsx`, `src/components/quotes/SalesCoachCard.tsx`, `src/components/quotes/TagManager.tsx`, `src/components/replenishments/RecentReplenishmentsWidget.tsx`, `src/components/replenishments/ReplenishmentToolbar.tsx`, `src/components/reports/ScheduledReportsManager.tsx`, `src/components/search/GlobalSearch.tsx`, `src/components/search/GlobalSearchHelpers.tsx`, `src/components/search/GlobalSearchIdleState.tsx`, `src/components/search/GlobalSearchPaletteView.tsx`, `src/components/search/SearchResultGroups.tsx`, `src/components/search/SmartSuggestions.tsx`, `src/components/search/VisualSearchResultsDialog.tsx`, `src/components/settings/NotificationPreferences.tsx`, `src/components/sicoob/orders/LogisticsCommandCenter.tsx`, `src/components/sicoob/orders/OrderBudgetIntelligence.tsx`, `src/components/sicoob/orders/OrderCommentsTab.tsx`, `src/components/sicoob/orders/SLABadge.tsx`, `src/components/simulator/StockAlert.tsx`, `src/components/simulator/wizard/ConfirmedSummary.tsx`, `src/components/simulator/wizard/MobilePersonalizationSummary.tsx`, `src/components/simulator/wizard/PersonalizationSummary.tsx`, `src/components/simulator/wizard/PersonalizationTabs.tsx`, `src/components/simulator/wizard/ProductColorGrid.tsx`, `src/components/simulator/wizard/QuantityRangeComparison.tsx`, `src/components/simulator/wizard/StepLocation.tsx`, `src/components/simulator/wizard/StepProduct.tsx`, `src/components/workflows/WorkflowStepCard.tsx`, `src/pages/ComparePage.tsx`, `src/pages/FavoritesPage.tsx`, `src/pages/FiltersPage.tsx`, `src/pages/GestorApprovalsPage.tsx`, `src/pages/MockupGenerator.tsx`, `src/pages/ProductMatchPage.tsx`, `src/pages/QuoteViewPage.tsx`, `src/pages/QuotesKanbanPage.tsx`, `src/pages/SimuladorWizard.tsx`, `src/pages/admin/AdminRbacRoutesPage.tsx`, `src/pages/admin/AdminSingularesPage.tsx`, `src/pages/admin/AdminTelemetriaPage.tsx`, `src/pages/admin/AdminVerbasPage.tsx`, `src/pages/admin/AuditEvidenceDashboard.tsx`, `src/pages/admin/ColorDocumentationPage.tsx`, `src/pages/admin/DevChallengeExamplesPage.tsx`, `src/pages/admin/KitTemplatesAdminPage.tsx`, `src/pages/admin/KitTemplatesMetricsPage.tsx`, `src/pages/admin/OwnershipAuditAdminPage.tsx`, `src/pages/admin/RlsDenialsAdminPage.tsx`, `src/pages/admin/SellerDiscountLimitsAdminPage.tsx`, `src/pages/admin/ai-usage/AiTables.tsx`, `src/pages/magic-up/MagicUpConfigPanel.tsx`, `src/pages/product-detail/ProductDetailHeroSections.tsx`, `src/pages/product-match/MatchCards.tsx`, `src/pages/seller-carts/CartSidebar.tsx`, `src/pages/sicoob/orders/OrderDetailPage.tsx`, `src/pages/sicoob/orders/OrdersKanbanPage.tsx`, `src/pages/sicoob/orders/OrdersPage.tsx`, `src/pages/trends/TrendsCharts.tsx`, `src/components/magic-up/MagicUpBrandSafetyChecklist.tsx`, `tests/components/__snapshots__/magic-up-onda5.test.tsx.snap`
* Aceite: `rg --no-ignore -oU '<Badge\b(?:=>|[^>])*?\btext-\[(8|9|10|11)px\]' src -g '*.tsx' -g '!**/*.test.tsx' -g '!**/__tests__/**' | rg -c '<Badge'` → não imprime nada, ou seja, zero (hoje 596); e `npx vitest run tests/components/magic-up-onda5.test.tsx` passa
* Impacto: A · Esforço: G · Risco: M
* Depende de: —
* Status: [ ]

### E087 — Adotar um único StatusBadge para situação

* Onda: 4 Componentes base
* Tipo: Padronização
* Problema: Cada módulo criou a própria etiqueta de situação, com cores diferentes para o mesmo "Aprovado", e o componente pronto não é usado por ninguém.
* Usuário percebe: A mesma situação tem a mesma cor em todo o portal: verde é aprovado, vermelho é recusado, amarelo é pendente.
* Evidência: `src/components/ui/StatusBadge.tsx:111` · `src/pages/quotes/QuoteApprovalHistoryPage.tsx:20` · `src/components/quotes/QuoteApprovalLinkCard.tsx:30` · `src/pages/admin/AdminTestSuitesPage.tsx:38` · `src/components/admin/telemetry/ServiceLevelsCard.tsx:15` · `src/components/security/GeoBlockingManager.tsx:68` (23 etiquetas de situação locais em 23 arquivos, 10 delas com o nome StatusBadge; o componente de ui tem 0 importadores.) — NÃO VERIFICADO VISUALMENTE
* Mudança: ui/StatusBadge passa a receber { tone: "neutral"|"info"|"success"|"warning"|"danger", label, icon?, className? } e desenha sobre Badge variant="outline" size="sm": neutral `bg-muted text-muted-foreground border-border`; info `bg-info/10 text-foreground border-info/30`; success `bg-success/10 text-success border-success/20`; warning `bg-warning/10 text-warning border-warning/20`; danger `bg-destructive/10 text-destructive border-destructive/20`. Apagar os tamanhos próprios, o animate-pulse e mapToStatus (e sua exportação em ui/index.ts). Cada um dos 23 locais vira um mapa situação→{tone,label,icon} que chama o StatusBadge importado de "@/components/ui/StatusBadge"; as 10 funções chamadas StatusBadge ganham o nome do domínio (ex.: SloStatusBadge). Exportar o tipo StatusTone, que a E088 usa. Apagar o import de Badge nos arquivos em que ele ficar sem uso. Aprovado, entregue, ativo = success; recusado, cancelado, erro = danger; pendente, aguardando = warning; enviado, em andamento = info; rascunho, inativo = neutral. Os nomes exibidos não mudam aqui (os do orçamento são de E122).
* Arquivos: `src/components/ui/StatusBadge.tsx`, `src/components/ui/index.ts`, `src/pages/quotes/QuoteApprovalHistoryPage.tsx`, `src/pages/admin/AdminCampanhasPage.tsx`, `src/pages/SystemStatusPage.tsx`, `src/pages/admin/AdminTestSuitesPage.tsx`, `src/pages/admin/sicoob/tabs/ApprovalPolicyTab.tsx`, `src/components/security/GeoBlockingManager.tsx`, `src/components/security/IPRestrictionManager.tsx`, `src/components/quotes/QuoteItemArtVersionsPanel.tsx`, `src/components/inventory/StockUI.tsx`, `src/components/admin/security/keys/audit/McpAuditRow.tsx`, `src/components/sicoob/SicoobStatusBadge.tsx`, `src/components/sicoob/orders/OrderPilotApprovalsTab.tsx`, `src/components/sicoob/orders/OrderStatusBadge.tsx`, `src/components/admin/PasswordResetApproval.tsx`, `src/components/quotes/QuoteApprovalLinkCard.tsx`, `src/components/admin/telemetry/ServiceLevelsCard.tsx`, `src/components/admin/connections/ConnectionStatusBadge.tsx`, `src/components/admin/connections/TestAllConnectionsButton.tsx`, `src/components/admin/connections/GitHubConfigDriftPanel.tsx`, `src/components/admin/telemetry/SecurityLevelsCard.tsx`, `src/components/admin/telemetry/AppHealthDashboard.tsx`, `src/components/admin/telemetry/OptimizationQueuePanel.tsx`, `src/components/admin/connections/IntegrationsHealthCard.tsx`
* Aceite: `rg --no-ignore -l 'components/ui/StatusBadge' src -g '*.tsx' | wc -l` → 23 (hoje 0); e `rg --no-ignore -n 'function StatusBadge' src -g '*.tsx' | rg -v 'components/ui/StatusBadge' | wc -l` → 0 (hoje 10)
* Impacto: M · Esforço: G · Risco: M
* Depende de: E068, E069, E070, E086
* Status: [ ]

### E088 — Ter uma só tabela de cores para a situação do pedido

* Onda: 4 Componentes base
* Tipo: Correção
* Problema: O cartão da lista e o cabeçalho do detalhe pintam a mesma situação do pedido com cores diferentes, quatro situações ficam sem cor no cartão e as cores são fixas, sem ajuste para o tema escuro.
* Usuário percebe: O pedido tem a mesma cor de situação na lista e no detalhe, inclusive no tema escuro, e nenhuma etapa fica sem cor.
* Evidência: `src/components/orders/OrderCard.tsx:17` · `src/constants/orders.ts:34` · `src/components/orders/OrderCard.tsx:16` · `src/constants/orders.ts:32` · `src/components/orders/detail/OrderDetailHeader.tsx:8` · `src/lib/order-status-config.ts:47` · `src/components/orders/OrderSellerActions.tsx:18` · `src/components/orders/OrderComments.tsx:51` (3 tabelas de cor para as mesmas 10 situações: OrderCard (6 situações), constants/orders (10) e lib/order-status-config (10, sem uso). Sem cor no cartão: enviado_vendedor, em_separacao, em_transporte, entregue. Além disso, 24 linhas com cor de paleta crua na pasta de pedidos e em constants/orders.ts.) — NÃO VERIFICADO VISUALMENTE
* Mudança: constants/orders.ts: ORDER_STATUS_COLORS → `ORDER_STATUS_TONE: Record<OrderStatus, StatusTone>` (rascunho neutral; enviado_gestor warning; enviado_vendedor, em_producao, em_separacao e em_transporte info; aprovado_gestor, entregue e concluido success; cancelado danger). OrderCard e OrderDetailHeader usam `<StatusBadge tone={ORDER_STATUS_TONE[s]} label={ORDER_STATUS_LABELS[s]} />`, importando o tom de "@/constants/orders"; no OrderCard, passar className="whitespace-nowrap", que a E038 pôs na etiqueta. Apagar statusColors e src/lib/order-status-config.ts (e sua linha em src/lib/index.ts). Na mesma pasta: faixa lateral do OrderCard bg-emerald-500 → bg-success; OrderSellerActions verde → `border-success/30 text-success hover:bg-success/10` e `bg-success text-success-foreground hover:bg-success/90`; BatchExportDialog amarelo/azul/verde → text-warning, text-info, text-success; OrderStatsBar azul → `bg-info/10 text-foreground`, cinza → `bg-muted text-muted-foreground`, âmbar → `bg-warning/10 text-warning`, esmeralda → `bg-success/10 text-success`; OrderComments âmbar → `bg-warning/10 border-warning/20` e etiqueta INTERNO `bg-warning/10 text-warning border-warning/20`, caixa de seleção border-gray-300 → border-input; OrderLogisticsTracking text-green-600 → text-success. FULFILLMENT_COLORS já usa cores do tema e fica.
* Arquivos: `src/constants/orders.ts`, `src/components/orders/OrderCard.tsx`, `src/components/orders/detail/OrderDetailHeader.tsx`, `src/lib/order-status-config.ts`, `src/lib/index.ts`, `src/components/orders/OrderSellerActions.tsx`, `src/components/orders/BatchExportDialog.tsx`, `src/components/orders/OrderStatsBar.tsx`, `src/components/orders/OrderComments.tsx`, `src/components/orders/OrderLogisticsTracking.tsx`
* Aceite: `rg -n 'ORDER_STATUS_COLORS|const statusColors' src -g '*.ts' -g '*.tsx' | wc -l` → 0 (hoje 4); e `rg -n -P '(bg|text|border|ring)-(slate|gray|amber|yellow|green|emerald|blue|indigo|purple)-[0-9]{2,3}' src/components/orders src/constants/orders.ts | wc -l` → 0 (hoje 24)
* Impacto: M · Esforço: M · Risco: B
* Depende de: E038, E087
* Status: [ ]

### E089 — Impedir que janelas altas saiam da tela

* Onda: 4 Componentes base
* Tipo: Correção
* Problema: A janela padrão não tem altura máxima nem rolagem: com conteúdo longo, o topo e o botão Salvar ficam fora da tela, e no celular ela encosta nas bordas com cantos retos.
* Usuário percebe: Em qualquer janela a pessoa alcança o começo do formulário e o botão Salvar rolando, no notebook e no celular, com uma margem em volta.
* Evidência: `src/components/ui/dialog.tsx:70` · `src/components/ui/dialog.tsx:76` · `src/components/ui/alert-dialog.tsx:37` · `src/components/kit-builder/KitComparisonDialog.tsx:67` (184 DialogContent em 156 arquivos: 135 sem altura máxima e 128 sem altura máxima nem rolagem; quem define usa 8 valores (85vh 21, 90vh 14, 95vh 5, 80vh 3 e outros). 40 AlertDialogContent em 37 arquivos, todos sem altura máxima.) — NÃO VERIFICADO VISUALMENTE
* Mudança: dialog.tsx e alert-dialog.tsx, conteúdo: `w-full` → `w-[calc(100%-2rem)]`, acrescentar `grid-cols-[minmax(0,1fr)] max-h-[85dvh] overflow-y-auto` e `sm:rounded-lg` → `rounded-lg`. O respiro p-6 não muda. Exceções: ExpertChatDialog, que ocupa a tela inteira no celular, recebe `w-full max-h-none`; ComparisonPresentationLauncher, com 95vh de altura, recebe `max-h-none`; em ProductQuickView sai `overflow-hidden`, que anularia a rolagem. Para não nascer rolagem horizontal a 375 px: em AdminCampanhasPage, o par Data Início/Data Fim passa de `grid-cols-2` para `grid-cols-1 sm:grid-cols-2`; em NotificationPreferences, a TabsList ganha `h-auto flex-wrap`. Nos 27 usos que só repetem max-h-[80/85/90/95vh], com ou sem overflow-y-auto, apagar essas classes. As demais janelas com corpo rolável próprio (overflow-hidden, flex-col) e as galerias de imagem ficam como estão.
* Arquivos: `src/components/ui/dialog.tsx`, `src/components/ui/alert-dialog.tsx`, `src/components/expert/ExpertChatDialog.tsx`, `src/components/admin/OwnershipRepairDialog.tsx`, `src/components/admin/RlsIntegrationTestsDialog.tsx`, `src/components/admin/cms/BlogPostFormDialog.tsx`, `src/components/admin/cms/CmsSectionFormDialog.tsx`, `src/components/admin/cms/PortfolioItemFormDialog.tsx`, `src/components/admin/connections/ErrorDetailsDialog.tsx`, `src/components/admin/connections/McpTab.tsx`, `src/components/admin/connections/NotificationWebhookLogsDialog.tsx`, `src/components/admin/connections/NotificationWebhooksPanel.tsx`, `src/components/admin/product-groups/GroupAccordionItem.tsx`, `src/components/admin/products/BulkImportDialog.tsx`, `src/components/admin/products/NewSupplierDialog.tsx`, `src/components/admin/security/keys/McpKeysList.tsx`, `src/components/admin/security/keys/RotateMcpKeyDialog.tsx`, `src/components/admin/security/keys/UpdateMcpKeyDialog.tsx`, `src/components/admin/suppliers-manager/SupplierFormDialog.tsx`, `src/components/admin/techniques-manager/TechniquePriceTiersDialog.tsx`, `src/components/cart/cart-utils/CartDialogs.tsx`, `src/components/compare/SupplierComparisonModal.tsx`, `src/components/kit-builder/KitComparisonDialog.tsx`, `src/components/products/PackagingModal.tsx`, `src/components/products/ProductQuickActions.tsx`, `src/components/products/share/ShareAllColorsDialog.tsx`, `src/components/quotes/QuoteAIRecommendationsDialog.tsx`, `src/components/quotes/QuoteVersionCompare.tsx`, `src/pages/NotificationsPage.tsx`, `src/pages/sicoob/admin/CampaignsPage.tsx`, `src/components/compare/ComparisonPresentationLauncher.tsx`, `src/components/products/ProductQuickView.tsx`, `src/components/settings/NotificationPreferences.tsx`, `src/pages/admin/AdminCampanhasPage.tsx`
* Aceite: `rg -o 'max-h-\[85dvh\]' src/components/ui/dialog.tsx src/components/ui/alert-dialog.tsx | wc -l` → 2 (hoje 0); `rg --no-ignore -n 'DialogContent className="[^"]*max-h-\[(80|85|90|95)vh\][^"]*"' src -g '*.tsx' | rg -v 'overflow-hidden|flex-col|p-0' | wc -l` → 0 (hoje 27); e, a 375×667, nenhuma janela com topo menor que 0, base maior que 667 ou rolagem horizontal (conferir em admin/singulares, admin/campanhas e notificacoes; hoje a de admin/singulares vai de -48 a 715)
* Impacto: A · Esforço: M · Risco: M
* Depende de: —
* Status: [ ]

### E090 — Usar um só sistema de aviso na tela (sonner)

* Onda: 4 Componentes base
* Tipo: Padronização
* Problema: Dois sistemas de aviso estão montados ao mesmo tempo, e o antigo mostra só um aviso por vez e, no celular, aparece no topo, longe do outro.
* Usuário percebe: Os avisos de sucesso e de erro aparecem sempre no mesmo lugar e com o mesmo visual, e um aviso novo não apaga o anterior.
* Evidência: `src/App.tsx:87` · `src/App.tsx:88` · `src/AuthEntry.tsx:49` · `src/hooks/use-toast.ts:5` · `src/components/ui/toast.tsx:17` · `src/components/layout/Header.tsx:27` · `src/components/ui/index.ts:46` (39 arquivos de tela e de hook ainda usam o antigo, mais ui/toaster.tsx (40 no comando); 367 já usam o sonner. 5 testes simulam o antigo. FilterPanelHeader usa um terceiro sistema (react-hot-toast) que não está montado em lugar nenhum: seus avisos nunca aparecem.) — NÃO VERIFICADO VISUALMENTE
* Mudança: Nos 39: `toast({ title, description, variant: "destructive" })` → `toast.error(title, { description })`; sem variant → `toast.success(title, { description })`. Exceções com toast.info: StockDashboard "Atualizando estoque…", usePhotoDownload "Preparando fotos" e Header "Até logo!". Em PushNotificationSettings e nos avisos com título condicional, a condição escolhe entre success e error. Em Auth.tsx manter duration: 10000 no erro que já o usa. Tirar os emojis dos 2 títulos de StockDashboard. Depois apagar `<Toaster />` e seu import de App.tsx e AuthEntry.tsx (o `<Sonner />` já está nos dois), ui/toast.tsx e sua linha em ui/index.ts, ui/toaster.tsx e hooks/use-toast.ts. Em AuthEntry.tsx, DeferredNotifications passa a montar também no primeiro pointerdown ou keydown (addEventListener em globalThis com { once: true }, removidos no cleanup), além dos 3 s atuais, para o erro de um login rápido não se perder. Em FilterPanelHeader.tsx, trocar o import de "react-hot-toast" por `import { toast } from "sonner"`; a dependência fica no package.json. Atualizar os 5 testes para simular "sonner", com o título como primeiro argumento.
* Arquivos: `src/App.tsx`, `src/AuthEntry.tsx`, `src/hooks/use-toast.ts`, `src/components/ui/toast.tsx`, `src/components/ui/index.ts`, `src/components/admin/connections/PerformanceReportPanel.tsx`, `src/components/admin/security/ActiveIpsList.tsx`, `src/components/admin/security/BlockIpButton.tsx`, `src/components/admin/security/DatabaseIntegrityCard.tsx`, `src/components/admin/security/ForceGlobalLogoutDialog.tsx`, `src/components/admin/security/HardeningHealthCard.tsx`, `src/components/admin/security/SuspiciousTokensPanel.tsx`, `src/components/admin/users/SicoobHierarchyTab.tsx`, `src/components/auth/ForgotPasswordForm.tsx`, `src/components/auth/KnownDevicesManager.tsx`, `src/components/intelligence/MarketIntelligenceInsightsCard.tsx`, `src/components/intelligence/SavedViewsManager.tsx`, `src/components/intelligence/TrendsInsightsCard.tsx`, `src/components/inventory/StockDashboard.tsx`, `src/components/layout/Header.tsx`, `src/components/navigation/OrganizationSwitcher.tsx`, `src/components/products/ShareActions.tsx`, `src/components/products/share/ShareAllColorsDialog.tsx`, `src/components/products/share/SharePreviewDialog.tsx`, `src/components/products/share/usePhotoDownload.ts`, `src/components/search/VisualSearchButton.tsx`, `src/components/security/GeoBlockingManager.tsx`, `src/components/security/IPRestrictionManager.tsx`, `src/components/security/PushNotificationSettings.tsx`, `src/components/sicoob/orders/LogisticsCommandCenter.tsx`, `src/components/ui/toaster.tsx`, `src/hooks/useCatalogState.ts`, `src/hooks/usePasswordResetRequests.ts`, `src/hooks/useWebAuthn.ts`, `src/pages/Auth.tsx`, `src/pages/CommercialIntelligencePage.tsx`, `src/pages/PermissionsPage.tsx`, `src/pages/ProductDetail.tsx`, `src/pages/RateLimitDashboardPage.tsx`, `src/pages/ResetPassword.tsx`, `src/pages/RolePermissionsPage.tsx`, `src/pages/TrendsPage.tsx`, `src/pages/admin/AdminSegurancaAcessoPage.tsx`, `src/pages/product-detail/ProductDetailHeroSections.tsx`, `src/pages/sicoob/GestorMetasPage.tsx`, `tests/hooks/useWebAuthn.test.tsx`, `tests/pages/ProductDetail.intelligence-errors.test.tsx`, `tests/components/pages/Auth.test.tsx`, `tests/components/product-price-card-trust.test.tsx`, `tests/components/admin/security/ForceGlobalLogoutDialog.test.tsx`, `src/components/filters/filter-panel/FilterPanelHeader.tsx`
* Aceite: `rg --no-ignore -l 'use-toast' src tests -g '*.ts' -g '*.tsx' | wc -l` → 0 (hoje 45); `rg -l 'react-hot-toast' src | wc -l` → 0 (hoje 1); em /login, entrar com senha errada menos de 1 s depois de a tela abrir mostra "Erro ao entrar"; e os 5 testes alterados passam no vitest
* Impacto: M · Esforço: M · Risco: M
* Depende de: —
* Status: [ ]

### E091 — Deixar um só botão Voltar da estrutura no celular

* Onda: 4 Componentes base
* Tipo: Correção
* Problema: No celular aparecem quatro botões Voltar da estrutura ao mesmo tempo (topo, dois na barra de caminho e um flutuante), e o flutuante ainda cobre conteúdo.
* Usuário percebe: No celular há um botão Voltar claro no topo, e o conteúdo deixa de ficar coberto pelo botão flutuante.
* Evidência: `src/components/layout/MainLayout.tsx:268` · `src/components/layout/MainLayout.tsx:271` · `src/components/layout/MainLayout.tsx:323` · `src/components/layout/Header.tsx:100` · `src/components/common/FloatingBackButton.tsx:35` · `src/components/common/PersistentBreadcrumbs.tsx:130` (Remedido a 375 px em 6 telas: 4 botões Voltar da estrutura em todas (44×44 no topo, dois de 32×36 na barra e um flutuante de 66×48), mais o da própria página em orcamentos_id, orcamentos_novo e produto_id.)
* Mudança: Manter só o do Header (já visível abaixo de lg). Em MainLayout apagar o `<BackButton … sm:hidden>` da barra e o `<FloatingBackButton />`, com os dois imports. Em PersistentBreadcrumbs, a caixa do botão `flex-shrink-0 border-r …` → `hidden lg:block flex-shrink-0 border-r …`. Apagar FloatingBackButton.tsx. No teste tests/layout/overlay-ambiente.test.ts, a verificação passa a exigir só `<GlobalMotionOverlay />`. A seta que algumas páginas têm no próprio título sai em E140.
* Arquivos: `src/components/layout/MainLayout.tsx`, `src/components/common/PersistentBreadcrumbs.tsx`, `src/components/common/FloatingBackButton.tsx`, `tests/layout/overlay-ambiente.test.ts`
* Aceite: `rg -c 'BackButton' src/components/layout/MainLayout.tsx` → 1 (hoje 5; sobra a linha de showBackButton); e, a 375 px, 1 botão Voltar visível em pedidos e em estoque (hoje 4)
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E092 — Tirar a transparência do texto secundário

* Onda: 4 Componentes base
* Tipo: Correção
* Problema: O texto secundário já é o tom mais claro permitido e, com transparência de 20% a 90% por cima, contadores, dicas e datas ficam abaixo do contraste mínimo.
* Usuário percebe: Contadores, dicas, datas e observações passam a ser lidos sem esforço, nos temas claro e escuro.
* Evidência: `src/components/layout/sidebar/SidebarNavGroup.tsx:113` · `src/components/common/PersistentBreadcrumbs.tsx:145` (249 linhas em 138 arquivos (/50 58, /70 52, /40 47, /30 42, /60 37, /80 12 e outros). Contraste medido no tema claro: /50 1,89:1, /70 2,56:1, /80 2,99:1.) — NÃO VERIFICADO VISUALMENTE
* Mudança: text-muted-foreground/\<n> → text-muted-foreground em todos os casos, inclusive com os prefixos placeholder:, hover: e group-hover:. A única exceção é o /0, usado para esconder até o hover.
* Arquivos: `src/components/access/DevAccessDeniedPage.tsx`, `src/components/admin/DiscountManagementPanel.tsx`, `src/components/admin/ProductsManager.tsx`, `src/components/admin/connections/ConnectionTestHistoryPanel.tsx`, `src/components/admin/connections/ConnectionsIncidentStrip.tsx`, `src/components/admin/connections/CredentialsSourceFilter.tsx`, `src/components/admin/connections/CredentialsSourceIndicator.tsx`, `src/components/admin/connections/SecretImpactTooltip.tsx`, `src/components/admin/connections/SecretsManagerHealthPanel.tsx`, `src/components/admin/connections/SeverityFilterControl.tsx`, `src/components/admin/connections/TestAllConnectionsButton.tsx`, `src/components/admin/connections/ZoneQuickNav.tsx`, `src/components/admin/products/CategoryCascadeSelector.tsx`, `src/components/admin/products/CategorySelect.tsx`, `src/components/admin/products/MaterialGroupTree.tsx`, `src/components/admin/products/ProductFormFullscreen.tsx`, `src/components/admin/products/ProductFormHelpers.tsx`, `src/components/admin/products/ProductFormStepContent.tsx`, `src/components/admin/products/ProductMaterialsSection.tsx`, `src/components/admin/products/ProductPreviewPanel.tsx`, `src/components/admin/products/ProductRamosSection.tsx`, `src/components/admin/products/ProductTagsSection.tsx`, `src/components/admin/products/ProductVariationAxesConfig.tsx`, `src/components/admin/products/SupplierFiscalInfo.tsx`, `src/components/admin/products/image-gallery/ImageFilterBar.tsx`, `src/components/admin/products/image-gallery/ImageGrid.tsx`, `src/components/admin/products/image-gallery/ImageStatsBar.tsx`, `src/components/admin/products/image-gallery/ImageUploadArea.tsx`, `src/components/admin/products/sections/ProductClassificationSection.tsx`, `src/components/admin/products/sections/ProductDimensionsSection.tsx`, `src/components/admin/products/sections/ProductFlagsSection.tsx`, `src/components/admin/products/sections/ProductPackagingSection.tsx`, `src/components/admin/products/sections/engraving/EngravingAreaCard.tsx`, `src/components/admin/products/video-gallery/VideoGrid.tsx`, `src/components/admin/products/video-gallery/VideoUploadArea.tsx`, `src/components/admin/security/keys/audit/FullScopeGrantsPanel.tsx`, `src/components/admin/security/keys/audit/McpAuditRow.tsx`, `src/components/admin/users/AccessManagement.tsx`, `src/components/admin/users/UserTable.tsx`, `src/components/ai/AIChat.tsx`, `src/components/cart/CartCompanyPickerDialog.tsx`, `src/components/cart/CartHeaderButton.tsx`, `src/components/cart/CartUtilComponents.tsx`, `src/components/cart/SortableCartItem.tsx`, `src/components/catalog/BulkAddToCartModal.tsx`, `src/components/collections/CollectionGridCard.tsx`, `src/components/collections/CollectionListItem.tsx`, `src/components/collections/CollectionTableView.tsx`, `src/components/collections/ExternalCollectionTableView.tsx`, `src/components/common/PersistentBreadcrumbs.tsx`, `src/components/common/SocialProof.tsx`, `src/components/errors/EnhancedErrorBoundary.tsx`, `src/components/expert/FlowFilterPanel.tsx`, `src/components/expert/FlowFilterPrimitives.tsx`, `src/components/expert/FlowFilterSections.tsx`, `src/components/expert/chat/ChatEmptyState.tsx`, `src/components/expert/chat/ChatHeader.tsx`, `src/components/expert/chat/ChatHistoryPanel.tsx`, `src/components/expert/chat/ChatInputBar.tsx`, `src/components/expert/chat/ChatMessageList.tsx`, `src/components/favorites/FavoriteListsSidebar.tsx`, `src/components/filters/filter-panel/FilterPanelHeader.tsx`, `src/components/filters/filter-panel/FilterSection.tsx`, `src/components/intelligence/ProductRankingSearch.tsx`, `src/components/intelligence/RankingResultRow.tsx`, `src/components/intelligence/SegmentAnalysis.tsx`, `src/components/inventory/StockAlertsIndicator.tsx`, `src/components/inventory/StockStatCard.tsx`, `src/components/inventory/SupplierRiskPanel.tsx`, `src/components/kit-builder/WizardSteps.tsx`, `src/components/layout/sidebar/SidebarNavGroup.tsx`, `src/components/mockup/MockupClientSelector.tsx`, `src/components/mockup/MockupHistoryPanel.tsx`, `src/components/notifications/SystemAlertsSection.tsx`, `src/components/novelties/ExpiringNoveltiesWidget.tsx`, `src/components/novelties/NoveltiesSection.tsx`, `src/components/novelties/NoveltyCards.tsx`, `src/components/novelties/NoveltyProductGrid.tsx`, `src/components/novelties/NoveltyStatsCards.tsx`, `src/components/orders/ConsolidationHistoryColumn.tsx`, `src/components/orders/OrderCard.tsx`, `src/components/orders/OrderLogisticsTracking.tsx`, `src/components/orders/OrderTemplatesSheet.tsx`, `src/components/orders/PilotApprovalPanel.tsx`, `src/components/pricing/simulator/EngravingList.tsx`, `src/components/products/FutureStockModal.tsx`, `src/components/products/KitComposition.tsx`, `src/components/products/PackagingModal.tsx`, `src/components/products/ProductDimensions.tsx`, `src/components/products/ProductListItem.tsx`, `src/components/products/ProductQuickActions.tsx`, `src/components/products/ProductSparkline.tsx`, `src/components/products/StatsPopover.tsx`, `src/components/products/VariantGridMatrix.tsx`, `src/components/products/inline-price/PriceTiersTable.tsx`, `src/components/products/inline-price/QuantityCalculator.tsx`, `src/components/products/kit-composition/KitComponentCard.tsx`, `src/components/quote/NegotiationMarkupCard.tsx`, `src/components/quotes/DraggableQuoteItems.tsx`, `src/components/quotes/QuoteAccessLogCard.tsx`, `src/components/quotes/QuoteClientInfo.tsx`, `src/components/quotes/QuoteListCellRenderer.tsx`, `src/components/quotes/QuoteProductCustomization.tsx`, `src/components/quotes/QuoteStatusTimeline.tsx`, `src/components/quotes/company-contact/CompanySearchDropdown.tsx`, `src/components/replenishments/RecentReplenishmentsWidget.tsx`, `src/components/replenishments/ReplenishmentCards.tsx`, `src/components/replenishments/ReplenishmentProductGrid.tsx`, `src/components/replenishments/ReplenishmentStatsCards.tsx`, `src/components/search/GlobalSearch.tsx`, `src/components/search/GlobalSearchPaletteView.tsx`, `src/components/search/SmartSearchInput.tsx`, `src/components/sicoob/HierarchyPath.tsx`, `src/components/sicoob/orders/OrderCommentsTab.tsx`, `src/components/sicoob/orders/OrderPaymentsTab.tsx`, `src/components/simulator/wizard/PersonalizationSummary.tsx`, `src/components/simulator/wizard/StepComparison.tsx`, `src/components/simulator/wizard/StepLocation.tsx`, `src/components/simulator/wizard/StepProduct.tsx`, `src/components/simulator/wizard/StepSpecs.tsx`, `src/components/simulator/wizard/WizardStepIndicator.tsx`, `src/components/ui/KpiCard.tsx`, `src/pages/AdvancedPriceSearchPage.tsx`, `src/pages/ClientsPage.tsx`, `src/pages/FiltersPage.tsx`, `src/pages/NotificationsPage.tsx`, `src/pages/OrderDetailPage.tsx`, `src/pages/ProductMatchPage.tsx`, `src/pages/PublicFavoriteListPage.tsx`, `src/pages/QuotesDashboardPage.tsx`, `src/pages/SellerCartsPage.tsx`, `src/pages/admin/AdminPromoverUsuarioPage.tsx`, `src/pages/admin/AdminRbacRoutesPage.tsx`, `src/pages/admin/RLSAuditPage.tsx`, `src/pages/advanced-price-search/ResultViews.tsx`, `src/pages/product-detail/ProductDetailHeroSections.tsx`, `src/pages/sicoob/orders/OrdersKanbanPage.tsx`
* Aceite: `rg --no-ignore -n -P -e "text-muted-foreground/[1-9]" src -g '*.tsx' -g '*.ts' | wc -l` → 0 (hoje 249)
* Impacto: M · Esforço: M · Risco: B
* Depende de: E008, E064
* Status: [ ]

### E093 — Usar um só botão de ação: trocar o verde-limão pelo padrão

* Onda: 4 Componentes base
* Tipo: Padronização
* Problema: Aprovar, criar e salvar das telas Sicoob usam fundo verde-limão com letra branca, quase ilegível, em vez do botão padrão turquesa.
* Usuário percebe: O botão principal tem a mesma cor em todas as telas e o texto dele é fácil de ler.
* Evidência: `src/pages/admin/AdminCentraisPage.tsx:131` · `src/pages/sicoob/GestorApprovalsPage.tsx:133` · `src/pages/sicoob/PAWalletPage.tsx:238` · `src/components/ui/EmptyState.tsx:198` · `src/pages/sicoob/orders/OrderDetailPage.tsx:52` · `src/lib/roles.ts:63` (46 linhas com fundo verde-limão sólido em 29 arquivos. Contraste medido: branco sobre #A2D45E = 1,73:1; botão padrão turquesa = 5,23:1.)
* Mudança: Botões: remover `bg-sicoob-green hover:bg-sicoob-green-dark` (ou `hover:bg-sicoob-green/90`) e `text-white`, ficando a variante default (no botão "Novo Pedido" de OrdersKanbanPage:407, apagar também variant="outline" e border-border/40); no botão flutuante de QuickAddToQuote:31, `hover:bg-brand hover:text-brand-foreground`. Seleção, filtro ativo e contador (SelectionCheckbox, FilterPanel, CatalogToolbar, seleção em OrdersPage:311, contador em OrdersKanbanPage:512 e hover em AIOrderPredictor:81) → `bg-brand text-brand-foreground border-brand`. Barras de progresso, pontos de estado e etapa concluída (AppHealthDashboard, WebVitalsPanel, SLABadge, OrderBudgetIntelligence, LogisticsCommandCenter, GestorDashboardPage, PADashboardPage:117, PAWalletPage:293) → `bg-success`, com `text-success-foreground` quando houver texto. Etiquetas de situação de AdminSingularesPage:178 e AdminPAsPage:161 → StatusBadge da E087: tone "success" quando ativo e "neutral" quando não, com os textos de hoje. Etiquetas de papel em src/lib/roles.ts → `bg-primary text-primary-foreground border-primary`.
* Arquivos: `src/components/admin/telemetry/AppHealthDashboard.tsx`, `src/components/admin/telemetry/WebVitalsPanel.tsx`, `src/components/catalog/CatalogToolbar.tsx`, `src/components/common/SelectionCheckbox.tsx`, `src/components/filters/FilterPanel.tsx`, `src/components/orders/PilotApprovalPanel.tsx`, `src/components/products/QuickAddToQuote.tsx`, `src/components/sicoob/LimitIncreaseApprovalsCard.tsx`, `src/components/sicoob/ManagerNotificationChannelsCard.tsx`, `src/components/sicoob/orders/AIOrderPredictor.tsx`, `src/components/sicoob/orders/LogisticsCommandCenter.tsx`, `src/components/sicoob/orders/OrderActionDialog.tsx`, `src/components/sicoob/orders/OrderBudgetIntelligence.tsx`, `src/components/sicoob/orders/OrderCommentsTab.tsx`, `src/components/sicoob/orders/OrderLogisticsTab.tsx`, `src/components/sicoob/orders/SLABadge.tsx`, `src/components/ui/EmptyState.tsx`, `src/lib/roles.ts`, `src/pages/admin/AdminCentraisPage.tsx`, `src/pages/admin/AdminPAsPage.tsx`, `src/pages/admin/AdminSingularesPage.tsx`, `src/pages/sicoob/GestorApprovalsPage.tsx`, `src/pages/sicoob/GestorDashboardPage.tsx`, `src/pages/sicoob/PADashboardPage.tsx`, `src/pages/sicoob/PAWalletPage.tsx`, `src/pages/sicoob/orders/OrderDetailPage.tsx`, `src/pages/sicoob/orders/OrdersKanbanPage.tsx`, `src/pages/sicoob/orders/OrdersPage.tsx`, `src/pages/sicoob/reports/SicoobReportsPage.tsx`
* Aceite: `rg --no-ignore -n -P -e "bg-sicoob-green(?![-\w/])" src -g '*.tsx' -g '*.ts' | wc -l` → 0 (hoje 46)
* Impacto: A · Esforço: M · Risco: B
* Depende de: E069, E087
* Status: [ ]

### E094 — Dar estado de envio ao Button com a prop loading e usá-la nos botões que já giram

* Onda: 4 Componentes base
* Tipo: Padronização
* Problema: O Button não tem estado de carregamento, então cada tela monta à mão o bloqueio do clique e o ícone girando.
* Usuário percebe: Ao clicar em Salvar ou Enviar, o botão mostra que está trabalhando e não aceita um segundo clique, do mesmo jeito em todas as telas.
* Evidência: `src/components/ui/button.tsx:41` · `src/components/ui/button.tsx:48` · `src/components/ui/index.ts:52` (181 botões com ícone girando montado à mão em 149 arquivos; 124 deles, em 104 arquivos, começam pelo mesmo trecho "enviando ? ícone girando : ícone". ui/LoadingButton.tsx existe e tem 0 usos.) — NÃO VERIFICADO VISUALMENTE
* Mudança: button.tsx: ButtonProps ganha loading?: boolean. Com loading e sem asChild: `<Loader2 data-spinner className="animate-spin" aria-hidden="true" />` antes dos filhos, `disabled={disabled || loading}`, `aria-busy={loading || undefined}` e a classe `[&>svg:not([data-spinner])]:hidden`, para o ícone próprio dar lugar ao giratório. Nos 124 botões: `{p ? <Loader2 … /> : <Icone … />}` → `loading={p}` no Button e só `<Icone … />` dentro (nada, quando o outro lado é null). Se p não for booleano, converter: em sicoob/orders/OrdersPage.tsx, `loading={isExporting !== null}`. Apagar o import de Loader2 onde ficar sem uso. Textos que mudam durante o envio e condições de disabled ficam. Apagar ui/LoadingButton.tsx e sua linha em ui/index.ts.
* Arquivos: `src/components/ui/button.tsx`, `src/components/ui/LoadingButton.tsx`, `src/components/ui/index.ts`, `src/components/access/DevAccessDeniedPage.tsx`, `src/components/admin/FreightTableEditor.tsx`, `src/components/admin/ImageUploadButton.tsx`, `src/components/admin/OwnershipRepairDialog.tsx`, `src/components/admin/RlsIntegrationTestsDialog.tsx`, `src/components/admin/access-security/CityWhitelistTab.tsx`, `src/components/admin/access-security/IpWhitelistTab.tsx`, `src/components/admin/categories/CategoriesManager.tsx`, `src/components/admin/common/ImportExportManager.tsx`, `src/components/admin/connections/AutoTestIntervalCard.tsx`, `src/components/admin/connections/BridgeProductsPreviewPanel.tsx`, `src/components/admin/connections/ConnectionsOverviewTable.tsx`, `src/components/admin/connections/CredentialsChangedBanner.tsx`, `src/components/admin/connections/FailedDeliveriesPanel.tsx`, `src/components/admin/connections/FailureWindowCard.tsx`, `src/components/admin/connections/GlobalRefreshFromDbButton.tsx`, `src/components/admin/connections/IntegrationsHealthCard.tsx`, `src/components/admin/connections/NotificationWebhooksPanel.tsx`, `src/components/admin/connections/PerformanceReportPanel.tsx`, `src/components/admin/connections/RefreshFromDbButton.tsx`, `src/components/admin/connections/SmokeTestChecklist.tsx`, `src/components/admin/connections/WebhookPlaygroundPanel.tsx`, `src/components/admin/mockup-prompts/PromptEditor.tsx`, `src/components/admin/personalization-manager/GroupInheritanceSection.tsx`, `src/components/admin/products/NewCategoryDialog.tsx`, `src/components/admin/products/ProductFormFullscreen.tsx`, `src/components/admin/products/ProductFormStepContent.tsx`, `src/components/admin/products/ProductVideoGallery.tsx`, `src/components/admin/products/SupplierFiscalInfo.tsx`, `src/components/admin/products/VariantForm.tsx`, `src/components/admin/products/kit-components/ComponentForm.tsx`, `src/components/admin/products/kit-components/ComponentMediaManager.tsx`, `src/components/admin/products/kit-components/PrintAreaForm.tsx`, `src/components/admin/products/new-supplier/tabs/BasicDataTab.tsx`, `src/components/admin/products/video-gallery/VideoGrid.tsx`, `src/components/admin/products/video-gallery/VideoUploadArea.tsx`, `src/components/admin/qa/AuthIntegrityCard.tsx`, `src/components/admin/security/ForceGlobalLogoutDialog.tsx`, `src/components/admin/security/RlsAuditPanel.tsx`, `src/components/admin/security/keys/diagnostics/FullOpDiagnosticsPanel.tsx`, `src/components/admin/security/role-migration/RoleMigrationPanel.tsx`, `src/components/admin/suppliers-manager/SupplierTable.tsx`, `src/components/admin/telemetry/OptimizationQueuePanel.tsx`, `src/components/admin/users/CreateUserDialog.tsx`, `src/components/admin/users/EditUserDialog.tsx`, `src/components/admin/users/UserTable.tsx`, `src/components/ai/AIChat.tsx`, `src/components/auth/StepUpAuthDialog.tsx`, `src/components/bi/ShareDossierButton.tsx`, `src/components/collections/ExportCollectionButton.tsx`, `src/components/collections/ShareCollectionDialog.tsx`, `src/components/compare/ExportComparisonButton.tsx`, `src/components/compare/ShareComparisonDialog.tsx`, `src/components/expert/chat/ChatInputBar.tsx`, `src/components/favorites/ExportFavoritesButton.tsx`, `src/components/kit-builder/IdentitySuggestionButton.tsx`, `src/components/kit-builder/KitAIPromptDialog.tsx`, `src/components/kit-builder/KitBuilderHeader.tsx`, `src/components/kit-builder/KitPresentablePreview.tsx`, `src/components/kit-builder/KitShareLinkDialog.tsx`, `src/components/kit-builder/KitVariantsManager.tsx`, `src/components/kit-builder/kit-summary/KitActionsBar.tsx`, `src/components/kit-library/KitTemplatePreviewDialog.tsx`, `src/components/magic-up/MagicUpShareDialog.tsx`, `src/components/mockup/approval/MockupApprovalPreview.tsx`, `src/components/mockup/approval/MockupLayoutButtons.tsx`, `src/components/newsletter/NewsletterSignupSection.tsx`, `src/components/orders/ConsolidationHistoryColumn.tsx`, `src/components/orders/OneClickReorder.tsx`, `src/components/orders/OrderCard.tsx`, `src/components/orders/OrderComments.tsx`, `src/components/orders/OrderConsolidationPanel.tsx`, `src/components/orders/OrderFulfillmentManager.tsx`, `src/components/products/PriceFreshnessThresholdEditor.tsx`, `src/components/quotes/OneClickReorderQuote.tsx`, `src/components/quotes/QuoteApprovalLinkCard.tsx`, `src/components/quotes/QuoteCommentsSection.tsx`, `src/components/quotes/QuoteDiscountApprovalActions.tsx`, `src/components/quotes/QuoteItemArtVersionsPanel.tsx`, `src/components/quotes/QuoteMobileActionBar.tsx`, `src/components/quotes/QuoteShareDialog.tsx`, `src/components/quotes/QuoteSingularApprovalActions.tsx`, `src/components/quotes/QuoteSingularRequestButton.tsx`, `src/components/quotes/ReopenExpiredQuoteButton.tsx`, `src/components/quotes/ReorderCatalogValidityBanner.tsx`, `src/components/quotes/SaveAsTemplateButton.tsx`, `src/components/reports/ScheduledReportsManager.tsx`, `src/components/security/GeoBlockingManager.tsx`, `src/components/security/PasskeyManager.tsx`, `src/components/sicoob/CooperativaCeilingCard.tsx`, `src/components/sicoob/orders/OrderDestinationDistributionCard.tsx`, `src/components/sicoob/orders/OrderLogisticsTab.tsx`, `src/components/workflows/WorkflowCanvas.tsx`, `src/pages/MagicUpPublicSharePage.tsx`, `src/pages/MeuPerfilPage.tsx`, `src/pages/QuoteViewPage.tsx`, `src/pages/SimuladorWizard.tsx`, `src/pages/admin/AdminNewsletterPage.tsx`, `src/pages/admin/qa/FixedUsersSeedCard.tsx`, `src/pages/admin/qa/PreflightPage.tsx`, `src/pages/sicoob/GestorMetasPage.tsx`, `src/pages/sicoob/SicoobInvitationAcceptPage.tsx`, `src/pages/sicoob/orders/OrdersPage.tsx`, `src/pages/sicoob/reports/SicoobReportsPage.tsx`, `src/components/sicoob/orders/OrderIncidentDialog.tsx`
* Aceite: `rg -o 'loading\?: boolean' src/components/ui/button.tsx | wc -l` → 1 (hoje 0); e `rg --no-ignore -oU '<Button\b(?:=>|[^>])*?>\s*\{[^{}]*?\?\s*\(?\s*<Loader2' src -g '*.tsx' | rg -c '<Button'` → não imprime nada, ou seja, zero (hoje 124)
* Impacto: M · Esforço: G · Risco: M
* Depende de: —
* Status: [ ]

### E095 — Manter o diálogo de confirmação aberto e com indicador enquanto a ação roda

* Onda: 4 Componentes base
* Tipo: Correção
* Problema: O botão de confirmar fecha o diálogo no próprio clique e o handleConfirm não impede isso, então o estado de envio nunca aparece, mesmo se a ação falhar.
* Usuário percebe: Ao confirmar uma exclusão, a pessoa vê que está em andamento; se falhar, o diálogo continua aberto para tentar de novo.
* Evidência: `src/components/common/ConfirmDialog.tsx:90` · `src/components/common/ConfirmDialog.tsx:91` · `src/components/common/ConfirmDialog.tsx:174` · `src/components/common/ConfirmDialog.tsx:181` (1 componente, usado em 11 pontos de 8 arquivos: favoritos (4), carrinhos (3), lixeira de coleções, dados fiscais do produto, preços do orçamento e a confirmação global.) — NÃO VERIFICADO VISUALMENTE
* Mudança: ConfirmDialog.tsx: handleConfirm(event) chama event.preventDefault(), liga um estado enviando, aguarda onConfirm() e só então chama onOpenChange(false); o finally desliga enviando e, se houver exceção, o diálogo fica aberto e o erro segue para o tratamento que a tela já tem. ocupado = loading || enviando alimenta o disabled dos dois botões e o LoadingIcon. Enquanto ocupado, o AlertDialog ignora o fechamento por Esc. Textos e botões não mudam.
* Arquivos: `src/components/common/ConfirmDialog.tsx`
* Aceite: `rg -o 'event\.preventDefault\(\)' src/components/common/ConfirmDialog.tsx | wc -l` → 1 (hoje 0); com onConfirm pendente, o diálogo continua aberto e o botão fica desabilitado; e `npx vitest run tests/components/GlobalConfirmDialog.test.tsx` passa
* Impacto: M · Esforço: P · Risco: M
* Depende de: —
* Status: [ ]

# Onda 5 — Telas das tarefas frequentes (28)

Impacto A desta onda, para fazer primeiro (respeitando as dependências): E096, E097, E098, E107, E113, E116, E122, E123.

### E096 — Usar o PageHeader em todas as telas internas

* Onda: 5 Telas das tarefas frequentes
* Tipo: Padronização
* Problema: Cada página escreve o próprio título, em tamanhos e pesos diferentes, e o botão principal muda de lugar de uma tela para outra.
* Usuário percebe: Ao trocar de tela, o título e o botão principal ficam sempre no mesmo lugar e do mesmo tamanho.
* Evidência: `src/pages/OrderAuditPage.tsx:45` · `src/pages/sicoob/GestorApprovalsPage.tsx:231` · `src/pages/admin/AdminTestSuitesPage.tsx:276` · `src/pages/sicoob/orders/OrdersPage.tsx:261` · `src/pages/AdvancedPriceSearchPage.tsx:72` · `src/components/layout/PageHeader.tsx:14` (146 h1 em 134 arquivos de src/pages; 0 páginas importam o componente PageHeader; 33 h1 têm data-testid="page-title-…", citados em 12 arquivos de teste (11 de navegação e 1 de componente). 22 h1 ficam de fora (vitrine, 403, 404 e nome do produto).)
* Mudança: 1) Em PageHeader.tsx, acrescentar `titleTestId?: string` (vira data-testid do h1) e `icon?: ReactNode` (20 px, antes do texto). 2) Em cada página interna, trocar o bloco div+h1+p+botões por `<PageHeader title description actions badge titleTestId icon>`, levando o data-testid que já existe com o mesmo valor; etiqueta de situação vai em `badge`, botões em `actions`, sem mudar a ordem nem o texto. 3) As funções locais de cabeçalho citadas nas evidências passam a devolver o componente comum. Ficam de fora, sem tocar: Auth, ResetPassword, MagicUpPublicSharePage, PublicCollectionPage, PublicComparisonPage, PublicDossierPage, PublicFavoriteListPage, PublicKitViewPage, sicoob/DemoPortalPage, sicoob/StorefrontDemoPage, sicoob/SicoobInvitationAcceptPage, ForbiddenPage, NotFound e product-detail/ProductDetailHeroSections. 4) Preservar o que a onda 1 consertou nesses cabeçalhos (E001, E013, E043, E044, E046 e E057): botões que quebram linha e nada vazando a 375 px. Ordem de trabalho, na mesma PR: src/pages raiz, src/pages/sicoob, src/pages/admin e o restante.
* Arquivos: `src/components/layout/PageHeader.tsx`, `src/pages/**`
* Aceite: `rg -n '<h1\b' src/pages -g '*.tsx' | wc -l` → 22 (hoje 146); `rg -o 'page-title-[a-z0-9-]+' src/pages -g '*.tsx' -N --no-filename | sort -u | wc -l` continua 31; `npx vitest run tests/components/pages/FiltersPage.test.tsx` passa; a 375 px nenhum cabeçalho de página passa da largura da tela.
* Impacto: A · Esforço: G · Risco: M
* Depende de: E081
* Status: [ ]

### E097 — Trazer a lista de orçamentos para a primeira tela

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: Título, indicadores, funil, filtros e uma faixa só para o botão 'Colunas' ocupam a tela inteira antes do primeiro orçamento, tanto em Orçamentos quanto na Gestão de Compras.
* Usuário percebe: No notebook, o primeiro orçamento já aparece ao abrir a tela, sem precisar rolar.
* Evidência: `src/components/quotes/QuotesFunnelChart.tsx:35` · `src/components/quotes/QuotesFunnelChart.tsx:55` · `src/pages/QuotesListPage.tsx:406` · `src/pages/QuotesListPage.tsx:409` · `src/pages/QuotesListPage.tsx:347` · `src/components/quotes/QuotesConfigurableList.tsx:203` · `src/components/quotes/QuoteListCellRenderer.tsx:36` · `src/pages/GestorOrcamentos.tsx:66` (Primeira linha da lista em y=826 a 1366×768, y=1118 a 375 e y=974 em /gestor/orcamentos: 0 orçamentos na primeira tela. Funil com 242 px de altura.)
* Mudança: QuotesFunnelChart (também usado em AdminBusinessDashboardPage, conferir lá): 35 `p-4` → `p-3`; 55 `space-y-1.5` → `grid grid-cols-2 gap-3 md:grid-cols-5`. QuotesListPage: título e frase de apoio (309, 342 e 347) já vêm no tamanho certo pelo PageHeader da E096 e não são tocados; 406 `grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4` → `grid-cols-2 gap-3 md:grid-cols-4`; 407 `sm:col-span-2 md:col-span-1` → `col-span-2 md:col-span-1`, e o último cartão, Conversão, também recebe `col-span-2 md:col-span-1`, para não sobrar meia linha vazia no celular; no valor de Total em Aberto `font-extrabold` → `font-bold tabular-nums`; 408 `p-4` → `p-3`; 409 `h-11 w-11 … rounded-xl` → `h-9 w-9 … rounded-lg`; 672 `space-y-5` → `space-y-4`. Botão Colunas: exportar `useQuoteColumns` e `ColumnSettings` de QuotesConfigurableList, chamar o hook em QuotesLoaded e passar `columns` para QuotesFilters (botão no fim da linha da busca, com `sm:ml-auto`) e para QuotesConfigurableList; na linha 203 o `<div className="flex justify-end">` sai. QuoteListCellRenderer 36: somar `tabular-nums`. GestorOrcamentos: o título (66) já fica em 24 px pela E096; 92 `mt-6` → `mt-4`; 93 `<QuotesListPage embedded />`, prop nova que só troca o PageHeader de QuotesListPage por um `h2` com `font-display text-lg font-semibold`, mesmo data-testid e os mesmos botões ao lado. O funil continua nas duas telas.
* Arquivos: `src/components/quotes/QuotesFunnelChart.tsx`, `src/pages/QuotesListPage.tsx`, `src/components/quotes/QuotesConfigurableList.tsx`, `src/components/quotes/QuoteListCellRenderer.tsx`, `src/pages/GestorOrcamentos.tsx`
* Aceite: A 1366×768 a primeira linha da lista fica em y ≤ 640 em /orcamentos (hoje 826), com 1 orçamento inteiro visível (hoje 0), e em y ≤ 740 em /gestor/orcamentos (hoje 974); a 375 em y ≤ 1000 (hoje 1118), com o valor do primeiro indicador sem reticências. `rg -n 'space-y-1.5' src/components/quotes/QuotesFunnelChart.tsx | wc -l` → 0 (hoje 1); `rg -n 'flex justify-end"><Popover' src/components/quotes/QuotesConfigurableList.tsx | wc -l` → 0 (hoje 1).
* Impacto: A · Esforço: M · Risco: B
* Depende de: E014, E096
* Status: [ ]

### E098 — Mostrar só uma fileira de modelos no topo do novo orçamento

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: Todos os modelos salvos são desenhados em cartões no topo do novo orçamento, antes da empresa e dos itens.
* Usuário percebe: Ao criar um orçamento, o campo Empresa aparece logo na primeira tela, com os modelos ainda à mão.
* Evidência: `src/pages/QuoteBuilderPage.tsx:142` · `src/pages/QuoteBuilderPage.tsx:149` · `src/components/quotes/QuoteTemplateSelector.tsx:59` · `src/components/quotes/QuoteTemplateSelector.tsx:46` · `src/components/quotes/QuoteTemplateSelector.tsx:48` · `src/components/quotes/QuoteTemplateSelector.tsx:19` (Com 18 modelos, Empresa começa em y=1378 a 1366 e y=3384 a 375. Sem modelos, a caixa vazia mede 218 px e o título dela tem 30 px, maior que o da tela.)
* Mudança: QuoteTemplateSelector: criar `const [aberto, setAberto] = useState(false)`; fechado, desenhar só os 3 primeiros modelos, com o 2º e o 3º em `hidden md:block`, classe aplicada no próprio Card (nova prop opcional className em TemplateOption, somada com cn de "@/lib/utils"), sem div em volta, para os cartões ficarem da mesma altura; aberto, desenhar todos no mesmo lugar. Abaixo da grade, `<Button variant="ghost" size="sm">` com texto "Ver todos os modelos (N)" / "Mostrar menos", exibido quando há mais de 3 modelos e, com 2 ou 3, só no celular (`md:hidden`). Grade e esqueleto `md:grid-cols-2 lg:grid-cols-3 gap-4` → `md:grid-cols-3 gap-3`. Cartão: `p-4 pb-2` → `p-3 pb-2`, `p-4 pt-0` → `p-3 pt-0`, tirar `min-h-[32px]`. Caixa vazia: `py-10` → `py-4`, ícone `h-10 w-10 … mb-4` → `h-5 w-5 … mb-2`, título somar `text-sm`. Textos dessas linhas: "Nenhum template encontrado" → "Nenhum modelo encontrado"; "Crie templates para agilizar" → "Crie modelos para agilizar". QuoteBuilderPage 149: `py-4 flex items-center justify-between` → `py-3 flex flex-wrap items-center justify-between gap-3`, "Template padrão disponível" → "Modelo padrão disponível" e "Aplicar Template" → "Aplicar modelo".
* Arquivos: `src/pages/QuoteBuilderPage.tsx`, `src/components/quotes/QuoteTemplateSelector.tsx`
* Aceite: Com 18 modelos, o rótulo Empresa aparece em y ≤ 640 a 1366 (hoje 1378) e y ≤ 760 a 375 (hoje 3384); o botão 'Ver todos os modelos (18)' mostra os 18. `rg -n 'min-h-\[32px\]|py-10' src/components/quotes/QuoteTemplateSelector.tsx | wc -l` → 0 (hoje 2); `rg -o 'Nenhum template|Crie templates|Template padrão|Aplicar Template' src/components/quotes/QuoteTemplateSelector.tsx src/pages/QuoteBuilderPage.tsx | wc -l` → 0 (hoje 4).
* Impacto: A · Esforço: M · Risco: B
* Depende de: —
* Status: [ ]

### E099 — Encurtar o topo do orçamento e a altura dos itens

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: Faixas de aviso folgadas, três botões cheios e linhas altas afastam os itens e o total, e os subtítulos são maiores que o título.
* Usuário percebe: Os itens começam mais perto do topo, os valores ficam alinhados e só um botão chama a atenção.
* Evidência: `src/pages/QuoteViewPage.tsx:122` · `src/pages/QuoteViewPage.tsx:111` · `src/pages/QuoteViewPage.tsx:111` · `src/pages/QuoteViewPage.tsx:167` · `src/pages/QuoteViewPage.tsx:163` · `src/components/quotes/QuoteItemsTable.tsx:114` · `src/components/quotes/QuoteItemsTable.tsx:101` · `src/components/quotes/QuoteTotalsSummary.tsx:104` (Primeiro item em y=936 a 1366 e y=1437 a 375; subtítulos com 30 px contra 24 do título; linhas de até 171 px.)
* Mudança: QuoteViewPage 111: "Enviar ao cliente" perde `bg-primary hover:bg-primary/90 text-primary-foreground` e recebe `variant="outline"`; o botão "Preview Proposta" recebe `variant="outline"`; o botão da faixa de próximo passo continua cheio. 122: `flex-1 bg-card border rounded-lg p-4` → `w-full flex-1 rounded-md border bg-card px-4 py-3`. 167: apagar o `<Separator />` do topo e `space-y-6` → `space-y-4`. 163 e QuoteItemsTable 114: `font-display font-semibold mb-4` → `font-display text-lg font-semibold mb-3` (a E077 já os tirou de 30 px para 16; aqui ficam em 18, o tamanho de título de seção). QuoteItemsTable 101 e 117: nas células e cabeçalhos `p-3` → `px-3 py-2`; Unitário e Total `text-left` → `text-right`; Total `text-base` → `text-sm`. QuoteTotalsSummary 104: `flex justify-between items-baseline` → `flex flex-wrap items-baseline justify-between gap-x-3`.
* Arquivos: `src/pages/QuoteViewPage.tsx`, `src/components/quotes/QuoteItemsTable.tsx`, `src/components/quotes/QuoteTotalsSummary.tsx`
* Aceite: A 1366×768 o primeiro item começa em y ≤ 900 (hoje 936), linhas com até 140 px (hoje até 171), 'Itens do Orçamento' com 18 px (hoje 30) e 'Enviar ao cliente' e 'Preview Proposta' sem fundo cheio. `rg -n '<Card className="print:hidden"><Separator />' src/pages/QuoteViewPage.tsx | wc -l` → 0 (hoje 1).
* Impacto: M · Esforço: M · Risco: B
* Depende de: E018
* Status: [ ]

### E100 — Ajustar as proporções da Loja

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: A Loja gasta uma tela inteira antes do primeiro preço no notebook e, no celular, mostra um produto por vez.
* Usuário percebe: O primeiro preço aparece sem rolar no notebook e, no celular, dá para comparar dois produtos lado a lado.
* Evidência: `src/pages/sicoob/StorePage.tsx:86` · `src/pages/sicoob/StorePage.tsx:143` · `src/pages/sicoob/StorePage.tsx:279` · `src/pages/sicoob/StorePage.tsx:282` · `src/pages/sicoob/StorePage.tsx:164` · `src/pages/sicoob/StorePage.tsx:292` · `src/pages/sicoob/StorePage.tsx:116` · `src/pages/sicoob/StorePage.tsx:187` (Primeiro preço em y=835 a 1366×768 e y=942 a 1920; a 375, 1 coluna, 587 a 607 px por produto e página de 15.292 px para 24 produtos.)
* Mudança: StorePage: 86 e 143 `grid-cols-1 gap-5 min-[430px]:grid-cols-2` → `grid-cols-2 gap-3 sm:gap-4`; 279 `py-8` → `py-4`; 282 tirar `sm:text-3xl`; 292 `mt-8` → `mt-4`; 116 `mt-5` → `mt-3`; foto (164) `aspect-square` → `aspect-[3/2]`; esqueleto (145) `h-[420px]` → `h-[360px]`; miolo do cartão (180) `p-4` → `p-3 sm:p-4`; 187 `flex items-end` → `flex flex-wrap items-end`; 182 somar `line-clamp-2`; botão "Adicionar ao orçamento" (197) `mt-4 h-11 w-full` → `mt-4 h-auto min-h-11 w-full whitespace-normal px-3 leading-tight`.
* Arquivos: `src/pages/sicoob/StorePage.tsx`
* Aceite: Em /loja a 1366×768 o primeiro preço fica em y ≤ 750 (hoje 835); a 375 há 2 colunas, a página tem menos de 7.000 px (hoje 15.292) e nenhum elemento do cartão tem scrollWidth maior que clientWidth. `rg -n 'grid-cols-1 gap-5' src/pages/sicoob/StorePage.tsx | wc -l` → 0 (hoje 2).
* Impacto: M · Esforço: M · Risco: B
* Depende de: —
* Status: [ ]

### E101 — Ajustar as proporções do Catálogo

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: A lista rola dentro de uma caixa maior que a tela, e a foto alta empurra preço e botão para fora da primeira vista.
* Usuário percebe: O preço do primeiro produto aparece mais alto na tela e a lista termina dentro da janela, sem sobra para rolar duas vezes.
* Evidência: `src/components/products/VirtualizedProductGrid.tsx:186` · `src/pages/FiltersPage.tsx:366` · `src/pages/FiltersPage.tsx:135` · `src/pages/FiltersPage.tsx:165` · `src/pages/FiltersPage.tsx:222` · `src/pages/FiltersPage.tsx:415` · `src/components/products/ProductCardImage.tsx:162` · `src/components/products/ProductCardSkeleton.tsx:13` (Página com 837 px em janela de 768 e 1.149 em janela de 1.080; caixa da lista vai até y=805, fora da tela; preço do primeiro produto em y=544 com 5 colunas e cerca de 677 com 3.)
* Mudança: VirtualizedProductGrid: 186 `h-[calc(100vh-200px)] min-h-[600px]` → `h-[calc(100vh-18rem)] min-h-[420px]`; 86 `32` → `16`; 102 esqueleto com o mesmo cálculo de colunas criado na E022. FiltersPage: 366 `min-h-[calc(100vh-10rem)] relative` → `relative`; 135 `gap-8` → `gap-6`; 165 `max-h-[calc(100vh-6rem)]` → `max-h-[calc(100vh-11rem)]`; 222 `text-xl sm:text-2xl lg:text-3xl` → `text-2xl`; 415 `aspect-[4/5]` → `aspect-square`. ProductCardImage 162 e ProductCardSkeleton 13: `aspect-[4/5]` → `aspect-square`.
* Arquivos: `src/components/products/ProductCardImage.tsx`, `src/components/products/ProductCardSkeleton.tsx`, `src/components/products/VirtualizedProductGrid.tsx`, `src/pages/FiltersPage.tsx`
* Aceite: Em /produtos, a caixa da lista termina dentro da janela (y ≤ 690 a 1366×768, hoje 805; y ≤ 1000 a 1920×1080, hoje 1085), a página passa da janela em no máximo 24 px (hoje 69) e o preço do primeiro produto fica em y ≤ 660; largura da foto = altura. `rg -n 'aspect-\[4/5\]' src/components/products/ProductCardImage.tsx src/components/products/ProductCardSkeleton.tsx src/pages/FiltersPage.tsx | wc -l` → 0 (hoje 3).
* Impacto: M · Esforço: M · Risco: M
* Depende de: E022
* Status: [ ]

### E102 — Ajustar as proporções da página do produto

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: Seis botões cheios, nome e preço grandes demais e um cartão de descrição esticado com metade vazia tiram o destaque da compra.
* Usuário percebe: Carrinho e Orçamento se destacam sozinhos, e o resto da página fica proporcional ao conteúdo.
* Evidência: `src/pages/product-detail/ProductDetailHero.tsx:66` · `src/components/products/ShareActions.tsx:61` · `src/components/products/gallery/GalleryColorVariations.tsx:111` · `src/pages/product-detail/ProductDetailHeroSections.tsx:82` · `src/pages/product-detail/ProductDetailHeroSections.tsx:261` (A 1366: 6 botões cheios na área de compra, 13 textos acima de 18 px fora nome e preço (corrigidos na E077 e na E079), nome com 30 px, preço com 36 px e cartão de descrição com 506 px para 273 de conteúdo.)
* Mudança: ProductDetailHero 66: `items-stretch` → `items-start`. ShareActions 61 e o botão da seta logo abaixo: tirar `bg-primary hover:bg-primary/90 text-primary-foreground` (e `border-primary/20`) e usar `variant="outline"`; o contador de fotos `bg-primary-foreground/20 text-primary-foreground` → `bg-primary/10 text-primary`. GalleryColorVariations 111: `bg-primary text-primary-foreground` → `bg-primary/10 text-primary`. ProductDetailHeroSections: 82 `text-lg sm:text-xl lg:text-2xl xl:text-3xl 2xl:text-4xl` → `text-2xl`; 261 `text-3xl xl:text-4xl font-display font-extrabold` → `text-2xl font-display font-bold tabular-nums`. Os títulos de técnica e de "comprados juntos" já saem com 14 e 16 px pela E077 e pela E079.
* Arquivos: `src/components/products/ShareActions.tsx`, `src/components/products/gallery/GalleryColorVariations.tsx`, `src/pages/product-detail/ProductDetailHero.tsx`, `src/pages/product-detail/ProductDetailHeroSections.tsx`
* Aceite: Em /produto/:id a 1366, nome e preço com 24 px, nenhum outro texto acima de 18 px, só Carrinho e Orçamento cheios na área de compra e cartão de descrição com menos de 300 px (hoje 506). `rg -n 'items-stretch' src/pages/product-detail/ProductDetailHero.tsx | wc -l` → 0 (hoje 1); `rg -n 'bg-primary hover:bg-primary/90' src/components/products/ShareActions.tsx | wc -l` → 0 (hoje 2).
* Impacto: M · Esforço: M · Risco: B
* Depende de: E077, E079
* Status: [ ]

### E103 — Fazer o preço do primeiro item do carrinho caber na primeira tela

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: A foto quadrada empurra o preço do primeiro item para baixo da dobra, e o cabeçalho mostra um número sem dizer do que é.
* Usuário percebe: Ao abrir o carrinho no notebook, já se vê o preço do primeiro item.
* Evidência: `src/components/cart/SortableCartItem.tsx:139` · `src/components/cart/SortableCartItem.tsx:84` · `src/pages/SellerCartsPage.tsx:191` · `src/pages/SellerCartsPage.tsx:196` · `src/pages/SellerCartsPage.tsx:342` · `src/pages/seller-carts/CartSidebar.tsx:70` · `src/pages/seller-carts/CartSidebar.tsx:73` (A 1366×768 o preço do primeiro item termina em y=803, fora da dobra, e o cartão do item tem 466 px; y=973 a 375 e y=967 a 1920.)
* Mudança: SortableCartItem: 139 `aspect-square` → `h-40` (a foto segue com object-contain); 84 tirar `min-h-[2.5rem]`. SellerCartsPage: 191 `text-xl … lg:text-2xl` → `text-2xl`; 196 `{state.carts.length}` → `{state.carts.length} {state.carts.length === 1 ? 'carrinho' : 'carrinhos'}`; 342 `h-8` → `h-9` e o botão Excluir ao lado `size="xs"` (deixado pela E083) → `size="sm"`. CartSidebar: 70 `p-5` → `p-4`; 73 `text-3xl` → `text-2xl`.
* Arquivos: `src/components/cart/SortableCartItem.tsx`, `src/pages/SellerCartsPage.tsx`, `src/pages/seller-carts/CartSidebar.tsx`
* Aceite: A 1366×768 o preço do primeiro item fica inteiro na tela, terminando em y ≤ 745 (hoje 803); a 375 começa em y ≤ 800 (hoje 973). `rg -n 'aspect-square' src/components/cart/SortableCartItem.tsx | wc -l` → 0 (hoje 1).
* Impacto: M · Esforço: P · Risco: B
* Depende de: E083
* Status: [ ]

### E104 — Reduzir a abertura da Home para aproximar os produtos

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: A abertura mede quase 600 px com título de 60 px e, no celular, o parágrafo cai sobre a foto.
* Usuário percebe: Os produtos ficam mais perto do topo e o texto de abertura se lê com facilidade no celular.
* Evidência: `src/components/catalog/CatalogStorefrontHero.tsx:60` · `src/components/catalog/CatalogStorefrontHero.tsx:68` · `src/components/catalog/CatalogStorefrontHero.tsx:69` · `src/components/catalog/CatalogStorefrontHero.tsx:71` · `src/components/catalog/CatalogStorefrontHero.tsx:113` · `src/pages/Index.tsx:308` (Abertura com 594 px a 1366 e 607 a 375; título com 60 px (36 no celular); primeiro produto em y=1757 a 1366 e y=1686 a 375.)
* Mudança: CatalogStorefrontHero: 59 `space-y-7` → `space-y-6`; 60 e 69 `min-h-[31rem]`, `sm:min-h-[34rem]` e `lg:min-h-[31rem]` → `min-h-[20rem] sm:min-h-[22rem]`; 69 `py-10` → `py-8`; 68 `to-[#f7f4ec]/5` → `to-[#f7f4ec]/80 sm:to-[#f7f4ec]/5`; 71 `max-w-[10ch] … text-4xl … leading-[0.98] … sm:text-5xl lg:text-6xl` → `max-w-[16ch] … text-3xl … leading-[1.1] … lg:text-5xl`; parágrafo `mt-6 … sm:text-lg` → `mt-4`; grupo de botões e lista de vantagens `mt-7` → `mt-5`; 113 `text-2xl … sm:text-3xl` → `text-2xl`; cartões de momento `min-h-[7.5rem] … p-4` → `min-h-[5.5rem] … p-3`. Index 308: `space-y-8` → `space-y-6`. O carrossel de banners continua onde está.
* Arquivos: `src/components/catalog/CatalogStorefrontHero.tsx`, `src/pages/Index.tsx`
* Aceite: Em / a abertura tem no máximo 500 px a 1366 (hoje 594), a maior letra tem 48 px (hoje 60) e o primeiro produto fica em y ≤ 1620 a 1366 (hoje 1757) e y ≤ 1650 a 375 (hoje 1686). `rg -n 'lg:text-6xl|min-h-\[3[14]rem\]' src/components/catalog/CatalogStorefrontHero.tsx | wc -l` → 0 (hoje 3); `npx vitest run tests/components/catalog/CatalogStorefrontExperience.test.tsx` passa.
* Impacto: M · Esforço: M · Risco: B
* Depende de: —
* Status: [ ]

### E105 — Alinhar os blocos do painel com o título e acertar o corte das listas

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: O contêiner interno repete o recuo da página, então os blocos começam mais para dentro que o título, e as listas cortam a última linha ao meio.
* Usuário percebe: Título e blocos ficam na mesma margem, e as listas terminam em uma linha inteira.
* Evidência: `src/pages/CustomizableDashboard.tsx:355` · `src/components/dashboard/MyClientsWidget.tsx:200` · `src/components/dashboard/MyPendingOrdersWidget.tsx:114` · `src/components/dashboard/MyRecentQuotesWidget.tsx:115` · `src/components/dashboard/MyDiscountRequestsWidget.tsx:115` (A 1366 o título começa em x=312 e os blocos em x=344 (32 px a mais); linhas das listas com 56 px + 8 de vão, e a caixa de 420 px corta a sétima.)
* Mudança: CustomizableDashboard 355: `mx-auto w-full max-w-[1920px] animate-fade-in space-y-3 px-3 py-3 pb-24 sm:space-y-4 sm:px-4 sm:py-4 md:pb-6 lg:px-6 xl:px-8` → `animate-fade-in space-y-6`. Nos 4 widgets de lista `max-h-[420px]` → `max-h-[376px]` (6 linhas de 56 px e 5 vãos de 8), mantendo a rolagem e o carregamento contínuo. A grade dos cartões de número não é tocada aqui: ela é a da E041.
* Arquivos: `src/pages/CustomizableDashboard.tsx`, `src/components/dashboard/MyClientsWidget.tsx`, `src/components/dashboard/MyPendingOrdersWidget.tsx`, `src/components/dashboard/MyRecentQuotesWidget.tsx`, `src/components/dashboard/MyDiscountRequestsWidget.tsx`
* Aceite: Em /dashboard a 1366 os blocos começam no mesmo x do título (diferença 0, hoje 32) e a última linha visível das listas aparece inteira. `rg -n 'max-w-\[1920px\]' src/pages/CustomizableDashboard.tsx | wc -l` → 1 (hoje 2); `rg -n 'max-h-\[420px\]' src/components/dashboard | wc -l` → 0 (hoje 4).
* Impacto: B · Esforço: P · Risco: B
* Depende de: E040, E041
* Status: [ ]

### E106 — Compactar os cartões e filtros de Pedidos

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: Indicadores, filtros e cartões altos deixam só um pedido inteiro na primeira tela, e o ícone de copiar muda de posição a cada linha.
* Usuário percebe: Cabem dois pedidos na primeira tela do notebook, e valores e ícones ficam alinhados de uma linha para outra.
* Evidência: `src/components/orders/OrderStatsBar.tsx:18` · `src/components/orders/OrderStatsBar.tsx:19` · `src/components/orders/OrderStatsBar.tsx:68` · `src/components/orders/OrderCard.tsx:97` · `src/components/orders/OrderCard.tsx:150` · `src/components/orders/OrderFilters.tsx:80` · `src/components/orders/OrderFilters.tsx:94` · `src/pages/OrdersPage.tsx:81` (Primeiro pedido em y=597 a 1366 (1 inteiro na tela) e y=1308 a 375; cartão de 94 px; ícone de copiar em 8 posições diferentes (x de 1074 a 1105).)
* Mudança: OrderStatsBar: 18 `p-5 flex items-center gap-4` → `p-3 sm:p-4 flex items-center gap-3`; 19 `h-12 w-12` → `h-9 w-9` e ícone `h-6 w-6` → `h-5 w-5`; 68 `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4` → `grid-cols-2 gap-3 lg:grid-cols-4`. OrderCard: 97 `p-4 md:p-5` → `px-4 py-3` e `gap-4` → `gap-3`; ícone `h-12 w-12` → `h-9 w-9` (svg `h-6 w-6` → `h-5 w-5`); número e valor `text-lg` → `text-base`; coluna da situação: tirar `sm:items-end` e somar `sm:w-40`, com `className="whitespace-nowrap"` no StatusBadge posto pela E088; bloco do valor: somar `sm:w-32` e `tabular-nums`; grupo da direita `gap-6 … pt-4` → `gap-4 … pt-3`, mantendo o flex-wrap da E038; apagar o bloco da seta invisível (150–152). OrderFilters: 80 `flex flex-col gap-4 md:flex-row md:items-end` → `grid grid-cols-2 gap-3 md:flex md:flex-row md:items-end`; busca, status e o botão Filtros somam `col-span-2`; os controles `h-11` → `h-10`. OrdersPage: 81 `space-y-4` → `space-y-3`; 83 `pt-4` → `pt-3`; 142 `gap-3` → `gap-2`.
* Arquivos: `src/components/orders/OrderStatsBar.tsx`, `src/components/orders/OrderCard.tsx`, `src/components/orders/OrderFilters.tsx`, `src/pages/OrdersPage.tsx`
* Aceite: Em /pedidos a 1366×768 o primeiro pedido começa em y ≤ 590 (hoje 597), o cartão tem no máximo 80 px (hoje 94) e há 2 pedidos inteiros na tela (hoje 1); a 375 começa em y ≤ 980 (hoje 1308); ícone de copiar em um único x (hoje 8). `rg -n 'translate-x-2' src/components/orders/OrderCard.tsx | wc -l` → 0 (hoje 1); `rg -n 'h-12 w-12' src/components/orders/OrderStatsBar.tsx src/components/orders/OrderCard.tsx | wc -l` → 0 (hoje 2).
* Impacto: M · Esforço: M · Risco: B
* Depende de: E038, E088
* Status: [ ]

### E107 — Pôr total e situação do pedido no topo e equilibrar as colunas

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: O total vem depois de todos os itens, a situação vai para o fim no celular, a foto do piloto não tem limite e o histórico alonga só a coluna da esquerda.
* Usuário percebe: O valor do pedido e a troca de situação aparecem logo no começo, no computador e no celular.
* Evidência: `src/pages/OrderDetailPage.tsx:104` · `src/pages/OrderDetailPage.tsx:127` · `src/pages/OrderDetailPage.tsx:268` · `src/components/orders/detail/OrderSummary.tsx:11` · `src/components/orders/PilotApprovalPanel.tsx:38` · `src/components/orders/OrderStatusTimeline.tsx:43` · `src/components/orders/OrderStatusTimeline.tsx:58` · `src/components/orders/OrderStatusTimeline.tsx:111` (Total em y=2522 a 1366 e 3278 a 375; "Gerenciar Status" em y=6725 a 375; coluna direita termina em y=1398 e a esquerda em 4611; foto do piloto com 621×349 px; etapas com 742 px a 375.)
* Mudança: OrderDetailPage: tirar o Card de `OrderSummary` (104–108) de OrderTabs e pôr `<Card><CardContent className="p-4"><OrderSummary order={order} /></CardContent></Card>` como primeiro filho da coluna direita (268); em OrderSummary 11 tirar `mt-4`; coluna direita (268) `space-y-6` → `order-first space-y-4 lg:order-none`; `OrderAuditTimeline` (127) sai de OrderTabs e vai para depois da grade, em largura total. PilotApprovalPanel 38: `aspect-video` → `aspect-video max-w-md`. OrderStatusTimeline: 58 `p-6` → `p-4`; 59 `mb-8` → `mb-4`; 111 `gap-6` → `gap-2`; círculos `h-10 w-10` → `h-8 w-8 md:h-10 md:w-10`; 43 a condição passa a aceitar também `'cancelado'`; a lista de etapas usa `ORDER_STATUS_FLOW.filter((s) => s !== 'cancelado')`, inclusive no índice atual e na largura da linha.
* Arquivos: `src/pages/OrderDetailPage.tsx`, `src/components/orders/detail/OrderSummary.tsx`, `src/components/orders/PilotApprovalPanel.tsx`, `src/components/orders/OrderStatusTimeline.tsx`
* Aceite: Em /pedidos/:id o Total fica em y ≤ 600 a 1366 (hoje 2522) e y ≤ 900 a 375 (hoje 3278); "Gerenciar Status" em y ≤ 1100 a 375 (hoje 6725); piloto com no máximo 448 px de largura; pedido não cancelado não mostra a etapa "Cancelado". `rg -n 'mt-\[-1px\] rounded-t-none' src/pages/OrderDetailPage.tsx | wc -l` → 0 (hoje 1).
* Impacto: A · Esforço: M · Risco: M
* Depende de: —
* Status: [ ]

### E108 — Juntar os painéis laterais do pedido numa coluna só

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: A tela tem 3 blocos numa grade de 3 colunas em que o primeiro ocupa 2: o terceiro cai sozinho numa linha nova e deixa dois terços vazios.
* Usuário percebe: A situação da verba e o acompanhamento da entrega aparecem ao lado dos itens, sem ir até o fim da página.
* Evidência: `src/pages/sicoob/orders/OrderDetailPage.tsx:384` · `src/pages/sicoob/orders/OrderDetailPage.tsx:375` · `src/components/sicoob/orders/OrderCostCenterAllocation.tsx:297` · `src/pages/sicoob/orders/OrderDetailPage.tsx:298` (Painel de verba em y=4325 a 1366, y=4332 a 1920 e, sem itens, y=1090; a página tem 5.121 px.)
* Mudança: OrderDetailPage 384: mover `<IntelligenceSidebar controller={controller} />` para dentro do `<div className="space-y-6">` do ProductionCard, antes dele. OrderCostCenterAllocation 297: `<Card>` → `<Card className="border-0 bg-transparent shadow-none">`, com `px-0` somado ao CardHeader e ao CardContent desse mesmo retorno. AuditRow (298): `flex justify-between items-center text-sm` → `flex items-start justify-between gap-4 text-sm`, com `text-right` no valor.
* Arquivos: `src/pages/sicoob/orders/OrderDetailPage.tsx`, `src/components/sicoob/orders/OrderCostCenterAllocation.tsx`
* Aceite: Em /sicoob/pedidos/:id o painel de verba começa em y ≤ 650 a 1366 (hoje 4325) e a 1920 (hoje 4332), e a grade tem 2 blocos. `rg -n '</div><IntelligenceSidebar' src/pages/sicoob/orders/OrderDetailPage.tsx | wc -l` → 0 (hoje 1). O topo continua como a E044 deixou: a 1366 px, número do pedido em 1 linha e nenhum botão além de x=1342.
* Impacto: M · Esforço: P · Risco: B
* Depende de: E044, E096
* Status: [ ]

### E109 — Subir o título e encurtar os blocos acima da lista de Pedidos Sicoob

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: O título e os botões principais vêm depois dos indicadores e dos sinais de recompra, que gastam a primeira tela, e o cartão de prazo é mais alto que os outros.
* Usuário percebe: A tela abre com o nome e os botões no topo, e o começo dos primeiros pedidos já aparece no notebook.
* Evidência: `src/pages/sicoob/orders/OrdersPage.tsx:331` · `src/pages/sicoob/orders/OrdersPage.tsx:262` · `src/pages/sicoob/orders/OrdersPage.tsx:253` · `src/pages/sicoob/orders/OrdersPage.tsx:243` · `src/pages/sicoob/orders/OrdersPage.tsx:248` · `src/pages/sicoob/orders/OrdersPage.tsx:311` · `src/components/sicoob/orders/AIOrderPredictor.tsx:65` (Título em y=633 a 1366 e y=1489 a 375; primeiro pedido em y=817 a 1366 e 1797 a 375; indicadores com 153, 153, 153 e 173 px.)
* Mudança: OrdersPage: 331 o cabeçalho da página (que a E096 já trocou pelo PageHeader comum) vai para antes de `<StatsGrid …>`; se tiver sobrado `pt-4 border-t border-border/40` nele, tirar; os botões seguem quebrando linha como na E046. Na mesma linha, `max-w-[1920px]` → `max-w-page`. StatsGrid (253): tirar `pt-4` e apagar o `<div className="absolute -top-12 right-0">` com o selo "Live BI Active". MetricCard (243) e CriticalSlaCard (248): `motion.div` e `Card` somam `h-full`; `CardHeader className="pb-2"` → `p-4 pb-1`; `CardContent` → `p-4 pt-0`; tirar `mt-2` do detalhe; em 248 a frase de situação e o botão "Ver Urgências" ficam no mesmo `<div className="flex items-center justify-between gap-2">`, e o botão perde `w-full mt-2`. OrderCard (311): a caixa de seleção perde `opacity-0 group-hover:opacity-100 transition-opacity` e fica sempre visível. 331: apagar o rodapé "Ambiente Seguro • … • Meta 10/10 Concluída". AIOrderPredictor: 65 `mb-3` → `mb-2`; 73 e 74 `mb-1` → `mb-0`; 77 `mb-4` → `mb-2`.
* Arquivos: `src/pages/sicoob/orders/OrdersPage.tsx`, `src/components/sicoob/orders/AIOrderPredictor.tsx`
* Aceite: Em /sicoob/pedidos o título fica em y ≤ 200 a 1366 e a 375 (hoje 633 e 1489), o primeiro pedido em y ≤ 725 a 1366 (hoje 817) e os 4 indicadores têm a mesma altura (diferença ≤ 1 px, hoje 20). `rg -o 'Live BI Active|Meta 10/10|<AIOrderPredictor /><PageHeader|opacity-0 group-hover:opacity-100 transition-opacity w-5' src/pages/sicoob/orders/OrdersPage.tsx | wc -l` → 0 (hoje 4).
* Impacto: M · Esforço: M · Risco: B
* Depende de: E046, E063, E096
* Status: [ ]

### E110 — Pôr os destinos do lote na mesma linha em Agregados

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: Os destinos ficam em 2 colunas fixas, então o terceiro sobra sozinho com metade da largura vazia, e cada item gasta uma linha só para o botão Histórico.
* Usuário percebe: Um lote inteiro cabe na tela, com os destinos lado a lado para comparar.
* Evidência: `src/pages/sicoob/GestorConsolidatedOrdersPage.tsx:534` · `src/pages/sicoob/GestorConsolidatedOrdersPage.tsx:532` · `src/pages/sicoob/GestorConsolidatedOrdersPage.tsx:626` · `src/pages/sicoob/GestorConsolidatedOrdersPage.tsx:669` · `src/pages/sicoob/GestorConsolidatedOrdersPage.tsx:305` (Cerca de 1.050 px por lote a 1366 (746 a 1920), 18 lotes em 19.865 px de página; terceiro destino sozinho nos lotes com 3 destinos.)
* Mudança: GestorConsolidatedOrdersPage: 305 `container mx-auto space-y-6 p-6` → `mx-auto w-full max-w-page space-y-6` (o recuo vem só do layout); 532 `space-y-5` → `space-y-4`; 534 `grid gap-4 xl:grid-cols-2` → `grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr))]`; 626 `flex flex-wrap items-center justify-between gap-3 rounded-lg bg-background p-3 text-sm` → `flex items-center justify-between gap-2 rounded-lg bg-background px-3 py-2 text-sm`, com `min-w-0` no `<div>` do nome; no grupo de ações `flex items-center gap-2` → `flex shrink-0 items-center gap-1`; 663–670 o botão Histórico passa a `size="icon-sm"`, só com `<History className="h-4 w-4" />`, mantém o aria-label e ganha `title="Histórico"`.
* Arquivos: `src/pages/sicoob/GestorConsolidatedOrdersPage.tsx`
* Aceite: Em /gestor/agregados a 1366, um lote com 3 destinos mostra os 3 lado a lado e mede no máximo 520 px (hoje 1.050); a página cai abaixo de 11.000 px (hoje 19.865). `rg -n 'grid gap-4 xl:grid-cols-2' src/pages/sicoob/GestorConsolidatedOrdersPage.tsx | wc -l` → 0 (hoje 1).
* Impacto: M · Esforço: P · Risco: B
* Depende de: E063, E082
* Status: [ ]

### E111 — Mostrar 8 pedidos por tela na fila de aprovações

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: A data quebra em duas linhas, a célula é alta e o topo do cartão repete a explicação da página, deixando só 4 pedidos na primeira tela.
* Usuário percebe: O gestor vê o dobro de pedidos de uma vez e compara os valores alinhados à direita.
* Evidência: `src/pages/sicoob/GestorApprovalsPage.tsx:241` · `src/pages/sicoob/GestorApprovalsPage.tsx:246` · `src/pages/sicoob/GestorApprovalsPage.tsx:273` · `src/pages/sicoob/GestorApprovalsPage.tsx:297` · `src/pages/sicoob/GestorApprovalsPage.tsx:308` · `src/pages/sicoob/GestorApprovalsPage.tsx:225` · `src/pages/sicoob/GestorApprovalsPage.tsx:266` (A 1366×768: primeira linha em y=395, linhas de 73 a 95 px e 4 inteiras na tela; a 1920×1080, 9.)
* Mudança: GestorApprovalsPage: 225 `container mx-auto p-6 space-y-6` → `mx-auto w-full max-w-page space-y-6` (o recuo vem só do layout; o título de 24 px já veio da E096); 241 `<CardHeader>` → `<CardHeader className="pb-3">`; apagar a CardDescription (246); 266 `<TableHeader className="bg-muted/50">` → `<TableHeader>`, para o cabeçalho fixo da E085 não ficar transparente; 273 e 275 `<TableHead>` → `<TableHead className="text-right">` (Valor Pedido e Excesso); 297 `text-sm` → `whitespace-nowrap text-sm`; nome do PA somar `leading-5` e solicitante `leading-4`; 308 → `whitespace-nowrap text-right font-semibold text-sicoob-green-dark`; célula do Excesso → `whitespace-nowrap text-right`; 327 `gap-2` → `gap-1`; os três botões da linha (ver, rejeitar, aprovar) `size="sm"` → `size="icon-sm"`, mantendo cores e aria-label, e o de ver ganha `aria-label="Ver pedido"`. A coluna de ações fixa da E047 não muda.
* Arquivos: `src/pages/sicoob/GestorApprovalsPage.tsx`
* Aceite: Em /gestor/aprovacoes a 1366×768 a primeira linha fica em y ≤ 345 (hoje 395) e há 8 linhas inteiras na tela (hoje 4). `rg -n 'Analise cuidadosamente|container mx-auto' src/pages/sicoob/GestorApprovalsPage.tsx | wc -l` → 0 (hoje 2).
* Impacto: M · Esforço: P · Risco: B
* Depende de: E063, E082, E084, E085, E096
* Status: [ ]

### E112 — Achatar o cartão do teto para a tabela de verbas subir

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: O cartão do teto vem antes da tabela e gasta mais de 200 px para 3 números, e só 1 PA aparece na primeira tela.
* Usuário percebe: Quem abre Verbas vê o saldo de vários postos na primeira tela, com os valores alinhados para comparar.
* Evidência: `src/components/sicoob/CooperativaCeilingCard.tsx:218` · `src/components/sicoob/CooperativaCeilingCard.tsx:268` · `src/components/sicoob/CooperativaCeilingCard.tsx:57` · `src/components/sicoob/CooperativaCeilingCard.tsx:184` · `src/pages/admin/sicoob/tabs/BudgetsTab.tsx:661` · `src/pages/admin/sicoob/tabs/BudgetsTab.tsx:699` · `src/pages/sicoob/GestorBudgetsPage.tsx:8` (A 1366×768, com o teto carregado: cartão de 230 px, primeira linha da tabela em y=618 e 1 PA inteiro; a 375, cartão de 506 px.) — NÃO VERIFICADO VISUALMENTE
* Mudança: CooperativaCeilingCard: 218 somar `pb-3`; 268 `space-y-4` → `grid gap-3 xl:grid-cols-[1fr_auto] xl:items-end`; os avisos de erro e de excesso somam `xl:col-span-2`; 57 `rounded-lg border p-3` → `rounded-lg bg-muted/40 px-3 py-2`; valor do Stat soma `tabular-nums`; 184 `h-24` → `h-14`. GestorBudgetsPage: 8 `container mx-auto space-y-6 py-6` → `mx-auto w-full max-w-page space-y-6` (o recuo vem só do layout; o título de 24 px já veio da E096). BudgetsTab: cabeçalhos 661 a 664 e células 699, 700, 703 e 706 (Alocado, Utilizado, Reservado, Saldo) somam `text-right`.
* Arquivos: `src/components/sicoob/CooperativaCeilingCard.tsx`, `src/pages/sicoob/GestorBudgetsPage.tsx`, `src/pages/admin/sicoob/tabs/BudgetsTab.tsx`
* Aceite: Em /gestor/verbas a 1366×768 o cartão do teto tem no máximo 180 px (hoje 230), a primeira linha da tabela fica em y ≤ 555 (hoje 618) e há 3 PAs inteiros na tela (hoje 1). `rg -n 'rounded-lg border p-3|h-24' src/components/sicoob/CooperativaCeilingCard.tsx | wc -l` → 0 (hoje 2).
* Impacto: M · Esforço: P · Risco: B
* Depende de: E048, E063, E084, E096
* Status: [ ]

### E113 — Deixar Aprovar e Recusar à vista sem rolar no orçamento enviado ao cliente

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: A decisão, que é o motivo da página, fica abaixo da dobra, depois de uma caixa por item e de um cartão dentro do outro.
* Usuário percebe: O cliente abre o link e já vê o total e os botões de aprovar e recusar, no computador e no celular.
* Evidência: `src/components/quotes/QuoteApprovalCard.tsx:144` · `src/components/quotes/QuoteApprovalCard.tsx:146` · `src/components/quotes/QuoteApprovalCard.tsx:149` · `src/components/quotes/QuoteApprovalCard.tsx:48` · `src/components/quotes/QuoteApprovalCard.tsx:73` · `src/components/quotes/QuoteApprovalCard.tsx:117` · `src/components/quotes/QuoteApprovalCard.tsx:132` · `src/pages/QuoteApprovalPage.tsx:78` (Com 3 itens, os botões terminam em y=804 a 1366×768 e y=912 a 375×812: fora da primeira tela nos dois casos.)
* Mudança: QuoteApprovalCard: 144 `grid grid-cols-2 gap-3 pt-2` → `sticky bottom-0 -mx-6 grid grid-cols-2 gap-3 border-t bg-card px-6 py-3`; 146 e 149 tirar `mr-2` do ícone; itens: envolver a lista em `<div className="rounded-lg border px-4">` e cada item (48) `gap-4 rounded-lg border p-3 text-sm` → `gap-4 border-b py-2 text-sm last:border-0`; 73 `grid gap-2 … p-4` → `grid gap-x-6 gap-y-2 … p-4 sm:grid-cols-2`, com Observações em `sm:col-span-2`; 117 tirar `max-w-2xl mx-auto`; 132 `text-3xl font-semibold` → `text-2xl font-bold tabular-nums`. QuoteApprovalPage 78: `p-6 space-y-6` → `px-4 py-6 space-y-6 sm:px-6`. O texto do valor fica como a E056 deixou.
* Arquivos: `src/components/quotes/QuoteApprovalCard.tsx`, `src/pages/QuoteApprovalPage.tsx`
* Aceite: Em /proposta/:token com 3 itens, os dois botões ficam inteiros na primeira tela a 1366×768 (terminam em y ≤ 768, hoje 804) e a 375×812 (y ≤ 812, hoje 912); ao tocar em Aprovar, o quadro de assinatura não fica coberto. `rg -n 'h-4 w-4 mr-2|grid-cols-2 gap-3 pt-2' src/components/quotes/QuoteApprovalCard.tsx | wc -l` → 0 (hoje 3); `npx vitest run tests/components/QuoteApprovalCard.test.tsx tests/components/quotes/QuoteApprovalCard.edg29.test.tsx tests/pages/QuoteApprovalPage.test.tsx` passa.
* Impacto: A · Esforço: M · Risco: B
* Depende de: E056
* Status: [ ]

### E114 — Fazer o login caber em 1366×768 e tirar o título repetido do celular

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: No notebook a tela de entrada rola por causa do respiro do painel verde, e no celular dois títulos do mesmo tamanho disputam a atenção antes do primeiro campo.
* Usuário percebe: A tela de entrada cabe inteira no notebook e, no celular, mostra um só título e o campo de e-mail mais perto do topo.
* Evidência: `src/pages/auth/AuthBranding.tsx:6` · `src/pages/auth/AuthBranding.tsx:8` · `src/pages/auth/AuthBranding.tsx:16` · `src/pages/Auth.tsx:687` · `src/pages/Auth.tsx:688` · `src/pages/Auth.tsx:691` · `src/pages/Auth.tsx:701` · `src/pages/Auth.tsx:702` (A 1366×768 a página tem 825 px (57 de rolagem) e o rodapé do painel termina em y=777; a 375 há 2 títulos de 24 px e o primeiro campo começa em y=366.)
* Mudança: AuthBranding: 6 `py-12` → `py-8`; 8 `py-16` → `py-8`; 16 `mt-12 … pt-8` → `mt-8 … pt-6`. Auth: 687 `py-10` → `py-6`; 688 `space-y-8` → `space-y-6`; 690 `space-y-3` → `space-y-2`; 691 `px-6 py-4` → `px-4 py-3`; 701 `font-display text-2xl font-bold text-foreground` → `text-sm font-medium text-muted-foreground`; apagar a linha 702 ("Portal de Compras"). A regra de letra do sistema no celular (index.css, `.auth-entry-shell`) não é tocada.
* Arquivos: `src/pages/Auth.tsx`, `src/pages/auth/AuthBranding.tsx`
* Aceite: Em /login a 1366×768 scrollHeight = 768 (hoje 825); a 375 o único texto de 24 px é "Acesse seu portal" e o primeiro campo começa em y ≤ 350 (hoje 366). `rg -n 'my-auto py-16|px-12 py-12' src/pages/auth/AuthBranding.tsx | wc -l` → 0 (hoje 2); `rg -n 'Portal de Compras</p>' src/pages/Auth.tsx | wc -l` → 0 (hoje 1).
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E115 — Subir os textos menores que 12 px em cartões e detalhe de produto

* Onda: 5 Telas das tarefas frequentes
* Tipo: Padronização
* Problema: Rótulos, selos e legendas de produto usam letra de 9 a 11,5 px em 44 arquivos, abaixo do mínimo de 12 px.
* Usuário percebe: Rótulos, selos e legendas dos produtos ficam legíveis sem aproximar o rosto da tela.
* Evidência: `src/components/products/kit-composition/KitComponentCard.tsx:36` · `src/pages/product-detail/ProductDetailHeroSections.tsx:56` · `src/components/products/ProductSparkline.tsx:104` (151 usos em 44 arquivos (10 px: 89; 11 px: 34; 9 px: 27; 11,5 px: 1); maior concentração: KitComponentCard.tsx 21, ProductDetailHeroSections.tsx 11, ProductSparkline.tsx 9.)
* Mudança: text-[9px], text-[10px], text-[11px] e text-[11.5px] → text-xs (12/16). Quando a classe vier em par responsivo (ex.: "text-[10px] sm:text-xs"), deixar só "text-xs". Os selos \<Badge> (TechniqueCard:72, ProductTableView:193, SalesHistoryChart:150 e 153, ProductListItem:144 e StatsPopover:58) já saem da E086 com size="sm": só conferir que não sobrou h-4 e não devolver altura fixa. Linha que passar a quebrar recebe "truncate" + title com o texto inteiro, nunca letra menor. fontSize numérico de gráfico fica fora desta etapa.
* Arquivos: `src/pages/product-detail/ProductDetailHeroSections.tsx`, `src/components/products/VariantPickerDialog.tsx`, `src/components/products/customization/VariationSelector.tsx`, `src/components/products/customization/TechniqueCard.tsx`, `src/components/products/FutureStockModal.tsx`, `src/components/products/ProductTableView.tsx`, `src/components/products/ProductSparkline.tsx`, `src/components/products/PriceFreshnessBadge.tsx`, `src/components/products/RelatedProducts.tsx`, `src/components/products/ProductDimensions.tsx`, `src/components/products/VariantGridMatrix.tsx`, `src/components/products/SimilarProducts.tsx`, `src/components/products/ShareActions.tsx`, `src/components/products/ProductCardImage.tsx`, `src/components/products/KitComposition.tsx`, `src/components/products/SalesHistoryChart.tsx`, `src/components/products/RecentlyViewedPopover.tsx`, `src/components/products/ProductQuickActions.tsx`, `src/components/products/QuickAddToQuote.tsx`, `src/components/products/SingleVariantPicker.tsx`, `src/components/products/PriceFreshnessThresholdEditor.tsx`, `src/components/products/LayoutPopover.tsx`, `src/components/products/gallery/GalleryFullscreen.tsx`, `src/components/products/EnhancedProductCard.tsx`, `src/components/products/ProductVariations.tsx`, `src/components/products/ProductCard.tsx`, `src/components/products/share/WhatsAppPreview.tsx`, `src/components/products/share/ShareAllColorsDialog.tsx`, `src/components/products/SupplierComparisonCards.tsx`, `src/components/products/kit-composition/KitComponentCard.tsx`, `src/components/products/GenderBadge.tsx`, `src/components/products/NoveltyBadge.tsx`, `src/components/products/ProductListItem.tsx`, `src/components/products/SmartRecommendations.tsx`, `src/components/products/ProductIntelligence.tsx`, `src/components/products/ProductPersonalizationRules.tsx`, `src/components/products/ReplenishmentBadge.tsx`, `src/components/products/StatsPopover.tsx`, `src/components/products/PackagingBadge.tsx`, `src/components/products/inline-price/PriceTiersTable.tsx`, `src/components/products/PackagingModal.tsx`, `src/components/products/inline-price/QuantityCalculator.tsx`, `src/components/products/StockHistoryChart.tsx`, `src/components/products/gallery/GalleryColorVariations.tsx`
* Aceite: `rg -o --no-filename  -g '*.tsx' -g '*.ts' -e 'text-\[(6|7|8|9|10|10\.5|11|11\.5)px\]' src/components/products src/pages/product-detail | wc -l` → deve dar 0 (hoje dá 151)
* Impacto: M · Esforço: G · Risco: M
* Depende de: E086
* Status: [ ]

### E116 — Subir os textos menores que 12 px em Orçamentos

* Onda: 5 Telas das tarefas frequentes
* Tipo: Padronização
* Problema: Rótulos, selos e legendas de Orçamentos usam letra de 8 a 11 px em 39 arquivos, abaixo do mínimo de 12 px.
* Usuário percebe: Lista, quadro e edição de orçamento ficam legíveis sem aproximar o rosto da tela.
* Evidência: `src/components/quotes/QuoteKanbanBoard.tsx:274` · `src/components/quote/NegotiationMarkupCard.tsx:41` · `src/components/quotes/QuoteHistoryPanel.tsx:141` (133 usos em 39 arquivos (10 px: 88; 11 px: 22; 9 px: 18; 8 px: 5); maior concentração: QuoteKanbanBoard.tsx 12, NegotiationMarkupCard.tsx 11, QuoteHistoryPanel.tsx 10.)
* Mudança: text-[8px], text-[9px], text-[10px] e text-[11px] → text-xs (12/16); em par responsivo, deixar só "text-xs". Os selos \<Badge> com h-4 (NegotiationMarkupCard:41, QuoteVersionHistory:54 e 57, QuoteConsolidationPanel:162 e 201, QuoteVersionCompare:84, 192 e 193, QuoteSummary:63, QuoteHistoryPanel:168, QuoteCard:55 e QuoteKanbanBoard:400, 401, 403 e 408) já saem da E086 com size="sm": só conferir que não sobrou h-4 e não devolver altura fixa. Em QuotesStatusChips:53, que não é Badge, "h-[18px] min-w-[18px]" → "h-5 min-w-5". Linha que passar a quebrar recebe "truncate" + title, nunca letra menor.
* Arquivos: `src/components/quotes/QuoteAutoSave.tsx`, `src/components/quotes/QuoteOrderBadge.tsx`, `src/components/quotes/QuotesFunnelChart.tsx`, `src/components/quotes/QuoteConsolidationPanel.tsx`, `src/components/quotes/DraggableQuoteItems.tsx`, `src/components/quotes/QuoteVersionCompare.tsx`, `src/components/quotes/QuoteSignaturePad.tsx`, `src/components/quotes/TagManager.tsx`, `src/components/quotes/ItemsListEditor.tsx`, `src/components/quotes/QuoteTemplateSelector.tsx`, `src/components/quotes/QuoteViewedBadge.tsx`, `src/components/quotes/QuoteTemplateForm.tsx`, `src/components/quotes/QuoteTemplatesList.tsx`, `src/components/quotes/QuoteSummary.tsx`, `src/components/quotes/QuoteHistoryPanel.tsx`, `src/components/quotes/QuoteVersionHistory.tsx`, `src/components/quotes/QuoteAccessLogCard.tsx`, `src/components/quotes/QuoteCampaignField.tsx`, `src/components/quotes/SalesCoachCard.tsx`, `src/components/quotes/QuoteTotalsSummary.tsx`, `src/components/quotes/QuotesConfigurableList.tsx`, `src/components/quotes/QuotePersonalizationSelector.tsx`, `src/components/quotes/QuoteBuilderSummaryColumn.tsx`, `src/components/quotes/QuoteCard.tsx`, `src/components/quotes/QuoteBuilderProductSearch.tsx`, `src/components/quotes/QuoteKanbanBoard.tsx`, `src/components/quotes/QuoteRowQuickActions.tsx`, `src/components/quotes/QuoteStatusTimeline.tsx`, `src/components/quotes/QuoteValidityBanner.tsx`, `src/components/quotes/QuoteProductColorSelector.tsx`, `src/components/quotes/builder/CommercialConditions.tsx`, `src/components/quotes/company-contact/shared-types.tsx`, `src/components/quotes/company-contact/CompanySearchDropdown.tsx`, `src/components/quotes/QuoteListCellRenderer.tsx`, `src/components/quotes/QuoteTemplatePreview.tsx`, `src/components/quotes/QuotesStatusChips.tsx`, `src/components/quote/MarginInsightBadge.tsx`, `src/components/quote/NegotiationMarkupCard.tsx`, `src/pages/quotes/QuoteApprovalHistoryPage.tsx`
* Aceite: `rg -o --no-filename  -g '*.tsx' -g '*.ts' -e 'text-\[(6|7|8|9|10|10\.5|11|11\.5)px\]' src/components/quotes src/components/quote src/pages/quotes | wc -l` → deve dar 0 (hoje dá 133)
* Impacto: A · Esforço: G · Risco: M
* Depende de: E086
* Status: [ ]

### E117 — Subir os textos menores que 12 px nas páginas principais

* Onda: 5 Telas das tarefas frequentes
* Tipo: Padronização
* Problema: Rótulos e legendas das páginas principais usam letra de 9 a 11 px em 24 arquivos, abaixo do mínimo de 12 px.
* Usuário percebe: Catálogo, quadro de orçamentos e páginas enviadas ao cliente ficam legíveis sem aproximar o rosto da tela.
* Evidência: `src/pages/VerificationPage.tsx:137` · `src/pages/QAPage.tsx:157` · `src/pages/QuotesKanbanPage.tsx:243` (63 usos em 24 arquivos (10 px: 54; 11 px: 8; 9 px: 1); maior concentração: VerificationPage.tsx 7, QAPage.tsx 6, QuotesKanbanPage.tsx 5.)
* Mudança: text-[9px], text-[10px] e text-[11px] → text-xs (12/16); em par responsivo, deixar só "text-xs". O selo \<Badge> de SimuladorWizard:120 já sai da E086 com size="sm": só conferir que não sobrou h-4 e não devolver altura fixa. Linha que passar a quebrar recebe "truncate" + title, nunca letra menor.
* Arquivos: `src/pages/PublicCollectionPage.tsx`, `src/pages/NotificationsPage.tsx`, `src/pages/MockupGenerator.tsx`, `src/pages/VerificationPage.tsx`, `src/pages/SimuladorWizard.tsx`, `src/pages/FavoritesPage.tsx`, `src/pages/KitBuilderPage.tsx`, `src/pages/ProductMatchPage.tsx`, `src/pages/MagicUpPublicSharePage.tsx`, `src/pages/QuotesKanbanPage.tsx`, `src/pages/QuotesListPage.tsx`, `src/pages/GestorApprovalsPage.tsx`, `src/pages/PWAInstallPage.tsx`, `src/pages/QAPage.tsx`, `src/pages/ComparePage.tsx`, `src/pages/ClientComparatorPage.tsx`, `src/pages/PublicFavoriteListPage.tsx`, `src/pages/FiltersPage.tsx`, `src/pages/KitLibraryPage.tsx`, `src/pages/PriceSimulatorPage.tsx`, `src/pages/QuoteViewPage.tsx`, `src/pages/QuoteBuilderPage.tsx`, `src/pages/SellerCartsPage.tsx`, `src/pages/PublicComparisonPage.tsx`
* Aceite: `rg -o --no-filename --max-depth 1 -g '*.tsx' -g '*.ts' -e 'text-\[(6|7|8|9|10|10\.5|11|11\.5)px\]' src/pages | wc -l` → deve dar 0 (hoje dá 63)
* Impacto: M · Esforço: M · Risco: M
* Depende de: E086
* Status: [ ]

### E118 — Remover o espaçamento em dobro nas telas principais

* Onda: 5 Telas das tarefas frequentes
* Tipo: Padronização
* Problema: Cada página repete a largura e o recuo que o layout geral já aplica, somando 24 + 32 px de cada lado no computador e o espaço do menu inferior duas vezes no celular.
* Usuário percebe: O conteúdo começa alinhado com o caminho do topo, no mesmo lugar em todas as telas, e o vazio no fim da página some no celular.
* Evidência: `src/pages/CustomizableDashboard.tsx:294` · `src/pages/CollectionsPage.tsx:164` · `src/pages/OrdersPage.tsx:361` · `src/pages/RateLimitDashboardPage.tsx:77` (52 contêineres em 38 arquivos; os 52 têm recuo próprio. 3 deles (PermissionsPage:125, RolesPage:27, RolePermissionsPage:222) já saem com E001.)
* Mudança: Em cada contêiner de página: "max-w-[1920px]" → "max-w-page" e apagar todas as classes de recuo (`px-*`, `py-*`, `pb-*`, com sm:/md:/lg:/xl:). Fica "mx-auto w-full max-w-page" + o `space-y-*` e o animate-fade-in que a página já tem. SimuladorWizard:414 mantém min-h-[calc(100vh-8rem)] e SystemStatusPage:501 mantém min-h-screen e bg-background. Exceções: (1) folga da barra fixa do celular, somada ao pb-24 do layout: SellerCartsPage:130 "pb-20 sm:pb-24 md:pb-0", SimuladorWizard:414 "pb-20 lg:pb-0", QuoteViewPage:192 "pb-16 md:pb-0", no lugar das folgas maiores da E033 e da E016, que contavam com o recuo da página; em KitBuilderPage:739 o espaçador "h-20" fica como está; (2) blocos internos, que não são página: CustomizableDashboard:355 já foi acertado na E105 ("animate-fade-in space-y-6") e não muda; QuotesDashboardPage:315 fica só com "space-y-3 sm:space-y-4", e o CardContent de AdvancedPriceSearchPage:293 fica com "space-y-4"; (3) barras coladas com margem negativa: CommercialIntelligencePage:117 perde "xl:-mx-8" e "xl:px-8", SimuladorWizard:223 "-mx-4" → "-mx-3" e "px-4" → "px-3". Nas 3 páginas de permissões, se E001 já trocou o bloco, não mexer.
* Arquivos: `src/pages/CustomizableDashboard.tsx`, `src/pages/CollectionsPage.tsx`, `src/pages/OrdersPage.tsx`, `src/pages/RateLimitDashboardPage.tsx`, `src/pages/MockupGenerator.tsx`, `src/pages/PermissionsPage.tsx`, `src/pages/KitBuilderPage.tsx`, `src/pages/QuotesKanbanPage.tsx`, `src/pages/FavoritesPage.tsx`, `src/pages/RolePermissionsPage.tsx`, `src/pages/CollectionDetailPage.tsx`, `src/pages/PriceSimulatorPage.tsx`, `src/pages/EngravingRegistrationPage.tsx`, `src/pages/ComparePage.tsx`, `src/pages/OrderDetailPage.tsx`, `src/pages/CommercialIntelligencePage.tsx`, `src/pages/SystemStatusPage.tsx`, `src/pages/SimuladorWizard.tsx`, `src/pages/ClientComparatorPage.tsx`, `src/pages/TrendsPage.tsx`, `src/pages/ClientDetailPage.tsx`, `src/pages/BusinessIntelligencePage.tsx`, `src/pages/QuoteViewPage.tsx`, `src/pages/QuotesListPage.tsx`, `src/pages/ClientsPage.tsx`, `src/pages/SellerCartsPage.tsx`, `src/pages/MagicUp.tsx`, `src/pages/DropboxBrowserPage.tsx`, `src/pages/MockupHistoryPage.tsx`, `src/pages/RolesPage.tsx`, `src/pages/ReplenishmentsPage.tsx`, `src/pages/NoveltiesPage.tsx`, `src/pages/KitLibraryPage.tsx`, `src/pages/QuoteTemplatesPage.tsx`, `src/pages/QuoteBuilderPage.tsx`, `src/pages/StockDashboardPage.tsx`, `src/pages/AdvancedPriceSearchPage.tsx`, `src/pages/QuotesDashboardPage.tsx`
* Aceite: `rg -o --no-filename --max-depth 1 -e 'max-w-\[1920px\]' src/pages | wc -l` → 0 (hoje 52) e `rg -o --no-filename -g '*.tsx' --max-depth 1 'max-w-(page|\[1920px\])[^"\x60]*' src/pages | rg '(^| )(sm:|lg:|xl:)?p[xy]?-[0-9]' | wc -l` → 0 (hoje 52). A 1920 px o primeiro bloco começa a 24 px da borda do \<main>; a 375 px a barra de resumo do carrinho, do kit, do simulador e do orçamento não cobre o último bloco.
* Impacto: M · Esforço: M · Risco: M
* Depende de: E016, E033, E063, E105
* Status: [ ]

### E119 — Dar contraste aos rótulos e ícones apagados do menu lateral

* Onda: 5 Telas das tarefas frequentes
* Tipo: Correção
* Problema: Nome do portal, rótulos de grupo, setas e rodapé do menu usam a cor do texto a 30–60%, com contraste de 2,5:1 a 3,7:1.
* Usuário percebe: Rótulos, setas e rodapé do menu lateral ficam legíveis nos temas claro e escuro.
* Evidência: `src/components/layout/sidebar/SidebarBrandHeader.tsx:38` · `src/components/layout/sidebar/SidebarNavGroup.tsx:309` · `src/components/layout/sidebar/SidebarFooterHealth.tsx:58` · `src/components/layout/SidebarReorganized.tsx:543` (13 usos em 5 arquivos, presentes em todas as telas internas. Medido no navegador: 2,53:1 (/40) e 3,38:1 (/50) no claro; 3,68:1 (/40) no escuro.)
* Mudança: Nos 13 pontos, text-sidebar-foreground/30, /40, /50 e /60 → text-muted-foreground, mantendo o prefixo (hover:, group-hover:) quando houver. Resultado: 5,57:1 no menu claro e cerca de 10:1 no escuro, com a cor fixa já removida pela E008 e o cinza do claro escurecido pela E064. Os estados ativo e hover com a cor cheia do menu não mudam.
* Arquivos: `src/components/layout/sidebar/SidebarBrandHeader.tsx`, `src/components/layout/sidebar/SidebarNavGroup.tsx`, `src/components/layout/sidebar/SidebarFooterHealth.tsx`, `src/components/layout/SidebarReorganized.tsx`, `src/components/navigation/OrganizationSwitcher.tsx`
* Aceite: `rg -o --no-filename -g '*.tsx' -g '*.ts' 'text-sidebar-foreground/[3-6]0' src | wc -l` → 0 (hoje 13)
* Impacto: M · Esforço: P · Risco: B
* Depende de: E008, E064
* Status: [ ]

### E120 — Exibir centavos completos nos valores de pedido e verba Sicoob

* Onda: 5 Telas das tarefas frequentes
* Tipo: Correção
* Problema: Detalhe do pedido, quadro, rateio, inclusão de item e dossiê escrevem "R$ " + número sem casas fixas, e o valor perde um ou os dois centavos.
* Usuário percebe: Todos os valores do pedido aparecem com duas casas: "R$ 11.840,50", e não "R$ 11.840,5".
* Evidência: `src/pages/sicoob/orders/OrderDetailPage.tsx:341` · `src/pages/sicoob/orders/OrderDetailPage.tsx:356` · `src/pages/sicoob/orders/OrdersKanbanPage.tsx:513` · `src/components/sicoob/orders/OrderCostCenterAllocation.tsx:147` · `src/components/sicoob/orders/OrderBudgetIntelligence.tsx:160` · `src/utils/sicoob/orderDossierExport.ts:74` · `src/components/sicoob/orders/OrderAddItemDialog.tsx:66` (18 linhas em 6 arquivos do fluxo de pedido Sicoob (OrderDetailPage 11, OrderBudgetIntelligence 2, OrderCostCenterAllocation 2, OrdersKanbanPage 1, OrderAddItemDialog 1, dossiê 1).) — NÃO VERIFICADO VISUALMENTE
* Mudança: Nos 6 arquivos, importar formatCurrency de "@/lib/format" e trocar "R$ {x.toLocaleString('pt-BR')}" por "{formatCurrency(x)}" e, em texto montado, "R$ ${x.toLocaleString("pt-BR")}" por "${formatCurrency(x)}", apagando o "R$ " escrito à mão. Em OrderDetailPage:50, se formatOrderCurrency ainda existir (E073 também a remove), apagar e usar formatCurrency nos seus usos. Os cartões-resumo de OrdersPage:253, sem centavos de propósito, não mudam.
* Arquivos: `src/pages/sicoob/orders/OrderDetailPage.tsx`, `src/pages/sicoob/orders/OrdersKanbanPage.tsx`, `src/components/sicoob/orders/OrderCostCenterAllocation.tsx`, `src/components/sicoob/orders/OrderBudgetIntelligence.tsx`, `src/utils/sicoob/orderDossierExport.ts`, `src/components/sicoob/orders/OrderAddItemDialog.tsx`
* Aceite: Rodar na raiz do repo: `rg --no-ignore -n 'R\$ ?(\{|\$\{)[^}]*toLocaleString\(.pt-BR.\)' src/pages/sicoob/orders src/components/sicoob/orders src/utils/sicoob/orderDossierExport.ts -g '!*.test.*' -g '!*.spec.*' | wc -l` → esperado 0. Medido hoje: 18 (reprova).
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E121 — Trocar o nome técnico do campo pelo rótulo em "Campos pendentes"

* Onda: 5 Telas das tarefas frequentes
* Tipo: Correção
* Problema: O resumo do Novo Orçamento lista o que falta com o nome interno do campo, embora o dicionário de rótulos já exista.
* Usuário percebe: A vendedora lê "Falta preencher: Prazo de pagamento, Prazo de entrega" em vez de "prazo_pagamento, prazo_entrega".
* Evidência: `src/components/quotes/QuoteBuilderSummaryColumn.tsx:286` · `src/lib/validations/quoteSchema.ts:89` · `src/hooks/useQuoteBuilderState.ts:202` (7 campos com rótulo pronto; 1 ponto que mostra o nome interno; 4 rótulos com maiúscula em cada palavra.) — NÃO VERIFICADO VISUALMENTE
* Mudança: QuoteBuilderSummaryColumn:286: importar QUOTE_FIELD_LABELS de "@/lib/validations" e trocar "Campos pendentes: {p.validationErrors.join(", ")}" por "Falta preencher: {p.validationErrors.map((campo) => QUOTE_FIELD_LABELS[campo] ?? campo).join(", ")}". quoteSchema.ts:86-94: "Prazo de Pagamento" → "Prazo de pagamento"; "Prazo de Entrega" → "Prazo de entrega"; "Valor do Frete" → "Valor do frete"; "Itens do Orçamento" → "Itens do orçamento".
* Arquivos: `src/components/quotes/QuoteBuilderSummaryColumn.tsx`, `src/lib/validations/quoteSchema.ts`
* Aceite: `rg -n 'validationErrors\.join|Campos pendentes' src/components/quotes/QuoteBuilderSummaryColumn.tsx | wc -l` → 0 (hoje 1) e `rg -o 'Prazo de Pagamento|Prazo de Entrega|Valor do Frete|Itens do Orçamento' src/lib/validations/quoteSchema.ts | wc -l` → 0 (hoje 4). Em /orcamentos/novo vazio, o aviso não contém "_".
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E122 — Dar o mesmo nome à situação do orçamento em todas as telas

* Onda: 5 Telas das tarefas frequentes
* Tipo: Correção
* Problema: A mesma situação do orçamento tem nomes diferentes conforme a tela: "Em análise" na lista e "Enviado" no painel, "Oficializado" e "Convertido", "Recusado" e "Rejeitado".
* Usuário percebe: O orçamento aparece com a mesma situação na lista, no quadro, no painel, no histórico e na tela do orçamento.
* Evidência: `src/lib/quote-status-config.ts:36` · `src/lib/quote-status-config.ts:143` · `src/components/dashboard/MyRecentQuotesWidget.tsx:31` · `src/components/dashboard/MyRecentQuotesWidget.tsx:36` · `src/hooks/useQuoteHistory.ts:154` · `src/components/quotes/QuoteVersionCompare.tsx:128` · `src/components/quotes/QuoteStatusTimeline.tsx:18` · `src/components/quotes/QuoteStatusTimeline.tsx:53` (23 linhas com nome divergente ou dicionário próprio em 13 arquivos; 5 situações com 2 nomes (pending, sent, rejected, rejected_singular, converted).) — NÃO VERIFICADO VISUALMENTE
* Mudança: Fonte única: getQuoteStatusLabel, que já existe em src/lib/quote-status-config.ts. Nomes que ficam: Rascunho, Enviado (pending), Em análise (sent), Aprovado, Recusado, Expirado, Oficializado (converted) e os de alçada como estão, menos rejected_singular: "Reprovado Singular" → "Recusado Singular" em quote-status-config.ts:74. (1) Apagar os dicionários de MyRecentQuotesWidget, useQuoteHistory, QuoteVersionCompare e quoteHelpers (este sem uso) e chamar getQuoteStatusLabel(status); no widget, o filtro mantém as mesmas 7 situações, com o nome vindo da função. (2) QuoteStatusTimeline: rótulos de pending_approval, pending_singular_approval, pending, sent, rejected e expired vindos de getQuoteStatusLabel; os rótulos finais que a E020 criou (Aprovado, Visualizado, Oficializado) ficam. A etapa "Enviando" só é desenhada durante o envio (isSyncing), para não aparecer depois de "Enviado". (3) QuoteNextActionBanner: "Enviado ao Cliente" → "Em análise pelo cliente"; "Orçamento Reprovado" → "Orçamento recusado". (4) QuoteApprovalLinkCard:33 e 45: "Rejeitado" → "Recusado". (5) QuoteConvertToOrder:62: "Convertido" → "Oficializado". (6) Legenda de QuotesKanbanPage: "Pendente:" → "Enviado:" e "Enviado: Proposta em análise pelo cliente" → "Em análise: Proposta com o cliente". (7) QuotesDashboardPage:279: "Rejeitados" → "Recusados". (8) Tela pública QuoteApprovalCard: pending, sent e viewed → "Aguardando resposta", o texto que active já usa. (9) QuoteApprovalHistoryPage:31: "Reprovado" → "Recusado". Registros antigos do histórico guardam o texto gravado e não mudam.
* Arquivos: `src/components/dashboard/MyRecentQuotesWidget.tsx`, `src/hooks/useQuoteHistory.ts`, `src/components/quotes/QuoteVersionCompare.tsx`, `src/components/quotes/QuoteApprovalCard.tsx`, `src/components/quotes/QuoteStatusTimeline.tsx`, `src/components/quotes/QuoteNextActionBanner.tsx`, `src/components/quotes/QuoteApprovalLinkCard.tsx`, `src/components/quotes/QuoteConvertToOrder.tsx`, `src/pages/QuotesKanbanPage.tsx`, `src/pages/QuotesDashboardPage.tsx`, `src/hooks/quotes/quoteHelpers.ts`, `src/lib/quote-status-config.ts`, `src/pages/quotes/QuoteApprovalHistoryPage.tsx`
* Aceite: `rg -n 'sent: .Enviado|pending: .Pendente|Rejeitado|"Convertido"|label: "(Enviado|Pendente)"|Enviado ao Cliente|Orçamento Reprovado|Pendente: Aguard|Enviado: Prop|const STATUS_LABELS' src/components/dashboard/MyRecentQuotesWidget.tsx src/hooks/useQuoteHistory.ts src/components/quotes/QuoteVersionCompare.tsx src/components/quotes/QuoteApprovalCard.tsx src/components/quotes/QuoteStatusTimeline.tsx src/components/quotes/QuoteNextActionBanner.tsx src/components/quotes/QuoteApprovalLinkCard.tsx src/components/quotes/QuoteConvertToOrder.tsx src/pages/QuotesKanbanPage.tsx src/pages/QuotesDashboardPage.tsx src/hooks/quotes/quoteHelpers.ts | wc -l` → 0 (hoje 21); `rg -n 'Reprovado' src/lib/quote-status-config.ts src/pages/quotes/QuoteApprovalHistoryPage.tsx | wc -l` → 0 (hoje 2); em /orcamentos/:id fora do envio, a linha do tempo não mostra "Enviando".
* Impacto: A · Esforço: M · Risco: M
* Depende de: E020
* Status: [ ]

### E123 — Trocar "Salvar" e "Salvar Alterações" por "Salvar orçamento" e "Salvar como rascunho"

* Onda: 5 Telas das tarefas frequentes
* Tipo: Correção
* Problema: Na edição, "Salvar" envia o orçamento e "Salvar Alterações", logo abaixo, devolve a rascunho: dois nomes quase iguais para efeitos opostos.
* Usuário percebe: A pessoa sabe, antes de clicar, qual botão conclui o orçamento e qual o deixa como rascunho.
* Evidência: `src/components/quotes/QuoteBuilderSummaryColumn.tsx:271` · `src/components/quotes/QuoteBuilderSummaryColumn.tsx:290` (2 botões empilhados a 60 px um do outro (y 1463 e 1523 a 1366 px); 2 linhas de texto.)
* Mudança: QuoteBuilderSummaryColumn:271: props.isEditMode ? "Salvar" : "Criar" → props.isEditMode ? "Salvar orçamento" : "Criar orçamento". Linha 290: {p.isEditMode ? "Salvar Alterações" : "Salvar Rascunho"} → "Salvar como rascunho", nos dois modos. Os rótulos de aprovação ("Solicitar Aprovação", "Enviar p/ Aprovação Singular") e o que cada botão grava não mudam.
* Arquivos: `src/components/quotes/QuoteBuilderSummaryColumn.tsx`
* Aceite: `rg -n '"Salvar Alterações"|"Salvar Rascunho"|\? "Salvar" :' src/components/quotes/QuoteBuilderSummaryColumn.tsx | wc -l` → 0 (hoje 2)
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

# Onda 6 — Demais telas (1)

### E124 — Usar uma só tela de "link indisponível" em todas as páginas enviadas ao cliente

* Onda: 6 Demais telas
* Tipo: Padronização
* Problema: Cada página enviada ao cliente desenha à mão o aviso de link inválido, com ícone, título e posição diferentes, e nenhuma mostra a marca.
* Usuário percebe: Todo link vencido mostra a mesma tela, com a marca Sicoob e o que fazer em seguida.
* Evidência: `src/pages/QuoteApprovalPage.tsx:37` · `src/pages/PublicCollectionPage.tsx:325` · `src/pages/PublicComparisonPage.tsx:301` · `src/pages/PublicFavoriteListPage.tsx:277` · `src/pages/PublicKitViewPage.tsx:103` · `src/pages/PublicDossierPage.tsx:73` · `src/pages/MagicUpPublicSharePage.tsx:229` · `src/pages/VerificationPage.tsx:87` (9 páginas; 4 tamanhos de título (24, 20, 18 e 16 px) e uma sem título; ícones de 64, 56 e 48 px; no orçamento, a frase ocupa o topo e o resto da tela fica vazio.)
* Mudança: Criar src/components/common/PublicLinkState.tsx com props titulo, descricao, icone (padrão Link2Off do lucide-react) e acao opcional { rotulo, onClick }. Desenho: \<main role="alert" className="flex min-h-screen items-center justify-center bg-background p-6"> com bloco "w-full max-w-md space-y-4 text-center"; logo /brand/sicoob-logo.png em h-6 dentro de placa "mx-auto w-fit rounded-lg bg-sicoob-green-dark px-4 py-3" (a logo tem letras brancas; é o #003641 da marca); ícone "mx-auto h-12 w-12 text-muted-foreground"; h1 "font-display text-2xl font-bold leading-8"; frase "text-sm text-muted-foreground"; Button variant="outline". Não usar Link do roteador. Trocar: QuoteApprovalPage com erro → "Não foi possível abrir o orçamento" / "Não foi possível consultar o orçamento. Tente novamente em instantes." / "Tentar novamente" chamando refetch; QuoteApprovalPage sem orçamento → "Link inválido ou expirado" / "Peça um novo link a quem enviou o orçamento."; PublicCollectionPage e PublicComparisonPage → "Link indisponível" / {error} / "Ir para o início"; PublicFavoriteListPage, 3 estados, com os títulos e frases de hoje e "Tentar novamente" só no de falha; PublicKitViewPage (KitError) e MagicUpPublicSharePage (PublicShareState) → "Link indisponível" / {error}; PublicDossierPage → "Link inválido ou expirado" / "Peça um novo link a quem enviou.", sem o erro técnico; VerificationPage → "Falha na verificação" / {error} / "Ir para a página inicial"; ResetPassword, só o caso de erro, com os textos de hoje e "Voltar ao login" (o cartão de sucesso fica). Apagar KitError e PublicShareState.
* Arquivos: `src/components/common/PublicLinkState.tsx`, `src/pages/MagicUpPublicSharePage.tsx`, `src/pages/PublicCollectionPage.tsx`, `src/pages/PublicComparisonPage.tsx`, `src/pages/PublicDossierPage.tsx`, `src/pages/PublicFavoriteListPage.tsx`, `src/pages/PublicKitViewPage.tsx`, `src/pages/QuoteApprovalPage.tsx`, `src/pages/ResetPassword.tsx`, `src/pages/VerificationPage.tsx`
* Aceite: `rg -l 'PublicLinkState' src/pages -g '*.tsx' | wc -l` → 9 (hoje 0) e `rg -o 'min-h-\[60vh\]' src/pages/MagicUpPublicSharePage.tsx | wc -l` → 0 (hoje 1).
* Impacto: M · Esforço: M · Risco: B
* Depende de: —
* Status: [ ]

# Onda 7 — Estados e retorno (12)

Impacto A desta onda, para fazer primeiro (respeitando as dependências): E132, E125, E130, E131, E133, E135, E136.

### E125 — Avisar quando a carteira de verba não carregou, em vez de mostrar R$ 0,00

* Onda: 7 Estados e retorno
* Tipo: Correção
* Problema: A tela não distingue carregando, erro e vazio: enquanto carrega ou quando falha, o saldo aparece R$ 0,00 e o histórico diz que não há solicitações.
* Usuário percebe: O posto vê que a verba está carregando ou não carregou, em vez de achar que está sem saldo.
* Evidência: `src/pages/sicoob/PAWalletPage.tsx:326` · `src/pages/sicoob/PAWalletPage.tsx:345` · `src/pages/sicoob/PAWalletPage.tsx:145` (2 de 2 consultas da tela sem estado de carregamento nem de erro.)
* Mudança: PAWalletPage: ler isLoading, isError e refetch das duas consultas. Verba carregando → BudgetKpis mostra Skeleton "h-8 w-32" no lugar dos 3 valores grandes, um Skeleton "mt-1 h-9 w-48" no lugar das duas linhas de apoio do cartão "Consumido" (percentual e reservado/empenhado) e BudgetStatus vira um Skeleton "h-48 w-full". Verba com erro → no lugar de BudgetKpis, \<ErrorState titulo="Não foi possível carregar a verba" descricao="Verifique a conexão e tente de novo." onRetry={() => void refetch()} />, e a aba "Status da Verba" mostra só \<p className="text-sm text-muted-foreground">Disponível quando a verba carregar.\</p>, sem o botão "Aumento de Limite". Histórico carregando → 3 Skeleton "h-16"; com erro → ErrorState titulo="Não foi possível carregar o histórico" com a mesma descrição e onRetry; a frase "Nenhuma solicitação realizada até o momento." só com a lista carregada e vazia.
* Arquivos: `src/pages/sicoob/PAWalletPage.tsx`
* Aceite: `rg -o 'isError' src/pages/sicoob/PAWalletPage.tsx | wc -l` → 2 ou mais (hoje 0) e `rg -o '<ErrorState' src/pages/sicoob/PAWalletPage.tsx | wc -l` → 2 (hoje 0). Em /pa/verba, com a consulta da verba atrasada ou falhando, nenhum "R$ 0,00" nem "0.0%" aparece; na falha, o bloco de erro surge depois das tentativas automáticas (alguns segundos) e, com a verba carregada, os 3 valores e o botão "Aumento de Limite" aparecem.
* Impacto: A · Esforço: M · Risco: B
* Depende de: E080
* Status: [ ]

### E126 — Separar "não carregou" de "nenhum pedido" na lista de pedidos Sicoob

* Onda: 7 Estados e retorno
* Tipo: Correção
* Problema: Quando a consulta falha, a lista mostra "Nenhum pedido corresponde aos filtros", mesmo sem filtro ligado, e os indicadores caem para zero.
* Usuário percebe: Com a rede ruim, a tela avisa que não carregou e oferece tentar de novo, em vez de dizer que não há pedidos.
* Evidência: `src/pages/sicoob/orders/OrdersPage.tsx:142` · `src/pages/sicoob/orders/OrdersPage.tsx:317` · `src/pages/sicoob/orders/OrdersPage.tsx:202` (4 de 4 consultas da tela sem leitura de erro; 1 texto de vazio para 3 casos diferentes.) — NÃO VERIFICADO VISUALMENTE
* Mudança: useOrdersData (142): ler também isError e refetch e devolvê-los. OrdersGrid, depois do carregando: se data.isError e não há pedidos → \<ErrorState titulo="Não foi possível carregar os pedidos" descricao="Verifique a conexão e tente de novo." onRetry={() => void data.refetch()} />. Vazio com filters.activeCount > 0 ou filters.searchTerm preenchido → o OrderEmptyState de hoje, com "Limpar filtros". Vazio sem filtro → \<OrderEmptyState title="Nenhum pedido ainda" description="Os pedidos feitos aparecem aqui." actionLabel="Ver catálogo" />. StatsGrid: com stats null, os 4 indicadores mostram "—" em vez de 0 (CriticalSlaCard passa a aceitar count null, sem cor de alerta e sem frase de situação) e EMPTY_STATS é apagado.
* Arquivos: `src/pages/sicoob/orders/OrdersPage.tsx`
* Aceite: `rg -o 'isError' src/pages/sicoob/orders/OrdersPage.tsx | wc -l` → 2 ou mais (hoje 0) e `rg -o 'EMPTY_STATS' src/pages/sicoob/orders/OrdersPage.tsx | wc -l` → 0 (hoje 2)
* Impacto: M · Esforço: M · Risco: B
* Depende de: E080
* Status: [ ]

### E127 — Mostrar carregando, não encontrado e erro no detalhe do pedido Sicoob

* Onda: 7 Estados e retorno
* Tipo: Correção
* Problema: Se o pedido não existe, foi negado ou a consulta falha, a página fica em branco; carregando é só uma frase centralizada.
* Usuário percebe: Abrir um link antigo ou sem acesso explica o que houve e oferece um caminho, em vez de uma página em branco.
* Evidência: `src/pages/sicoob/orders/OrderDetailPage.tsx:382` · `src/pages/sicoob/orders/OrderDetailPage.tsx:383` · `src/services/sicoob/orderService.ts:183` (1 retorno vazio e 1 carregando em texto na página.) — NÃO VERIFICADO VISUALMENTE
* Mudança: OrderDetailPage:382-383, nesta ordem: (1) carregando → \<div className="space-y-6"> com Skeleton "h-10 w-64" e grade "grid grid-cols-1 gap-6 lg:grid-cols-3" com 2 Skeleton: "h-96 lg:col-span-2" e "h-96", as duas colunas que a E108 deixou; (2) não encontrado, quando o código do erro de orderQuery é "PGRST116" ou "22P02", ou quando não há erro nem pedido → \<OrderEmptyState title="Pedido não encontrado" description="Ele pode ter sido removido ou você não tem acesso a ele." actionLabel="Voltar aos pedidos" onAction={() => controller.navigate("/sicoob/pedidos")} />; (3) sem pedido e com qualquer outro erro → \<ErrorState titulo="Não foi possível carregar o pedido" descricao="Verifique a conexão e tente de novo." onRetry={() => void controller.resources.orderQuery.refetch()} />.
* Arquivos: `src/pages/sicoob/orders/OrderDetailPage.tsx`
* Aceite: `rg -o 'if \(!controller\.order\) return null|Carregando detalhes do pedido' src/pages/sicoob/orders/OrderDetailPage.tsx | wc -l` → 0 (hoje 2). Abrir /sicoob/pedidos/ com um código inexistente mostra "Pedido não encontrado" e o botão.
* Impacto: M · Esforço: M · Risco: B
* Depende de: E080, E108
* Status: [ ]

### E128 — Avisar falha de carga na fila de aprovações do gestor

* Onda: 7 Estados e retorno
* Tipo: Correção
* Problema: Quando a consulta falha, o teste de lista vazia não casa e a tela mostra só o cabeçalho da tabela.
* Usuário percebe: O gestor sabe que a fila não carregou e pode tentar de novo, em vez de ver uma tabela sem linhas.
* Evidência: `src/pages/sicoob/GestorApprovalsPage.tsx:156` · `src/pages/sicoob/GestorApprovalsPage.tsx:258` (1 de 1 consulta da página sem leitura de erro) — NÃO VERIFICADO VISUALMENTE
* Mudança: GestorApprovalsPage:156: ler também isError e refetch. Entre o carregando e o vazio (linha 258), inserir: isError && !approvals → \<ErrorState titulo="Não foi possível carregar as aprovações" descricao="Verifique a conexão e tente de novo." onRetry={() => void refetch()} />.
* Arquivos: `src/pages/sicoob/GestorApprovalsPage.tsx`
* Aceite: `rg -o 'isError' src/pages/sicoob/GestorApprovalsPage.tsx | wc -l` → 2 ou mais (hoje 0)
* Impacto: M · Esforço: P · Risco: B
* Depende de: E080
* Status: [ ]

### E129 — Trocar as 4 caixas do navegador por diálogos do portal, com motivo obrigatório na recusa

* Onda: 7 Estados e retorno
* Tipo: Correção
* Problema: Rejeitar pedido, criar kit, salvar visão e remover curadoria abrem a caixa cinza do navegador, e a rejeição com motivo vazio não faz nada nem avisa.
* Usuário percebe: As quatro ações abrem uma janela do próprio portal, e o gestor vê que precisa escrever o motivo antes de recusar.
* Evidência: `src/pages/sicoob/GestorApprovalsPage.tsx:204` · `src/components/quotes/QuoteBuilderSummaryColumn.tsx:199` · `src/components/quotes/QuoteConsolidationPanel.tsx:490` · `src/pages/admin/AdminRecomendacoesRamoPage.tsx:254` · `src/pages/sicoob/orders/OrderDetailPage.tsx:117` · `e2e/routes/sicoob/fluxos-por-papel.spec.ts:70` · `src/pages/sicoob/orders/OrderDetailPage.tsx:249` (4 caixas nativas em 4 arquivos (3 prompt e 1 window.confirm).) — NÃO VERIFICADO VISUALMENTE
* Mudança: (1) GestorApprovalsPage: estados recusando: { id, orderId, delegated, pa } | null e motivo; handleReject só abre a janela (pa = approvalRowLabel(req)). \<OrderActionDialog isOpen={recusando !== null} onOpenChange={fechar} title={`Recusar pedido de ${pa}`} description={"Informe o motivo para o posto corrigir o pedido." + (delegated ? " A decisão usará autoridade temporariamente delegada." : "")} placeholder="Motivo da recusa (mínimo 10 caracteres)" confirmLabel="Recusar pedido" confirmVariant="destructive" requireSignature={false} value={motivo} onValueChange={setMotivo} onConfirm={() => rejectMutation.mutate({ id, orderId, reason: motivo.trim() })} confirmDisabled={motivo.trim().length < 10 || rejectMutation.isPending} />; fechar e limpar o motivo só no onSuccess. Texto visível nesta página e em orders/OrderDetailPage (124, 128, 244 e 249), que usa a mesma janela: "rejeitar/rejeitado/rejeição" → "recusar/recusado/recusa"; "Confirmar Rejeição" → "Recusar pedido"; aria-label "Rejeitar solicitação" → "Recusar solicitação", com o teste e2e que procura esse nome. (2) QuoteBuilderSummaryColumn:199: "Criar Kit" abre Dialog com DialogTitle "Criar kit", Label + Input "Nome do kit" e botão "Criar kit", desativado com o campo vazio, que chama onGroupItems. (3) QuoteConsolidationPanel:490: save passa a receber o nome; o item "Salvar Atual como..." abre Dialog com título "Salvar visão", Label + Input "Nome da visão" e botão "Salvar visão", desativado com o campo vazio. O Dialog fica fora do DropdownMenu. (4) AdminRecomendacoesRamoPage:254: onRemove vira async e usa if (!(await askConfirm({ title: `Remover a curadoria de "${rec.ramo}"?`, description: "O BI volta a usar o padrão para este setor.", confirmLabel: "Remover", variant: "destructive" }))) return.
* Arquivos: `src/pages/sicoob/GestorApprovalsPage.tsx`, `src/components/quotes/QuoteBuilderSummaryColumn.tsx`, `src/components/quotes/QuoteConsolidationPanel.tsx`, `src/pages/admin/AdminRecomendacoesRamoPage.tsx`, `src/pages/sicoob/orders/OrderDetailPage.tsx`, `e2e/routes/sicoob/fluxos-por-papel.spec.ts`
* Aceite: `rg -n --pcre2 '(window\.confirm|[^.\w]prompt)\(\s*[\x60"\x27]' src -g '*.tsx' -g '!**/*.test.*' | wc -l` → 0 (hoje 4); `rg -n -i 'rejei[tç]' src/pages/sicoob/GestorApprovalsPage.tsx src/pages/sicoob/orders/OrderDetailPage.tsx | wc -l` → 0 (hoje 8)
* Impacto: M · Esforço: M · Risco: B
* Depende de: —
* Status: [ ]

### E130 — Avisar quando uma alteração no carrinho não foi gravada

* Onda: 7 Estados e retorno
* Tipo: Correção
* Problema: Dez das doze gravações do carrinho não tratam falha e não existe aviso geral, então a alteração se perde em silêncio.
* Usuário percebe: Se a quantidade, a observação ou o produto não forem gravados, a pessoa é avisada na hora e pode tentar de novo.
* Evidência: `src/hooks/useSellerCarts.ts:162` · `src/hooks/useSellerCarts.ts:219` · `src/contexts/SellerCartContext.tsx:118` · `src/hooks/useSellerCarts.ts:252` (10 de 12 gravações do arquivo sem aviso de falha.) — NÃO VERIFICADO VISUALMENTE
* Mudança: Em useSellerCarts.ts, acrescentar a cada gravação onError: () => toast.error(TÍTULO, { description: "Verifique a conexão e tente de novo." }), com o TÍTULO: deleteCart "Não foi possível excluir o carrinho"; addItem "Não foi possível adicionar o produto"; removeItem "Não foi possível remover o produto"; updateItemQuantity "Não foi possível mudar a quantidade"; updateItemNotes "Não foi possível salvar a observação"; updateItemSortOrder "Não foi possível reordenar os produtos"; updateCartNotes "Não foi possível salvar as notas do carrinho"; updateCartStatus "Não foi possível mudar a situação do carrinho"; moveItemToCart "Não foi possível mover o produto"; duplicateItemToCart "Não foi possível duplicar o produto". Em updateItemSortOrder: const resultados = await Promise.all(promises); const falha = resultados.find((r) => r.error); if (falha?.error) throw falha.error.
* Arquivos: `src/hooks/useSellerCarts.ts`
* Aceite: `rg -o 'onError' src/hooks/useSellerCarts.ts | wc -l` → 12 (hoje 2)
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E131 — Avisar quando o catálogo não carregou

* Onda: 7 Estados e retorno
* Tipo: Correção
* Problema: Quando a consulta principal falha, o catálogo mostra "Nenhum produto encontrado" e sugere limpar filtros.
* Usuário percebe: Se o catálogo não carregar, a tela diz isso e oferece tentar de novo, sem culpar os filtros.
* Evidência: `src/pages/filters/useFiltersPageState.ts:45` · `src/pages/FiltersPage.tsx:484` · `src/pages/FiltersPage.tsx:363` (1 consulta principal sem leitura de erro; 2 textos da tela afetados (vazio e contador).) — NÃO VERIFICADO VISUALMENTE
* Mudança: useFiltersPageState:45: ler também isError: isCatalogError e refetch: refetchCatalog e devolvê-los no retorno. FiltersPage, ProductsSection, entre o carregando e o vazio: se state.isCatalogError && state.realProducts.length === 0 → \<ErrorState titulo="Não foi possível carregar o catálogo" descricao="Verifique a conexão e tente de novo." onRetry={() => void state.refetchCatalog()} />. catalogCountLabel (209): na mesma condição, devolver "não carregado" em vez de "0 produtos".
* Arquivos: `src/pages/filters/useFiltersPageState.ts`, `src/pages/FiltersPage.tsx`
* Aceite: `rg -o 'isCatalogError' src/pages/FiltersPage.tsx | wc -l` → 2 (hoje 0)
* Impacto: A · Esforço: P · Risco: B
* Depende de: E080
* Status: [ ]

### E132 — Pedir confirmação antes de aprovar o orçamento do PA

* Onda: 7 Estados e retorno
* Tipo: Correção
* Problema: "Aprovar" grava a decisão no primeiro clique, a 8 px de "Reprovar", enquanto a fila de pedidos pede confirmação para a mesma decisão.
* Usuário percebe: Aprovar passa a exigir um segundo toque, com o número do orçamento na tela, e um toque errado deixa de virar decisão.
* Evidência: `src/components/quotes/QuoteSingularApprovalActions.tsx:71` · `src/components/quotes/QuoteSingularApprovalActions.tsx:45` (1 clique até gravar e 0 confirmações neste componente; a fila /gestor/aprovacoes já confirma (askConfirm em GestorApprovalsPage.tsx:192).)
* Mudança: Em QuoteSingularApprovalActions.tsx: (1) importar askConfirm de "@/stores/useConfirmDialogStore"; (2) passar quoteNumber para useApprovalActions, que hoje recebe só quoteId e onActionComplete; (3) trocar `const handleApprove = () => runStatus(...)` por `const handleApprove = async () => { if (!(await askConfirm({ title: quoteNumber ? `Aprovar o orçamento ${quoteNumber}?` : "Aprovar este orçamento?", description: "A aprovação fica registrada em seu nome.", confirmLabel: "Aprovar orçamento" }))) return; await runStatus("approved_singular", undefined, "Orçamento aprovado!"); };`. Ajustar e Reprovar não mudam: já abrem diálogo.
* Arquivos: `src/components/quotes/QuoteSingularApprovalActions.tsx`
* Aceite: `rg -c "askConfirm" src/components/quotes/QuoteSingularApprovalActions.tsx` → 2 (hoje 0); clicar em "Aprovar" abre a confirmação e "Cancelar" não grava nada.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E133 — Parar de mostrar a mensagem técnica do sistema nos avisos de erro

* Onda: 7 Estados e retorno
* Tipo: Correção
* Problema: Muitos avisos de erro mostram a mensagem crua do banco ou da rede, em inglês, que pode citar tabela e regra interna.
* Usuário percebe: O aviso de erro passa a dizer em português o que aconteceu e o que fazer, sem texto técnico em inglês.
* Evidência: `src/hooks/useFavoriteLists.ts:132` · `src/hooks/useFavoriteLists.ts:163` · `src/hooks/useFavoriteLists.ts:280` · `src/pages/admin/sicoob/tabs/CooperativasTab.tsx:91` · `src/lib/security/sanitize-error.ts:85` (220 avisos com error.message ou getErrorMessage em 116 arquivos, sem contar telas técnicas de conexões, telemetria e segurança. sanitizeError existe, mas devolve sempre a mesma frase genérica.) — NÃO VERIFICADO VISUALMENTE
* Mudança: Criar src/lib/user-error.ts com `mensagemDeErro(error: unknown): string`, que registra o erro original com logger.error (src/lib/logger) e devolve, nesta ordem: (1) navegador sem internet ou texto "Failed to fetch", "NetworkError", "Load failed" → "Verifique sua conexão e tente de novo."; (2) código 23505 ou "duplicate key" → "Já existe um cadastro igual."; (3) status 401/403, código 42501, "row-level security" ou "permission denied", quando a mensagem não for uma frase em português → "Seu acesso não permite esta ação. Fale com o gestor."; (4) mensagem que é frase em português escrita pelo app ou pelo banco, isto é, com espaço e sem nenhum destes termos: violates, JWT, PGRST, non-2xx, undefined, null value, column, relation, invalid input → a própria mensagem; (5) resto → "Tente de novo em alguns minutos.". Em cada aviso: toast.error(`Erro ao X: ${e.message}`) e toast.error("Erro ao X", …) com mensagem técnica → toast.error("Não foi possível X", { description: mensagemDeErro(e) }), o título que a E134 leva aos demais avisos; toast.error(e.message) → toast.error("Não foi possível concluir a ação", { description: mensagemDeErro(e) }). getErrorMessage dentro de aviso → mensagemDeErro. interpretarErroDeFuncao (src/lib/edge-function-error.ts) continua sendo usado antes, onde já é. Não mexer em src/components/admin/connections, src/components/admin/telemetry e pastas security. Fazer por área: favoritos e coleções, perfil, aprovações e pedidos, cadastros, resto.
* Arquivos: `src/lib/user-error.ts`, `src/hooks/useExternalCollections.ts`, `src/pages/MeuPerfilPage.tsx`, `src/hooks/useFavoriteLists.ts`, `src/hooks/tecnicas/useTecnicaMutations.ts`, `src/hooks/useRamoAtividadeFilho.ts`, `src/hooks/useRamoAtividade.ts`, `src/hooks/sicoob/useOrderIncidents.ts`, `src/hooks/useSicoobApprovals.ts`, `src/pages/sicoob/GestorConsolidatedOrdersPage.tsx`, `src/pages/sicoob/admin/CampaignsPage.tsx`, `src/pages/admin/sicoob/tabs/CooperativasTab.tsx`, `tests/lib/user-error.test.ts (novo)` e todo arquivo que o comando do Aceite listar trocando `--count-matches --no-filename` por `-l` e sem o trecho do awk (116 arquivos)
* Aceite: `rg -U --no-ignore --count-matches --no-filename 'toast(\.\w+)?\((?:[^;]{0,300}?)(\b(e|err|error)\??\.message\b|\bgetErrorMessage\()' src -g '!*.test.*' -g '!*.spec.*' -g '!**/admin/connections/**' -g '!**/admin/telemetry/**' -g '!**/security/**' | awk '{s+=$1} END{print s+0}'` → 0 (hoje 220); teste novo tests/lib/user-error.test.ts cobre os 5 casos.
* Impacto: A · Esforço: G · Risco: M
* Depende de: —
* Status: [ ]

### E134 — Dizer o que fazer quando dá erro

* Onda: 7 Estados e retorno
* Tipo: Padronização
* Problema: A maioria dos avisos de erro só diz "Erro ao salvar" ou "Erro ao remover", sem o próximo passo.
* Usuário percebe: Todo aviso de erro diz o que não foi feito e o próximo passo, e no carregamento traz o botão "Tentar novamente".
* Evidência: `src/pages/admin/AdminCooperativasPage.tsx:360` · `src/pages/admin/AdminCooperativasPage.tsx:372` · `src/pages/admin/AdminCooperativasPage.tsx:388` · `src/components/sicoob/CooperativaCeilingCard.tsx:83` (407 avisos começam com "Erro" ou "Falha", em 182 arquivos; 14 deles têm como título só "Erro". A E133 já troca o título dos que mostravam mensagem técnica; aqui ficam os restantes.) — NÃO VERIFICADO VISUALMENTE
* Mudança: Nos avisos que a E133 não tocou, título: "Erro ao {verbo} …" e "Falha ao {verbo} …" → "Não foi possível {verbo} …" (ex.: "Erro ao salvar cooperativa" → "Não foi possível salvar a cooperativa"). Título só "Erro" → "Não foi possível concluir a ação". Todo aviso que nasce de um erro capturado leva description: mensagemDeErro(e) (criada na E133). Em falha de carregamento com refetch na mesma função, acrescentar action: { label: "Tentar novamente", onClick: () => refetch() }. Avisos de validação de formulário mantêm o texto que já diz o que falta. Atualizar os testes que conferem o título antigo.
* Arquivos: `src/components/admin/personalization-manager/usePersonalizationManager.ts`, `src/components/admin/products/video-gallery/useProductVideoGallery.ts`, `src/components/admin/hooks/useGroupPersonalization.ts`, `src/hooks/quotes/useQuotes.ts`, `src/components/admin/products/image-gallery/useProductImageGallery.ts`, `src/hooks/admin/useAccessSecurity.ts`, `src/components/admin/users/useUserManagement.ts`, `src/pages/admin/AdminCMSPage.tsx`, `src/pages/admin/AdminVerbasPage.tsx`, `src/hooks/useExternalCollections.ts`, `src/components/admin/product-groups/useProductGroups.ts`, `src/components/admin/suppliers-manager/useSuppliersManager.ts`, `src/pages/admin/AdminCooperativasPage.tsx`, `src/components/sicoob/CooperativaCeilingCard.tsx`, `tests/hooks/useConnectionTester.test.tsx`, `tests/components/admin/security/ForceGlobalLogoutDialog.test.tsx` e todo arquivo que o comando do Aceite listar trocando `--count-matches --no-filename` por `-l` e sem o trecho do awk (182 antes da E133)
* Aceite: `` rg -U --no-ignore --count-matches --no-filename "toast(\.error)?\(\s*(\{\s*(variant: ['\"]destructive['\"],\s*)?title:\s*)?['\"\`](Erro|Falha)\b" src -g '!*.test.*' -g '!*.spec.*' | awk '{s+=$1} END{print s+0}' `` → 0 (hoje 407).
* Impacto: M · Esforço: G · Risco: M
* Depende de: E133
* Status: [ ]

### E135 — Pedir confirmação antes de aprovar vários pedidos de uma vez

* Onda: 7 Estados e retorno
* Tipo: Correção
* Problema: O botão de aprovar em lote da lista de pedidos Sicoob grava na hora, enquanto a fila do gestor confirma cada pedido.
* Usuário percebe: Antes de aprovar em lote, a pessoa vê quantos pedidos marcou e confirma; um toque errado não aprova nada.
* Evidência: `src/pages/sicoob/orders/OrdersPage.tsx:208` · `src/pages/sicoob/orders/OrdersPage.tsx:212` · `src/stores/useConfirmDialogStore.ts:3` (1 ação em lote sem confirmação) — NÃO VERIFICADO VISUALMENTE
* Mudança: Em useOrderSelection (OrdersPage.tsx), importar askConfirm de '@/stores/useConfirmDialogStore' e, em approve, entre o retorno de lista vazia e setIsBulkApproving(true), incluir `` const n = selectedOrderIds.length; if (!(await askConfirm({ title: n === 1 ? 'Aprovar 1 pedido?' : `Aprovar ${n} pedidos?`, description: 'A decisão vale para todos os pedidos marcados.', variant: 'warning', confirmLabel: 'Aprovar' }))) return; ``. O serviço, a seleção e os avisos de resultado não mudam.
* Arquivos: `src/pages/sicoob/orders/OrdersPage.tsx`
* Aceite: `rg -o 'askConfirm\(' src/pages/sicoob/orders/OrdersPage.tsx | wc -l` → 1 (hoje 0). Com 3 pedidos marcados, Aprovar abre a janela "Aprovar 3 pedidos?"; Cancelar não grava e mantém a seleção; confirmar grava uma vez.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E136 — Travar os botões de decisão do pedido enquanto a gravação corre

* Onda: 7 Estados e retorno
* Tipo: Correção
* Problema: Aprovar, Rejeitar, Solicitar e Escalar não mostram que estão gravando e aceitam um segundo toque.
* Usuário percebe: Ao decidir um pedido, o botão mostra que está gravando e a decisão não é enviada duas vezes.
* Evidência: `src/pages/sicoob/orders/OrderDetailPage.tsx:262` · `src/components/sicoob/orders/OrderActionDialog.tsx:27` · `src/pages/sicoob/orders/OrderDetailPage.tsx:72` (4 decisões sem estado de envio; os 3 isPending da página são de outras ações) — NÃO VERIFICADO VISUALMENTE
* Mudança: 1) OrderActionDialog: nova prop `loading?: boolean` (padrão false), repassada ao ActionFooter e ao Button de confirmar (a prop loading do Button vem da E094); Cancelar fica desabilitado e onOpenChange é ignorado enquanto loading. 2) OrderDetailPage: em useDetailDialogs, novo estado isRejecting/setIsRejecting, ligado antes de rejectOrderWithoutApproval e desligado no finally (esse caminho não usa mutation). 3) loading da janela de rejeitar = `resources.approval.rejectRequest.isPending || dialogs.isRejecting`; das janelas de solicitar e de escalar = `resources.approval.createRequest.isPending`; dos dois botões Aprovar (gestor e "Aprovar (Auto-Alçada)") = `resources.approval.approveRequest.isPending || resources.statusMutation.isPending`. Validações, textos e serviços não mudam.
* Arquivos: `src/pages/sicoob/orders/OrderDetailPage.tsx`, `src/components/sicoob/orders/OrderActionDialog.tsx`
* Aceite: `rg -c 'loading\?: boolean' src/components/sicoob/orders/OrderActionDialog.tsx` → 1 (hoje não acha nada) e `rg -o 'isPending' src/pages/sicoob/orders/OrderDetailPage.tsx | wc -l` → 7 ou mais (hoje 3). Com a resposta atrasada em 2 s, dois toques em Aprovar geram uma só chamada e o botão mostra o giro.
* Impacto: A · Esforço: M · Risco: B
* Depende de: E094
* Status: [ ]

# Onda 8 — Navegação e acessibilidade (8)

### E137 — Dar nome aos itens do menu recolhido

* Onda: 8 Navegação e acessibilidade
* Tipo: Correção
* Problema: Com o menu recolhido cada link mostra só o ícone; o rótulo está apenas na dica visual e o link fica sem nome.
* Usuário percebe: Com o menu recolhido, o leitor de tela anuncia "Pedidos", "Verbas dos PAs" e os demais nomes em vez de só "link".
* Evidência: `src/components/layout/sidebar/SidebarNavGroup.tsx:173` · `src/components/layout/sidebar/SidebarNavGroup.tsx:158` (64 de 75 controles do menu sem nome depois de clicar em "Recolher menu" (/orcamentos, 1366))
* Mudança: No link do LeafNavItem acrescentar `aria-label={context.collapsed ? item.label : undefined}`.
* Arquivos: `src/components/layout/sidebar/SidebarNavGroup.tsx`
* Aceite: Com o menu recolhido em /orcamentos, controles do \<aside> sem texto, aria-label ou title = 0 (hoje 64 de 75); `rg -N 'aria-label=\{context.collapsed' src/components/layout/sidebar/SidebarNavGroup.tsx | wc -l` → 1 (hoje 0)
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E138 — Marcar um único item ativo no menu

* Onda: 8 Navegação e acessibilidade
* Tipo: Correção
* Problema: O item pai continua marcado como ativo quando se está em um filho, porque a comparação é por começo de endereço e o NavLink ignora o parâmetro da URL.
* Usuário percebe: O menu destaca só a tela em que você está; "Painel Gestor" deixa de ficar aceso junto com "Metas de Vendas".
* Evidência: `src/lib/navigation/active-match.ts:20` · `src/components/layout/SidebarReorganized.tsx:95` · `src/components/layout/SidebarReorganized.tsx:158` · `src/components/layout/SidebarReorganized.tsx:378` · `src/components/layout/sidebar/SidebarNavGroup.tsx:155` (20 de 138 telas internas com 2 itens aria-current="page": 12 em `/gestor/*`, 3 em segurança, 2 em usuários, conexões/status, pedidos/kanban e orçamento novo.)
* Mudança: Em src/lib/navigation/active-match.ts criar `activeNavHref({ pathname, search }, hrefs: string[]): string | null`: se algum href com "?" tiver o mesmo caminho e a mesma busca da URL, devolve esse; senão, entre os href sem "?" que passam em isNavItemActive, devolve o mais longo; nenhum → null. SidebarReorganized calcula o valor uma vez, com useMemo, sobre todos os href de navGroups (itens e children, sem os vazios) e passa `activeHref` para SidebarNavGroup, que o põe no contexto. itemMatchesLocation passa a ser `item.href !== "" && item.href === activeHref`, também em useOpenSubMenus, e getAutoOpenGroups usa a mesma comparação. No LeafNavItem trocar `<NavLink to={item.href}` por `<Link to={item.href} aria-current={active ? "page" : undefined}`. /sicoob/pedidos/:id continua acendendo "Pedidos", porque é o único que casa.
* Arquivos: `src/lib/navigation/active-match.ts`, `src/components/layout/SidebarReorganized.tsx`, `src/components/layout/sidebar/SidebarNavGroup.tsx`, `tests/components/layout/SidebarNavGroup.test.tsx`
* Aceite: Em /gestor/metas e em /admin/usuarios?tab=discounts, `document.querySelectorAll('aside [aria-current=page]').length` = 1 (hoje 2 em /gestor/metas e em /admin/usuarios); `rg '<NavLink' src/components/layout/sidebar/SidebarNavGroup.tsx | wc -l` → 0 (hoje 1); em /sicoob/pedidos/:id o item Pedidos segue aceso.
* Impacto: M · Esforço: P · Risco: M
* Depende de: —
* Status: [ ]

### E139 — Abrir o grupo do menu quando a tela está em um subitem

* Onda: 8 Navegação e acessibilidade
* Tipo: Correção
* Problema: O cálculo de grupos abertos olha só o 1º nível; itens dentro de submenu (Verbas, CMS, Centrais…) deixam o grupo Admin fechado e nada aceso.
* Usuário percebe: Ao abrir "Verbas" ou "Campanhas", o menu já aparece aberto no lugar certo, sem precisar abrir grupo por grupo.
* Evidência: `src/components/layout/SidebarReorganized.tsx:712` · `src/components/layout/SidebarReorganized.tsx:375` · `src/components/layout/sidebar/SidebarNavGroup.tsx:299` (68 de 138 telas internas sem nenhum item aceso na carga; cerca de 40 delas existem no menu dentro de um submenu.)
* Mudança: SidebarReorganized.tsx:712: `group.items.some((item) => casa(item))` → `group.items.some((item) => casa(item) || item.children?.some((child) => casa(child)))`, onde casa é a comparação que a linha já usa para o item. SidebarNavGroup.tsx:299 (hasActiveItem) recebe a mesma troca. O submenu se abre sozinho porque useOpenSubMenus já olha os filhos.
* Arquivos: `src/components/layout/SidebarReorganized.tsx`, `src/components/layout/sidebar/SidebarNavGroup.tsx`
* Aceite: Ao carregar /admin/verbas, o botão do grupo Admin tem aria-expanded="true" e `document.querySelectorAll('aside [aria-current=page]').length` = 1 (hoje false e 0); `rg -c 'children\?\.some' src/components/layout/SidebarReorganized.tsx` → 1 (hoje 0).
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E140 — Remover a segunda seta de voltar ao lado do título das telas internas

* Onda: 8 Navegação e acessibilidade
* Tipo: Padronização
* Problema: Estas telas repetem ao lado do título a seta que já existe na barra de caminho, e várias levam a endereço fixo e apagam os filtros da lista.
* Usuário percebe: Fica uma seta só, que volta para a lista do jeito que você deixou, com filtro e busca.
* Evidência: `src/components/orders/detail/OrderDetailHeader.tsx:36` · `src/pages/OrderAuditPage.tsx:41` · `src/pages/QuoteBuilderPage.tsx:130` · `src/pages/QuotesKanbanPage.tsx:114` · `src/pages/QuotesDashboardPage.tsx:80` · `src/pages/ComparePage.tsx:170` · `src/pages/sicoob/GestorApprovalsPage.tsx:227` · `src/pages/sicoob/orders/OrderDetailPage.tsx:269` (15 telas: 14 arquivos com a seta escrita à mão e o KitBuilderHeader com BackButton. Em 4 delas a seta não tem nome para leitor de tela.)
* Mudança: Apagar o botão da seta, e o import de ArrowLeft, a prop onBack e o handler que ficarem sem uso, em: OrderDetailHeader:35-38, OrderAuditPage:41, QuoteViewPage:117, QuoteBuilderPage:130, QuotesKanbanPage:114, QuotesDashboardPage:80, ComparePage:170, GestorApprovalsPage:227, orders/OrderDetailPage:269, OrdersKanbanPage:365, ClientDetailHeader:23, ClientComparatorPage:52, AdminProductFormPage:265 e QARunDetailPage:65. No KitBuilderHeader apagar a linha 124 e o import de BackButton. Ficam: os botões "Voltar para Orçamentos" dos estados de erro de QuoteViewPage (63 e 67), a seta de QuoteTemplatesPage (fecha o editor) e o "Voltar" do rodapé da busca avançada. A seta da barra já volta no histórico, pergunta se há alteração não salva e, sem histórico, sobe um nível. A E096 já trocou o cabeçalho das telas de src/pages pelo PageHeader: nelas a linha citada mudou de lugar, e a seta que ficou ao lado do título sai do mesmo jeito.
* Arquivos: `src/components/orders/detail/OrderDetailHeader.tsx`, `src/pages/OrderAuditPage.tsx`, `src/pages/QuoteViewPage.tsx`, `src/pages/QuoteBuilderPage.tsx`, `src/pages/QuotesKanbanPage.tsx`, `src/pages/QuotesDashboardPage.tsx`, `src/pages/ComparePage.tsx`, `src/pages/sicoob/GestorApprovalsPage.tsx`, `src/pages/sicoob/orders/OrderDetailPage.tsx`, `src/pages/sicoob/orders/OrdersKanbanPage.tsx`, `src/components/clients/ClientDetailHeader.tsx`, `src/pages/ClientComparatorPage.tsx`, `src/components/kit-builder/KitBuilderHeader.tsx`, `src/pages/admin/AdminProductFormPage.tsx`, `src/pages/admin/qa/QARunDetailPage.tsx`
* Aceite: `rg -o --no-filename '<ArrowLeft className="h-[45] w-[45]( mr-1| text-sicoob-green)?" />' src/pages/QuoteViewPage.tsx src/pages/QuoteBuilderPage.tsx src/pages/QuotesKanbanPage.tsx src/pages/QuotesDashboardPage.tsx src/pages/ComparePage.tsx src/pages/OrderAuditPage.tsx src/pages/ClientComparatorPage.tsx src/pages/sicoob/GestorApprovalsPage.tsx src/pages/sicoob/orders/OrderDetailPage.tsx src/pages/sicoob/orders/OrdersKanbanPage.tsx src/components/orders/detail/OrderDetailHeader.tsx src/components/clients/ClientDetailHeader.tsx src/pages/admin/AdminProductFormPage.tsx src/pages/admin/qa/QARunDetailPage.tsx | wc -l` → 0 (hoje 14); `rg 'BackButton' src/components/kit-builder/KitBuilderHeader.tsx | wc -l` → 0 (hoje 2).
* Impacto: M · Esforço: M · Risco: M
* Depende de: E096
* Status: [ ]

### E141 — Usar os nomes do menu no caminho das telas

* Onda: 8 Navegação e acessibilidade
* Tipo: Padronização
* Problema: O caminho mostra o pedaço do endereço com inicial maiúscula quando a tela não está no mapa de nomes: "Meus-kits", "Pa", "Limites-desconto".
* Usuário percebe: O caminho no topo usa os mesmos nomes do menu, em português: "Limites de desconto" em vez de "Limites-desconto".
* Evidência: `src/components/common/PersistentBreadcrumbs.tsx:82` · `src/components/common/PersistentBreadcrumbs.tsx:21` · `src/components/common/BackButton.tsx:10` · `src/components/navigation/DynamicBreadcrumbs.tsx:15` (125 trechos de endereço internos sem nome no mapa (86 com nome no menu); 33 de 138 telas internas mostram um trecho com hífen; 4 cópias do mapa em arquivos .tsx.)
* Mudança: Criar src/lib/navigation/route-labels.ts exportando `routeLabel(pathname: string): string | null`, com um mapa único em que UUID e número viram ":id" antes da consulta. Conteúdo: os 28 nomes atuais de PersistentBreadcrumbs, corrigindo "/gestor/compras" para "Gestão de Compras", "/estoque" para "Estoque" e "/mockup-generator" para "Mockup"; o label de cada href sem "?" de navGroups, itens e children (exceto "/", que continua "Início", e "/admin/usuarios", que aparece duas vezes e fica "Usuários"); e, fora do menu: /clientes Clientes, /perfil Meu perfil, /notificacoes Notificações, /ajuda Ajuda, /instalar Instalar aplicativo, /meus-kits Meus kits, /carrinhos/novo Novo carrinho, /ferramentas/bi/comparar Comparar clientes, /orcamentos/dashboard Painel, /orcamentos/lista Lista, /orcamentos/kanban Funil, /orcamentos/templates Modelos, /orcamentos/historico-aprovacoes Histórico de alçadas, /orcamentos/:id/editar Editar, /orcamentos/:id/visualizar Visualizar, /pedidos/:id/auditoria Histórico, /pa/verba Verba do PA, /gestor/auditoria Auditoria de gestão, /admin/usuarios/promover Promover usuário, /admin/cadastros/produtos Produtos, /admin/cadastros/produtos/novo Novo produto, /sicoob/qa/preflight Verificação prévia, /dev/challenge-examples Exemplos de verificação. Trecho sem nome (/pa, /sicoob, /ferramentas, /kpis, /relatorios, /vendedor, /mockups, /dev, /admin/qa, /admin/qualidade, /admin/design-system, /gestor/marketing) devolve null e some do caminho. PersistentBreadcrumbs e BackButton usam routeLabel e perdem os mapas locais. Apagar src/components/navigation/DynamicBreadcrumbs.tsx (0 importadores). Breadcrumbs.tsx já foi apagado na E081.
* Arquivos: `src/lib/navigation/route-labels.ts`, `src/components/common/PersistentBreadcrumbs.tsx`, `src/components/common/BackButton.tsx`, `src/components/navigation/DynamicBreadcrumbs.tsx`, `tests/components/layout/MainLayout.breadcrumbs.test.tsx`, `tests/lib/route-labels.test.ts (novo)`
* Aceite: `rg -l 'const routeLabels' src -g '*.tsx' | wc -l` → 0 (hoje 4; 3 depois da E081); `rg 'part.charAt\(0\).toUpperCase' src/components/common/PersistentBreadcrumbs.tsx | wc -l` → 0 (hoje 1); teste novo tests/lib/route-labels.test.ts: para todo href sem "?" de navGroups, exceto "/", routeLabel(href) é um dos labels que o menu dá a esse href.
* Impacto: M · Esforço: M · Risco: B
* Depende de: E081
* Status: [ ]

### E142 — Dar nome às caixas de seleção de orçamento, item e permissão

* Onda: 8 Navegação e acessibilidade
* Tipo: Correção
* Problema: As caixas de selecionar orçamento, item e permissão não têm nome, e o leitor de tela só anuncia "caixa de seleção".
* Usuário percebe: Quem não enxerga e usa leitor de tela ouve qual orçamento, item ou permissão está marcando.
* Evidência: `src/components/quotes/QuotesConfigurableList.tsx:236` · `src/components/quotes/QuoteKanbanBoard.tsx:390` · `src/components/quotes/QuoteRowQuickActions.tsx:57` · `src/components/quotes/QuoteBuilderSummaryColumn.tsx:168` · `src/components/quotes/DraggableQuoteItems.tsx:227` · `src/pages/RolePermissionsPage.tsx:406` (7 caixas sem nome em 6 arquivos; na tela: 19 em /orcamentos, 18 no quadro, 18 na edição do orçamento e 36 em permissões por papel.)
* Mudança: Acrescentar aria-label: QuotesConfigurableList cabeçalho (216) "Selecionar todos os orçamentos da página" e linha (236) `Selecionar orçamento ${quote.quote_number}`; QuoteKanbanBoard (390) `Selecionar orçamento ${quote.quote_number}`; QuoteRowQuickActions (57), QuoteBuilderSummaryColumn (168) e DraggableQuoteItems (227) `Selecionar item ${item.product_name}`; RolePermissionsPage (406) `${perm.name}: ${role.label}`. Nenhum handler muda.
* Arquivos: `src/components/quotes/QuotesConfigurableList.tsx`, `src/components/quotes/QuoteKanbanBoard.tsx`, `src/components/quotes/QuoteRowQuickActions.tsx`, `src/components/quotes/QuoteBuilderSummaryColumn.tsx`, `src/components/quotes/DraggableQuoteItems.tsx`, `src/pages/RolePermissionsPage.tsx`
* Aceite: `rg -oU --no-filename '<Checkbox\b[^<]*?aria-label' src/components/quotes/QuotesConfigurableList.tsx src/components/quotes/QuoteKanbanBoard.tsx src/components/quotes/QuoteRowQuickActions.tsx src/components/quotes/QuoteBuilderSummaryColumn.tsx src/components/quotes/DraggableQuoteItems.tsx src/pages/RolePermissionsPage.tsx | rg -c '<Checkbox'` → 7 (hoje 0).
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E143 — Permitir abrir o orçamento da lista pelo teclado

* Onda: 8 Navegação e acessibilidade
* Tipo: Correção
* Problema: A linha inteira é um \<div> com clique; nada dentro dela é link, então Tab não chega ao orçamento (só pelo menu de três pontos).
* Usuário percebe: Dá para chegar ao orçamento com Tab, abrir com Enter e abrir em nova guia pelo número.
* Evidência: `src/components/quotes/QuotesConfigurableList.tsx:235` · `src/components/quotes/QuoteListCellRenderer.tsx:23` (1 linha-modelo, usada em /orcamentos, /orcamentos/lista, /meus-orcamentos e /gestor/orcamentos (4 telas))
* Mudança: Em QuoteListCellRenderer.tsx importar Link de "react-router-dom" e trocar o \<span> de quoteNumberCell por `<Link to={`/orcamentos/${quote.id}`} onClick={(event) => event.stopPropagation()} className="block truncate font-mono text-xs text-muted-foreground hover:underline focus-visible:underline">`, com o mesmo conteúdo dentro. O clique na linha continua valendo para o mouse.
* Arquivos: `src/components/quotes/QuoteListCellRenderer.tsx`
* Aceite: `rg 'quoteNumberCell: CellRenderer = quote => <Link' src/components/quotes/QuoteListCellRenderer.tsx | wc -l` → 1 (hoje 0); em /orcamentos, Tab chega ao número e Enter abre o orçamento.
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### E144 — Guardar a busca de clientes no endereço

* Onda: 8 Navegação e acessibilidade
* Tipo: Correção
* Problema: Busca, ordenação e página de Clientes ficam só na memória da tela: abrir um cliente e voltar zera tudo.
* Usuário percebe: Ao abrir um cliente e voltar, a busca, a ordem e a página continuam lá, e o link filtrado pode ser enviado a um colega.
* Evidência: `src/pages/ClientsPage.tsx:422` · `src/pages/ClientsPage.tsx:423` · `src/pages/ClientsPage.tsx:424` (3 estados; medido: busca "exemplo", ir a outra tela e voltar → campo vazio (em /orcamentos a mesma sequência preserva))
* Mudança: Em ClientsPage.tsx trocar os 3 useState por `const [params, setParams] = useSearchParams()`: search = params.get("q") ?? ""; sort = params.get("ordem") se for chave de CLIENT_SORT_LABELS, senão "name"; pageIndex = Math.max(0, Number(params.get("pagina") ?? 1) - 1), com 0 se não for número. Um só gravador `atualizar(patch)` chama setParams((atual) => …, { replace: true }) e apaga da URL o valor vazio ou padrão. Mudar busca ou ordem grava o valor e apaga "pagina" na mesma chamada; trocar de página grava "pagina". Apagar o useEffect que zera a página em [search, sort]; o que corrige página fora de faixa passa a chamar atualizar. Os testes da tela passam a renderizar dentro de MemoryRouter.
* Arquivos: `src/pages/ClientsPage.tsx`, `tests/pages/ClientsPage.pagina-fora-de-faixa.test.tsx`, `tests/components/operational-data-truth.test.tsx`
* Aceite: `rg 'useState' src/pages/ClientsPage.tsx | wc -l` → 0 (hoje 4); em /clientes, buscar "exemplo", abrir outra tela e voltar mantém o texto (hoje perde); abrir /clientes?pagina=2 mostra a página 2.
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

# Onda 9 — Responsivo, textos e formatos (2)

### E145 — Usar "Singular" para a unidade do Sicoob e "cooperativa" só para parceira

* Onda: 9 Responsivo, textos e formatos
* Tipo: Padronização
* Problema: A mesma unidade é "Singular" no menu, nas aprovações e no pedido, mas "Cooperativa" em campos, colunas e avisos, que é também o nome de outro cadastro, o de cooperativas parceiras.
* Usuário percebe: A unidade tem um nome só em toda a operação: quem cadastra a "Singular" escolhe a "Singular" nos formulários.
* Evidência: `src/pages/sicoob/orders/OrdersPage.tsx:286` · `src/pages/sicoob/admin/CampaignsPage.tsx:196` · `src/pages/sicoob/admin/CostCentersPage.tsx:131` · `src/pages/sicoob/SicoobInvitationsPage.tsx:398` · `src/pages/sicoob/GestorDashboardPage.tsx:57` · `src/pages/admin/AdminSingularesPage.tsx:110` · `src/pages/admin/sicoob/tabs/CooperativasTab.tsx:184` · `src/components/sicoob/CooperativaCeilingCard.tsx:220` (41 linhas em 18 arquivos dizem "cooperativa" para a Singular.) — NÃO VERIFICADO VISUALMENTE
* Mudança: Trocar só o texto visível, sem mexer em nomes de tabela, coluna, rota ou variável: "Cooperativa" (rótulo ou coluna) → "Singular"; "Selecione a cooperativa" → "Selecione a Singular"; "Todas as cooperativas" → "Todas as Singulares"; "Todas as cooperativas (global)" → "Todas as Singulares (global)"; "Teto da cooperativa" → "Teto da Singular"; "Nome da Cooperativa" → "Nome da Singular"; "Cooperativa criada/atualizada/removida" → "Singular criada/atualizada/removida"; "nesta/esta/uma/por/da cooperativa" → "nesta/esta/uma/por/da Singular"; "Nenhuma cooperativa encontrada" → "Nenhuma Singular encontrada"; "Cooperativa não vinculada ao perfil." → "Singular não vinculada ao perfil."; "Adicione uma nova cooperativa central (Singular) ao sistema." → "Adicione uma nova Singular ao sistema."; título "Singulares (Cooperativas)" → "Singulares"; "as cooperativas singulares" → "as Singulares". GestorDashboardPage:57 "Cooperativas (PAs)" → "Postos de atendimento (PAs)", que é o que o número conta, e a legenda "Pontos de atendimento ativos" → "Postos de atendimento ativos". Continuam com "cooperativa": login, loja, página inicial, demonstrações e a tela Cooperativas Parceiras.
* Arquivos: `src/components/admin/security/ForceGlobalLogoutDialog.tsx`, `src/components/sicoob/CooperativaCeilingCard.tsx`, `src/components/sicoob/GestorComprasMetrics.tsx`, `src/components/sicoob/orders/OrderDestinationDistributionCard.tsx`, `src/lib/sicoob/brandCompetenceLabels.ts`, `src/lib/sicoob/invitationForm.ts`, `src/pages/GestorCompras.tsx`, `src/pages/admin/AdminSingularesPage.tsx`, `src/pages/admin/sicoob/tabs/CooperativasTab.tsx`, `src/pages/sicoob/GestorDashboardPage.tsx`, `src/pages/sicoob/SicoobInvitationAcceptPage.tsx`, `src/pages/sicoob/SicoobInvitationsPage.tsx`, `src/pages/sicoob/admin/BrandCompetencesPage.tsx`, `src/pages/sicoob/admin/CampaignsPage.tsx`, `src/pages/sicoob/admin/CostCentersPage.tsx`, `src/pages/sicoob/marketing/BrandArtworkQueuePage.tsx`, `src/pages/sicoob/orders/OrderDetailPage.tsx`, `src/pages/sicoob/vendedor/SellerDashboardPage.tsx`, `tests/pages/GestorCompras.metrics.test.tsx`, `tests/lib/brand-competence-labels.test.ts`, `tests/sicoob/invitation-form-accessibility.test.ts`, `tests/sicoob/invitation-page-accessibility.test.tsx`
* Aceite: `rg -n -i -P '>\s*(Singulares \()?cooperativas?( \(PAs\))?\)?\s*<|\b(a|as|uma|nova|nenhuma|esta|nesta|por|da|criar|atualizar) cooperativas?\b|cooperativa (criada|atualizada|removida|não vinculada)' src/pages/sicoob src/components/sicoob src/services/sicoob src/lib/sicoob src/pages/admin/sicoob src/pages/admin/AdminSingularesPage.tsx src/components/admin/security src/pages/GestorCompras.tsx -g '!DemoPortalPage.tsx' -g '!StorefrontDemoPage.tsx' -g '!*.test.*' | rg -v ':\s*(//|\*|/\*|\{/\*)' | wc -l` → 0 (hoje 41).
* Impacto: M · Esforço: M · Risco: B
* Depende de: —
* Status: [ ]

### E146 — Cobrir todos os campos na regra de 16 px do celular

* Onda: 9 Responsivo, textos e formatos
* Tipo: Correção
* Problema: A regra de App.css lista só text/email/password/number/tel/url; campo de busca, de data ou sem type fica com a letra da própria classe.
* Usuário percebe: No iPhone, tocar em um campo de busca ou de data não dá mais zoom sozinho na tela.
* Evidência: `src/App.css:86` · `src/App.css:94` (Medido a 375 px com text-sm: search, date, month, time e sem type = 14 px; text, email, number e textarea = 16 px.)
* Mudança: App.css, @media (max-width: 768px): trocar as 6 linhas input[type="…"] por input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([type="file"]) mantendo select, textarea e font-size: 16px !important.
* Arquivos: `src/App.css`
* Aceite: `rg -o --no-filename 'input\[type="(text|email|password|number|tel|url)"\]' src/App.css | wc -l` → 0 (hoje 6); a 375 px, input type="search" e type="date" com text-sm medem 16 px (hoje 14).
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

# Onda 10 — Blindagem (4)

### E147 — Fazer o verificador de contraste ler o preset

* Onda: 10 Blindagem
* Tipo: Correção
* Problema: O verificador lê só o index.css e poucos tokens, e aprova tudo, porque as cores que chegam à tela vêm do preset corporate.
* Usuário percebe: Uma cor difícil de ler passa a ser barrada antes de chegar às telas.
* Evidência: `scripts/validate-wcag-colors.mjs:23` · `scripts/validate-wcag-colors.mjs:75` · `package.json:81` · `.github/workflows/ci.yml:115` (Hoje: 11 pares, 0 reprovado. O primary do escuro aparece como 12,17:1 e o valor real sobre o fundo é 1,49:1. Com os valores de hoje do preset, 43 de 94 pares medidos ficam abaixo do mínimo.) — NÃO VERIFICADO VISUALMENTE
* Mudança: Em scripts/validate-wcag-colors.mjs importar THEME_PRESETS de "../src/lib/theme-presets.ts" (o Node 24 lê o .ts direto), pegar o preset "corporate" e sobrepor seus tokens aos lidos de src/index.css, para claro e escuro. Substituir buildPairs por, em cada tema: foreground, muted-foreground, primary, destructive, success, warning-text e orange sobre card, background e muted (≥ 4,5); brand sobre card e background (≥ 4,5); primary, brand, destructive, success, warning-text e orange sobre o próprio tom a 10% em cima do card (≥ 4,5; warning-text usa o tom de warning); primary, brand, destructive, success, warning, orange, accent e secondary com o respectivo -foreground (≥ 4,5); reward sobre background só no claro (≥ 4,5); ring sobre card (≥ 3). Ficam fora, com comentário no script: info, reward no escuro, reward-foreground, input e chart-1 a chart-5.
* Arquivos: `scripts/validate-wcag-colors.mjs`
* Aceite: `rg -c "theme-presets" scripts/validate-wcag-colors.mjs` → pelo menos 1 (hoje 0); `npm run check:wcag-colors` lista 77 pares (hoje 11) e sai com código 0.
* Impacto: M · Esforço: M · Risco: B
* Depende de: E064, E065, E066, E067, E068, E069, E070, E071
* Status: [ ]

### E148 — Estender a trava de cor fixa a todo o src

* Onda: 10 Blindagem
* Tipo: Padronização
* Problema: A trava de cor só olha 3 pastas e 4 famílias de cor, e por isso verde, cinza e roxo crus passam, até dentro dessas pastas.
* Usuário percebe: As cores ficam padronizadas: tela nova com cor fora do padrão é barrada antes de ir ao ar.
* Evidência: `scripts/check-sicoob-hardcoded-colors.mjs:28` · `scripts/check-sicoob-hardcoded-colors.mjs:13` · `tests/scripts/gates-hardening.test.ts:63` (1.283 usos de cor crua do Tailwind em 154 arquivos e 375 cores hexadecimais em classe em 18 arquivos; só em LogisticsCommandCenter.tsx há 17 que a trava aprova.) — NÃO VERIFICADO VISUALMENTE
* Mudança: Em scripts/check-sicoob-hardcoded-colors.mjs: TARGET_DIRS → ['src'], ignorando src/components/pdf, src/data, __tests__, `*.test.*` e `*.spec.*`; FORBIDDEN_PATTERNS → um padrão para text|bg|border|ring|from|to|via|fill|stroke|divide|outline|shadow|accent|caret|decoration|placeholder com slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose e número, e outro para classe com -[#hex]. Branco e preto (bg-white, text-black) não são contados, então o quadro branco da assinatura não precisa de exceção. Contar por arquivo e comparar com .color-baseline.json: arquivo acima do seu número, ou novo com qualquer ocorrência, reprova; abaixo, passa e o aviso manda regravar com `--update-baseline`. Sem o arquivo de base, o limite é zero. Gerar a base no mesmo PR. Atualizar tests/scripts/gates-hardening.test.ts: pasta ausente passa a ser src.
* Arquivos: `scripts/check-sicoob-hardcoded-colors.mjs`, `.color-baseline.json`, `tests/scripts/gates-hardening.test.ts`
* Aceite: `rg -c "'src/pages/sicoob'," scripts/check-sicoob-hardcoded-colors.mjs` → sem resultado (hoje 1); `npm run check:sicoob-colors` sai com 0 na árvore do PR e com 1 depois de acrescentar text-slate-500 em qualquer componente.
* Impacto: M · Esforço: M · Risco: M
* Depende de: —
* Status: [ ]

### E149 — Barrar no CI tamanho de texto fora da escala

* Onda: 10 Blindagem
* Tipo: Padronização
* Problema: Existe trava para cor em três pastas, mas nenhuma para tamanho de texto, então letra miúda e título gigante voltam na próxima tela nova.
* Usuário percebe: A letra continua legível e os títulos do mesmo tamanho nas telas novas, porque o que foge do padrão é barrado.
* Evidência: `scripts/check-sicoob-hardcoded-colors.mjs:12` · `.github/workflows/ci.yml:114` · `package.json:80` (2.453 usos de texto abaixo de 12 px, text-xl ou text-3xl e maior, em 668 arquivos .tsx; 0 verificações de tamanho no CI.) — NÃO VERIFICADO VISUALMENTE
* Mudança: Criar scripts/check-type-scale.mjs, no mesmo molde de check-sicoob-hardcoded-colors.mjs, varrendo `src/**/*.tsx` sem testes: contar por arquivo text-[Npx] com N menor que 12, text-[0.Nrem] com valor menor que 0.75rem, text-xl e text-3xl a text-9xl, e comparar com .type-scale-baseline.json. Arquivo acima do seu número, ou novo com qualquer ocorrência, reprova; abaixo, passa e o aviso manda regravar com `--update-baseline`. Título de vitrine novo usa text-display ou text-display-lg, criados na E059, que não são contados. Gerar a base no mesmo PR, com a árvore já corrigida pelas etapas anteriores. Criar o script npm "check:type-scale" e chamá-lo em ci.yml logo depois de check:sicoob-colors. Por mexer em ci.yml, a PR fica aberta para o dono.
* Arquivos: `scripts/check-type-scale.mjs`, `.type-scale-baseline.json`, `package.json`, `.github/workflows/ci.yml`
* Aceite: `rg -n "check:type-scale" package.json .github/workflows/ci.yml | wc -l` → 2 (hoje 0); `npm run check:type-scale` sai com 0 na árvore do PR e com 1 depois de acrescentar text-[10px] em qualquer componente.
* Impacto: M · Esforço: M · Risco: B
* Depende de: E059
* Status: [ ]

### E150 — Completar a página de referência com texto, espaço, forma e controles

* Onda: 10 Blindagem
* Tipo: Padronização
* Problema: A página de referência do design system só documenta cor, e com nomes antigos: chama o destaque de roxo, quando a cor que vai para a tela é amarela.
* Usuário percebe: Quem cria ou ajusta uma tela copia de um lugar só o tamanho, a cor e o componente certos.
* Evidência: `src/pages/admin/ColorDocumentationPage.tsx:449` · `src/pages/admin/ColorDocumentationPage.tsx:88` · `src/components/layout/SidebarReorganized.tsx:429` · `src/lib/theme-presets.ts:662` · `src/pages/admin/ColorDocumentationPage.tsx:137` (6 seções, todas de cor; 0 de texto, espaço, canto, sombra, botão, campo ou tabela.)
* Mudança: Em ColorDocumentationPage.tsx: título (88): a E096 já o trocou pelo PageHeader, só conferir; os 6 títulos de seção (112, 157, 208, 309, 401 e 440) text-2xl font-semibold → text-section-title; "Accent (Roxo)" (137 e 449) → "Accent (Cinza neutro)", hex #E8EDED e descrição "Realce de item sob o cursor ou selecionado."; valores de contrastData → os impressos por `npm run check:wcag-colors`, tirando a linha accent/primary. Acrescentar ao fim, com o mesmo título de seção (text-section-title): Texto (text-page-title, text-section-title, text-card-title, text-body, text-caption, text-metric, text-lead, text-display, cada um com seu nome); Espaço (gap-2, gap-3, gap-4, gap-6 e gap-8); Forma (rounded-sm, rounded-md, rounded-lg e rounded-full; shadow-sm, shadow-md e shadow-lg); Controles (Button xs, sm e default e Input nas alturas 32, 36 e 40); Tabela (Table com 3 linhas); Estados (StatusBadge nos 5 tons, EmptyState e ErrorState).
* Arquivos: `src/pages/admin/ColorDocumentationPage.tsx`
* Aceite: `rg 'Accent \(Roxo\)|text-4xl' src/pages/admin/ColorDocumentationPage.tsx | wc -l` → 0 (hoje 3); `rg -o --no-filename 'StatusBadge|EmptyState|ErrorState' src/pages/admin/ColorDocumentationPage.tsx | sort -u | wc -l` → 3 (hoje 1); `rg -c 'h2 className="text-2xl' src/pages/admin/ColorDocumentationPage.tsx` → nenhum resultado (hoje 6); a página mostra as seções Texto, Espaço, Forma, Controles, Tabela e Estados.
* Impacto: B · Esforço: M · Risco: B
* Depende de: E059, E067, E080, E082, E087, E096, E147
* Status: [ ]

---

# Backlog além das 150 (589)

Achados válidos que não couberam nas 150. 75 foram classificados como A na primeira leitura, sem a régua mais dura que rebaixou parte das etapas; são os primeiros a fazer depois das 150 (os primeiros da lista). Vários repetem, em outra tela, o que uma etapa resolve na peça comum: confira antes se ela já não o resolveu. As etapas de impacto B que ficaram nas 150 são, quase todas, base de outras (nomes de texto, largura de página, cabeçalho, cópia de cores).

| Item | Onda | Impacto | Esforço | Título |
|---|---|---|---|---|
| B001 | 1 | A | P | Mostrar as 9 abas de Usuários sem cortar no notebook |
| B002 | 1 | A | P | Mostrar nome e botões da ficha de produto no celular |
| B003 | 1 | A | P | Pôr os botões da coleção abaixo do título no celular |
| B004 | 1 | A | P | Conter as abas e os cartões de ranking de Tendências no celular |
| B005 | 1 | A | P | Mostrar quantidade e receita inteiras no ranking do celular |
| B006 | 1 | A | P | Separar a quantidade do total no cartão do item do carrinho |
| B007 | 1 | A | P | Trazer Modelos, Desfazer e Refazer do mockup para dentro da tela do celular |
| B008 | 1 | A | P | Mostrar um produto por linha no simulador pelo celular |
| B009 | 1 | A | P | Fazer as sugestões de busca do simulador funcionarem |
| B010 | 1 | A | P | Mostrar número do pedido e nome do produto inteiros na ficha do cliente |
| B011 | 1 | A | P | Cortar a sobra do cartão Suporte no painel do PA |
| B012 | 1 | A | M | Remover cartões vazios e cartão dentro de cartão no painel |
| B013 | 4 | A | P | Trocar o tour do Montar Kit pelo diálogo padrão |
| B014 | 5 | A | P | Guardar de verdade o favorito marcado na Loja |
| B015 | 5 | A | P | Manter "Seguir para o orçamento" à vista na Loja depois de adicionar |
| B016 | 5 | A | P | Corrigir a acentuação da proposta em PDF e do frete |
| B017 | 5 | A | M | Subir os textos menores que 12 px em Mockup |
| B018 | 5 | A | M | Subir os textos menores que 12 px em Montador de kit |
| B019 | 5 | A | M | Subir os textos menores que 12 px em Busca |
| B020 | 5 | A | M | Orientar o PA a pedir aprovação da Singular no rascunho |
| B021 | 5 | A | M | Encontrar produtos pela lupa do celular |
| B022 | 5 | A | M | Subir a lista de Usuários para a primeira dobra |
| B023 | 5 | A | M | Dar nome aos botões de ícone das telas de pedido e aprovação |
| B024 | 5 | A | M | Ligar os rótulos aos campos de orçamento e pedido |
| B025 | 5 | A | M | Permitir abrir o pedido pelos cartões com o teclado |
| B026 | 5 | A | M | Transformar o nome do produto em link nos cartões e listas |
| B027 | 5 | A | M | Guardar os filtros dos quadros de pedidos e orçamentos no endereço |
| B028 | 5 | A | M | Trocar o texto verde-limão por success |
| B029 | 5 | A | M | Trocar o verde-escuro fixo por primary |
| B030 | 5 | A | G | Trocar os cartões de indicador feitos à mão pelo StatCard |
| B031 | 5 | A | G | Trocar a paleta crua do módulo de orçamentos |
| B032 | 6 | A | P | Manter o botão Buscar à vista na Busca por Preço |
| B033 | 6 | A | P | Trocar a ordem de grandeza dos títulos na página do kit |
| B034 | 6 | A | P | Fixar o formato pt-BR nas telas de verba, campanha e cupom |
| B035 | 6 | A | M | Subir os textos menores que 12 px em BI |
| B036 | 6 | A | M | Subir os textos menores que 12 px em páginas de administração |
| B037 | 6 | A | M | Subir os textos menores que 12 px em Inteligência comercial |
| B038 | 6 | A | M | Remover o espaçamento em dobro nas telas de administração |
| B039 | 6 | A | M | Pôr o botão Gerar Imagem ao lado da prévia no Magic Up |
| B040 | 6 | A | G | Subir os textos menores que 12 px em Conexões (admin) |
| B041 | 6 | A | G | Subir os textos menores que 12 px em Produtos (admin) |
| B042 | 6 | A | G | Subir os textos menores que 12 px em Telemetria |
| B043 | 7 | A | P | Citar a singular na remoção |
| B044 | 7 | A | P | Citar o PA na remoção |
| B045 | 7 | A | P | Travar "Comprar Novamente" enquanto o orçamento é criado |
| B046 | 7 | A | P | Confirmar a revogação de regra de IP ativa |
| B047 | 7 | A | P | Avisar falha de carga no funil de pedidos Sicoob |
| B048 | 7 | A | P | Citar PA e valor ao confirmar uma aprovação |
| B049 | 7 | A | P | Avisar falha de carga no detalhe do pedido |
| B050 | 7 | A | P | Avisar falha de carga no funil de orçamentos |
| B051 | 7 | A | P | Citar o orçamento ao confirmar a exclusão |
| B052 | 7 | A | P | Só dizer "Carrinho limpo" depois que os itens saíram |
| B053 | 7 | A | P | Confirmar antes de esvaziar o carrinho pelo cabeçalho |
| B054 | 7 | A | P | Avisar falha de carga nos carrinhos |
| B055 | 7 | A | P | Avisar falha de carga em Meus kits e citar o kit ao excluir |
| B056 | 7 | A | P | Avisar falha de carga em Favoritos |
| B057 | 7 | A | P | Confirmar "Limpar todas" as notificações e avisar se falhar |
| B058 | 7 | A | P | Avisar falha de carga em Metas de vendas |
| B059 | 7 | A | P | Avisar falha de carga na fila de artes |
| B060 | 7 | A | P | Confirmar e travar a aprovação de arte |
| B061 | 7 | A | P | Avisar falha de carga na lista de verbas |
| B062 | 7 | A | P | Confirmar a revogação de convite e travar Reenviar e Revogar |
| B063 | 7 | A | P | Citar a pessoa ao encerrar o acesso institucional |
| B064 | 7 | A | P | Confirmar a exclusão de mockup |
| B065 | 7 | A | P | Confirmar a exclusão de permissão |
| B066 | 7 | A | P | Confirmar a remoção de IP da lista de acesso |
| B067 | 7 | A | P | Confirmar ao remover IP permitido |
| B068 | 7 | A | P | Confirmar ao remover webhook e travar os botões de criar |
| B069 | 7 | A | P | Confirmar ao excluir negócio do CRM |
| B070 | 7 | A | P | Confirmar a remoção do limite de desconto |
| B071 | 7 | A | M | Mostrar carregando e erro nos canais de alerta do PA |
| B072 | 7 | A | M | Mostrar erro permanente e estado de envio em Verbas (administração) |
| B073 | 8 | A | P | Dar título de aba às telas que não têm |
| B074 | 8 | A | M | Dar à página o mesmo nome que ela tem no menu |
| B075 | 10 | A | M | Criar trava automática de textos e formatos |
| B076 | 1 | M | P | Impedir que o foco mude o formato dos botões redondos |
| B077 | 1 | M | P | Fazer o botão "Ver Histórico" da faixa do orçamento abrir o histórico |
| B078 | 1 | M | P | Mostrar a aba Políticas inteira em Gestão Sicoob |
| B079 | 1 | M | P | Mostrar "10 por página" inteiro nas tabelas de administração |
| B080 | 1 | M | P | Tirar da Auditoria a caixa de busca que não busca nada |
| B081 | 1 | M | P | Separar o botão Salvar do contador de etapas no celular |
| B082 | 1 | M | P | Dar uma linha própria ao título espremido em Conexões, Telemetria e Auditoria de propriedade |
| B083 | 1 | M | P | Empilhar o checklist da execução de QA no celular |
| B084 | 1 | M | P | Liberar os filtros e o nome da tabela na auditoria RLS |
| B085 | 1 | M | P | Trocar a pizza ilegível de "Por Função" por barras com nome |
| B086 | 1 | M | P | Fazer o custo caber no cartão em Consumo de IA |
| B087 | 1 | M | P | Colocar o rodapé embaixo do valor nos cartões de Saúde dos Testes |
| B088 | 1 | M | P | Mostrar uma linha só no campo Operação da migração de papéis |
| B089 | 1 | M | P | Mostrar uma variável por linha no celular em Prompts IA |
| B090 | 1 | M | P | Empilhar a pontuação de segurança no celular |
| B091 | 1 | M | P | Pôr as ações da chave MCP embaixo do nome no celular |
| B092 | 1 | M | P | Dar espaço às medidas do produto na ficha |
| B093 | 1 | M | P | Soltar o título "Técnicas de Gravação" espremido no celular |
| B094 | 1 | M | P | Fazer caber o botão Orçamento na barra fixa do produto no celular |
| B095 | 1 | M | P | Impedir a quebra em pé do rodapé dos cartões de coleção |
| B096 | 1 | M | P | Trazer o botão Atualizar do Estoque para dentro da tela no celular |
| B097 | 1 | M | P | Tirar o guia de boas-vindas de Tendências de cima dos botões |
| B098 | 1 | M | P | Remover o contêiner de página colado dentro dos filtros da Busca por Preço |
| B099 | 1 | M | P | Manter o painel "+ Recentes" abaixo do cabeçalho ao rolar |
| B100 | 1 | M | P | Dar linha própria ao título da Inteligência de Mercado no celular |
| B101 | 1 | M | P | Mostrar uma só bolinha, com cor visível, na situação do carrinho |
| B102 | 1 | M | P | Parar de cortar o aviso de acompanhamento nas abas do carrinho |
| B103 | 1 | M | P | Pôr a lupa dentro do campo ao escolher a cooperativa do carrinho |
| B104 | 1 | M | P | Mostrar o nome da etapa atual do kit no celular |
| B105 | 1 | M | P | Impedir que opções e textos saiam da caixa no montador de kit no celular |
| B106 | 1 | M | P | Fixar cabeçalho e painéis laterais abaixo do cabeçalho do portal |
| B107 | 1 | M | P | Deixar ler o nome da área e do produto no mockup pelo celular |
| B108 | 1 | M | P | Acertar a numeração das etapas do mockup |
| B109 | 1 | M | P | Consertar o topo do Magic Up no celular |
| B110 | 1 | M | P | Escrever o nome inteiro das etapas do simulador no celular |
| B111 | 1 | M | P | Caber o texto do botão Configurar Especificações no celular |
| B112 | 1 | M | P | Mostrar o produto escolhido sem rolar uma tela inteira no Match pelo celular |
| B113 | 1 | M | P | Mostrar o papel do vendedor no cabeçalho com texto legível |
| B114 | 1 | M | P | Mostrar uma só barra de comparação nas telas de produto |
| B115 | 1 | M | P | Parar o aviso de catálogo indisponível de cobrir o cabeçalho |
| B116 | 1 | M | P | Reservar espaço para os botões flutuantes no fim das listas |
| B117 | 1 | M | P | Dar tamanho e lugar corretos ao botão do Flow na ficha do cliente |
| B118 | 1 | M | P | Conter o e-mail longo no cartão do cliente do pedido |
| B119 | 1 | M | P | Manter os números do painel dentro dos quadrinhos no celular |
| B120 | 1 | M | P | Alinhar preço, estoque e botão entre cartões da mesma linha |
| B121 | 1 | M | P | Fazer o seletor de usuário da Segurança caber no celular |
| B122 | 1 | M | P | Separar os contadores e as listas da Segurança no celular |
| B123 | 1 | M | P | Fazer os botões de modo de cor caberem no celular |
| B124 | 1 | M | P | Fazer o cabeçalho das tabelas externas quebrar linha em Status |
| B125 | 1 | M | P | Fazer as instruções de instalação lerem como frase |
| B126 | 1 | M | P | Manter o selo do pedido em uma linha |
| B127 | 1 | M | P | Esconder o botão flutuante '+' nas telas de orçamento |
| B128 | 1 | M | P | Caber o subtotal nas caixas da Margem de Negociação |
| B129 | 1 | M | P | Caber os textos dos campos Empresa e Contato no editor |
| B130 | 1 | M | P | Tirar o aviso de salvamento de cima da barra de caminho |
| B131 | 1 | M | P | Conter nome e e-mail longos no cartão do cliente do orçamento |
| B132 | 1 | M | P | Mostrar por inteiro 'Todos os clientes' e 'Todos os vendedores' no funil |
| B133 | 1 | M | P | Trazer o botão 'Nova Versão' para dentro do cartão no celular |
| B134 | 1 | M | P | Permitir rolar a lista de versões do orçamento |
| B135 | 1 | M | P | Dar largura ao nome do produto no resumo do editor |
| B136 | 1 | M | P | Empilhar o aviso de modelo e o topo de Itens no celular |
| B137 | 1 | M | P | Impedir que número do orçamento e situação se espremam no topo do cartão |
| B138 | 1 | M | P | Conter o contato do vendedor que sai do cartão na página do kit |
| B139 | 1 | M | P | Conter o e-mail da conta convidada que passa da borda do quadro no convite |
| B140 | 1 | M | P | Quebrar o endereço comprido que estoura a página 404 |
| B141 | 1 | M | P | Desenhar a borda que falta no aviso de falha do login |
| B142 | 1 | M | P | Encaixar preço e lixeira do item do pedido no celular |
| B143 | 1 | M | P | Empilhar o topo dos cartões no celular |
| B144 | 1 | M | P | Manter Exportar dentro da tela nos relatórios do celular |
| B145 | 1 | M | P | Cortar com reticências o nome longo nas tabelas do gestor |
| B146 | 1 | M | P | Caber valores de 9 dígitos nos cartões do painel do PA e dos indicadores |
| B147 | 1 | M | P | Impedir que o cartão de meta passe da borda com valor alto |
| B148 | 1 | M | P | Impedir que um e-mail longo quebre a tela de convites |
| B149 | 1 | M | P | Conter o destino dentro do lote em Agregados no celular |
| B150 | 1 | M | P | Mostrar inteiros os valores do eixo no gráfico de volume |
| B151 | 1 | M | P | Aplicar o tema escuro antes da primeira pintura do app |
| B152 | 1 | M | P | Corrigir as opacidades que o Tailwind não gera |
| B153 | 1 | M | M | Quebrar para baixo os botões do cabeçalho que somem no celular |
| B154 | 2 | M | P | Fazer as animações em código respeitarem "reduzir movimento" |
| B155 | 2 | M | P | Tirar a opacidade embutida de border, input e sidebar-accent no CSS |
| B156 | 2 | M | P | Escurecer o azul info no tema claro |
| B157 | 2 | M | P | Trocar o brilho marrom do degradê primary por verde |
| B158 | 2 | M | P | Corrigir as cores de gráfico que somem no fundo |
| B159 | 2 | M | P | Apontar as cores de situação do pedido para os tokens de estado |
| B160 | 2 | M | M | Ter uma regra só de anel de foco no CSS global |
| B161 | 2 | M | M | Dar contraste à borda dos campos |
| B162 | 2 | M | M | Escrever porcentagem com vírgula em todo o portal |
| B163 | 2 | M | M | Usar um só formatador de quantidade, peso e volume |
| B164 | 2 | M | G | Reduzir as datas a seis formatos e usar date-utils |
| B165 | 3 | M | P | Tirar do CMS as fontes que o portal não carrega |
| B166 | 4 | M | P | Simplificar movimento, borda e foco do Button |
| B167 | 4 | M | P | Unificar o foco e a passagem do mouse de Input, Select e Textarea |
| B168 | 4 | M | P | Parar de animar etiquetas que não são clicáveis |
| B169 | 4 | M | P | Corrigir a borda que falta na etiqueta de logística do Sicoob |
| B170 | 4 | M | P | Separar os botões do rodapé das janelas no celular |
| B171 | 4 | M | P | Aumentar o botão de fechar de janelas e painéis e traduzi-lo |
| B172 | 4 | M | P | Limitar a largura dos painéis laterais a três tamanhos |
| B173 | 4 | M | P | Igualar entrada, sombra e fundo de janela, confirmação e painel |
| B174 | 4 | M | P | Corrigir as abas que vazam da moldura no celular |
| B175 | 4 | M | P | Deixar um só movimento nos esqueletos de carregamento de rota |
| B176 | 4 | M | P | Enxugar o EmptyState e usar as cores e o ícone certos |
| B177 | 4 | M | P | Usar uma só tela de carregamento nas quatro travas de acesso |
| B178 | 4 | M | P | Trocar letra de máquina por números alinhados nas tabelas de medição |
| B179 | 4 | M | P | Encurtar a troca de tela de 400 para 200 ms |
| B180 | 4 | M | P | Manter os botões da janela sempre à vista quando o conteúdo rola |
| B181 | 4 | M | P | Tornar o cabeçalho ordenável um botão na tabela da administração |
| B182 | 4 | M | P | Aumentar a área de toque da caixa de seleção e da opção |
| B183 | 4 | M | P | Trocar a letra branca sobre warning por warning-foreground |
| B184 | 4 | M | P | Mostrar o estado de erro no Textarea |
| B185 | 4 | M | P | Mostrar o estado de erro no SelectTrigger |
| B186 | 4 | M | P | Completar hover e erro no Checkbox |
| B187 | 4 | M | P | Tornar o StatCard clicável também pelo teclado |
| B188 | 4 | M | P | Traduzir os textos de leitor de tela dos componentes base |
| B189 | 4 | M | M | Reduzir o Button de 12 para 6 variantes |
| B190 | 4 | M | M | Tirar cor de fundo escrita à mão dos botões principais |
| B191 | 4 | M | M | Alinhar raio, borda e movimento do Card ao padrão |
| B192 | 4 | M | M | Limitar campos e seletores às alturas 32, 36 e 40 |
| B193 | 4 | M | M | Trocar os \<select> do navegador pelo Select do sistema |
| B194 | 4 | M | M | Trocar \<input> cru de texto, número e marcação pelos componentes |
| B195 | 4 | M | M | Trocar \<label> cru pelo componente Label |
| B196 | 4 | M | M | Limitar a largura das janelas a cinco tamanhos |
| B197 | 4 | M | M | Fundir KpiCard, StatCard e DataCard num só cartão de indicador |
| B198 | 4 | M | M | Criar a paginação única |
| B199 | 4 | M | M | Deixar a fonte Outfit só nos títulos |
| B200 | 4 | M | M | Remover os brilhos coloridos em volta de cartões e botões |
| B201 | 4 | M | M | Usar as camadas do tema nos componentes de janela, menu e dica |
| B202 | 4 | M | M | Trocar as animações de 300 ms por 200 ms |
| B203 | 4 | M | M | Usar h2 no título de cartão |
| B204 | 4 | M | G | Remover o tamanho de fonte escrito à mão nos CardTitle |
| B205 | 4 | M | G | Fixar o respiro interno do Card em 16px no celular e 24px no computador |
| B206 | 4 | M | G | Trocar as tabelas escritas em HTML puro pelo componente Table |
| B207 | 4 | M | G | Criar o campo de busca único (SearchInput) |
| B208 | 4 | M | G | Ter uma só barra de ações em lote |
| B209 | 4 | M | G | Usar uma só confirmação de ação |
| B210 | 4 | M | G | Trocar transition-all por transition |
| B211 | 5 | M | P | Baixar o título das telas Sicoob (gestor, PA, convites) de 30 para 24 px |
| B212 | 5 | M | P | Baixar o título das telas de orçamento, catálogo e ferramentas de 30 para 24 px |
| B213 | 5 | M | P | Limitar o nome e o preço do produto a 24 px no detalhe |
| B214 | 5 | M | P | Baixar os números de destaque de orçamento, carrinho, kit e simulador para 24 px |
| B215 | 5 | M | P | Subir os textos menores que 12 px em Filtros |
| B216 | 5 | M | P | Trocar o "container" das telas Sicoob pela largura única |
| B217 | 5 | M | P | Abrir Gestão de Descontos já nos pedidos pendentes |
| B218 | 5 | M | P | Tirar "Aprovado. Favor prosseguir" das respostas prontas de rejeição |
| B219 | 5 | M | P | Afastar a contagem de produtos do X na janela de escolher cor |
| B220 | 5 | M | P | Fechar os vazios da ficha do cliente |
| B221 | 5 | M | P | Tirar o cabeçalho e a moldura repetidos de Meus Orçamentos |
| B222 | 5 | M | P | Estreitar as colunas vazias do quadro de pedidos |
| B223 | 5 | M | P | Dar destaque ao saldo, e não ao consumido, na verba do PA |
| B224 | 5 | M | P | Enxugar o painel de verba quando não há pedido em análise |
| B225 | 5 | M | P | Preencher a coluna de alertas da Gestão de Compras |
| B226 | 5 | M | P | Parar de esticar o cartão curto ao lado de uma lista |
| B227 | 5 | M | P | Dar nome aos botões de ícone das telas de orçamento |
| B228 | 5 | M | P | Permitir abrir avisos pelo teclado no painel de notificações |
| B229 | 5 | M | P | Aumentar os controles miúdos do editor de orçamento |
| B230 | 5 | M | P | Aumentar os controles do carrinho |
| B231 | 5 | M | P | Aumentar a caixa e a alça do cartão do quadro de orçamentos |
| B232 | 5 | M | P | Dar controle e nome ao carrossel de banners |
| B233 | 5 | M | P | Deixar um título principal só em Meus Orçamentos e Gestão de Compras |
| B234 | 5 | M | P | Guardar a página da lista de Pedidos no endereço |
| B235 | 5 | M | P | Trocar a letra branca do contador de descontos sobre âmbar |
| B236 | 5 | M | P | Trocar os botões verde e âmbar de aprovação pelo padrão |
| B237 | 5 | M | P | Unificar o botão "adicionar ao carrinho" com a ação padrão |
| B238 | 5 | M | P | Trocar os hex do cabeçalho do catálogo por tokens |
| B239 | 5 | M | P | Trocar os cinzas slate da central de logística |
| B240 | 5 | M | M | Subir os textos menores que 12 px em Estoque |
| B241 | 5 | M | M | Subir os textos menores que 12 px em Novidades |
| B242 | 5 | M | M | Subir os textos menores que 12 px em componentes Sicoob |
| B243 | 5 | M | M | Subir os textos menores que 12 px em páginas Sicoob (gestor, PA, pedidos) |
| B244 | 5 | M | M | Subir os textos menores que 12 px em Pedidos |
| B245 | 5 | M | M | Subir os textos menores que 12 px em Carrinho |
| B246 | 5 | M | M | Subir os textos menores que 12 px em Reposição |
| B247 | 5 | M | M | Subir os textos menores que 12 px em Simulador |
| B248 | 5 | M | M | Subir os textos menores que 12 px em Comparação e Favoritos |
| B249 | 5 | M | M | Enxugar indicadores e barra de Clientes |
| B250 | 5 | M | M | Dar mais quadro e menos moldura ao funil de orçamentos |
| B251 | 5 | M | M | Alinhar as etapas e o resumo do editor de orçamento |
| B252 | 5 | M | M | Guardar a aba aberta no endereço nas telas de gestor e de detalhe |
| B253 | 5 | M | M | Trocar os hex da vitrine da página inicial por tokens |
| B254 | 5 | M | M | Trocar os hex da Loja por tokens |
| B255 | 5 | M | M | Trocar a paleta crua do selo de preço atualizado |
| B256 | 6 | M | P | Baixar o título das telas de administração de 30 para 24 px |
| B257 | 6 | M | P | Baixar os números de destaque de auditoria, telemetria e segurança para 24 px |
| B258 | 6 | M | P | Baixar os números de destaque de BI do cliente para 24 px |
| B259 | 6 | M | P | Trocar os tamanhos soltos de 13 a 15,6 px pelo corpo de 14 px |
| B260 | 6 | M | P | Trocar as camadas soltas (z-[9999], z-[100]…) pelas do tema |
| B261 | 6 | M | P | Trocar as animações de 500 ms a 1 s por 250 ms |
| B262 | 6 | M | P | Remover o recuo em dobro das demais telas do portal Sicoob |
| B263 | 6 | M | P | Juntar abas e botões de Categorias em uma faixa |
| B264 | 6 | M | P | Trazer a lista de produtos de Cadastros para a primeira dobra |
| B265 | 6 | M | P | Pôr as Informações Básicas antes dos fornecedores na ficha de produto |
| B266 | 6 | M | P | Encurtar os cartões de Limites de desconto e soltar a coluna lateral |
| B267 | 6 | M | P | Dar proporção aos cartões de Templates de Kits |
| B268 | 6 | M | P | Trazer os registros da Auditoria para antes do cartão de disponibilidade |
| B269 | 6 | M | P | Preencher a coluna direita do painel Business |
| B270 | 6 | M | P | Soltar a largura interna de Permissões, Perfis e Permissões por papel |
| B271 | 6 | M | P | Encolher os cartões que ficam altos e vazios |
| B272 | 6 | M | P | Levar a 24 px os títulos pequenos demais das telas de análise e Dropbox |
| B273 | 6 | M | P | Tirar o título repetido de Novidades |
| B274 | 6 | M | P | Encurtar os cartões de Coleções |
| B275 | 6 | M | P | Aproximar a tabela de Estoque do topo e tirar o vazio fixo |
| B276 | 6 | M | P | Alargar e prender a lista lateral de Favoritos |
| B277 | 6 | M | P | Equilibrar os cartões de Tendências |
| B278 | 6 | M | P | Distribuir as colunas do ranking da Inteligência de Mercado |
| B279 | 6 | M | P | Trocar cartões soltos por uma linha só no topo do histórico de mockups |
| B280 | 6 | M | P | Alinhar os passos e tirar repetições no gerador de mockup |
| B281 | 6 | M | P | Subir o campo de produto e alinhar as etapas no simulador de preços |
| B282 | 6 | M | P | Pôr o resultado ao lado dos campos no simulador de personalização |
| B283 | 6 | M | P | Equilibrar as três colunas do Match |
| B284 | 6 | M | P | Trocar o botão "Fechar" do menu por "Recolher grupos" |
| B285 | 6 | M | P | Equilibrar os cartões da Segurança |
| B286 | 6 | M | P | Compactar as notificações e subir os alertas do sistema |
| B287 | 6 | M | P | Compactar os cartões de modelos de orçamento |
| B288 | 6 | M | P | Alargar o histórico de alçadas e alinhar os valores |
| B289 | 6 | M | P | Dar à redefinição de senha a mesma cara e as mesmas medidas do login |
| B290 | 6 | M | P | Alinhar os quatro dados do convite e trazer o logo Sicoob |
| B291 | 6 | M | P | Encurtar o topo da verificação de documento e equilibrar as colunas |
| B292 | 6 | M | P | Ocupar a tela na comparação e na coleção conforme a quantidade de produtos |
| B293 | 6 | M | P | Limitar a altura da imagem no link público do Magic Up |
| B294 | 6 | M | P | Juntar o cartão de título à tabela em Delegações |
| B295 | 6 | M | P | Alinhar os cartões de meta e reservar o destaque para quem mudou |
| B296 | 6 | M | P | Subir a tabela de movimentações nos Relatórios |
| B297 | 6 | M | P | Permitir enviar arquivo pelo teclado nas áreas de arrastar |
| B298 | 6 | M | P | Permitir abrir coleções pelo teclado |
| B299 | 6 | M | P | Tornar a árvore de categorias navegável pelo teclado |
| B300 | 6 | M | P | Aumentar as etiquetas de filtro do risco de ruptura |
| B301 | 6 | M | P | Trocar a paleta crua do painel de descontos |
| B302 | 6 | M | P | Trocar os ícones coloridos da lista de clientes por tom neutro |
| B303 | 6 | M | P | Trocar red e rose restantes por destructive |
| B304 | 6 | M | P | Exibir papel e situação com nome em português, não com o código do sistema |
| B305 | 6 | M | M | Eliminar o tamanho text-xl (20 px) das telas |
| B306 | 6 | M | M | Subir os textos menores que 12 px em Magic Up |
| B307 | 6 | M | M | Subir os textos menores que 12 px em Assistente Flow |
| B308 | 6 | M | M | Subir os textos menores que 12 px em Segurança (admin) |
| B309 | 6 | M | M | Subir os textos menores que 12 px em Descontos, cupons e metas (admin) |
| B310 | 6 | M | M | Zerar os textos menores que 12 px que sobraram nos módulos menores |
| B311 | 6 | M | M | Trocar o recuo interno de 20 e 28 px dos cartões por 16 e 24 px |
| B312 | 6 | M | M | Trocar o "container" das telas de administração pela largura única |
| B313 | 6 | M | M | Alinhar à esquerda as telas estreitas (perfil, ajuda, avisos, segurança) |
| B314 | 6 | M | M | Aumentar os ícones de 8 e 10 px para 12 px ou mais |
| B315 | 6 | M | M | Trocar os emojis usados como ícone por ícones do portal |
| B316 | 6 | M | M | Trocar o título repetido do cartão por uma barra de busca e ação em 5 listas |
| B317 | 6 | M | M | Tirar o título que repete a aba em CMS e Verbas |
| B318 | 6 | M | M | Levar o filtro para dentro do cartão da tabela em Testes e Vídeos |
| B319 | 6 | M | M | Trazer os indicadores e abas para o começo em Segurança e Acesso |
| B320 | 6 | M | M | Pôr o título de Conexões no topo e juntar as faixas de alerta |
| B321 | 6 | M | M | Dar espaço ao desenho do fluxo em Workflows IA |
| B322 | 6 | M | M | Subir a matriz de acesso e fechar a grade de indicadores em RBAC de rotas |
| B323 | 6 | M | M | Pôr a lista de acessos negados antes dos rankings |
| B324 | 6 | M | M | Recolher os ramos e deixar um só botão principal em Recomendações por ramo |
| B325 | 6 | M | M | Aproximar os kits do topo e juntar o destaque à grade em Meus kits |
| B326 | 6 | M | M | Fazer a lista de embalagens aparecer antes no montador de kit |
| B327 | 6 | M | M | Separar e alinhar os passos, a quantidade e a busca no simulador |
| B328 | 6 | M | M | Usar a largura da tela em Status, Instalar e Ajuda |
| B329 | 6 | M | M | Juntar os indicadores do painel de orçamentos numa grade só |
| B330 | 6 | M | M | Alinhar preço e reações nos cartões de coleção, comparação e favoritos |
| B331 | 6 | M | M | Padronizar topo e largura das páginas públicas enviadas ao cliente |
| B332 | 6 | M | M | Dar nome aos botões de ícone de catálogo, estoque, coleções e kits |
| B333 | 6 | M | M | Dar nome aos botões Editar e Excluir das listas de administração |
| B334 | 6 | M | M | Ligar cada chave liga/desliga ao seu texto |
| B335 | 6 | M | M | Permitir abrir a linha da tabela pelo teclado na administração |
| B336 | 6 | M | M | Tornar os cartões de escolha selecionáveis pelo teclado |
| B337 | 6 | M | M | Dar título principal às telas que não têm h1 |
| B338 | 6 | M | M | Guardar aba e filtros de favoritos, coleções, kits e mockups no endereço |
| B339 | 6 | M | M | Guardar os filtros das listas de administração no endereço |
| B340 | 6 | M | M | Guardar a aba aberta no endereço nas telas de administração |
| B341 | 6 | M | M | Trocar os hex da loja de demonstração por tokens |
| B342 | 6 | M | M | Trocar os hex do portal de demonstração por tokens |
| B343 | 6 | M | M | Trocar amber e yellow restantes por warning |
| B344 | 6 | M | M | Trocar green e emerald restantes por success |
| B345 | 6 | M | G | Trocar \<button> cru com cara de botão pelo Button |
| B346 | 6 | M | G | Trocar o vão de 6 px entre itens por 8 px |
| B347 | 6 | M | G | Trocar o recuo interno de 6 px por 8 px fora dos selos |
| B348 | 6 | M | G | Trocar os ícones de 14 px por 16 px ao lado de texto |
| B349 | 6 | M | G | Ligar os rótulos aos campos dos cadastros de produto e fornecedor |
| B350 | 6 | M | G | Trocar a paleta crua do módulo de inteligência comercial |
| B351 | 7 | M | P | Diferenciar aviso de sucesso e de erro pela cor do ícone |
| B352 | 7 | M | P | Mostrar um só aviso por decisão no orçamento |
| B353 | 7 | M | P | Avisar como falha o teste em massa que teve falhas |
| B354 | 7 | M | P | Dizer o que falta para liberar "Confirmar Rejeição" do pedido |
| B355 | 7 | M | P | Explicar por que Aprovar e Rejeitar estão apagados na fila |
| B356 | 7 | M | P | Mostrar o pedido de aumento de verba logo depois de enviar |
| B357 | 7 | M | P | Confirmar a exclusão de modelo no diálogo do carrinho |
| B358 | 7 | M | P | Confirmar a exclusão de modelo de mockup |
| B359 | 7 | M | P | Confirmar a exclusão de visão salva e avisar o resultado |
| B360 | 7 | M | P | Confirmar a exclusão de conversa com o especialista |
| B361 | 7 | M | P | Confirmar ao desativar o link público da lista |
| B362 | 7 | M | P | Confirmar a exclusão de variante do kit |
| B363 | 7 | M | P | Citar a campanha na exclusão |
| B364 | 7 | M | P | Citar a cooperativa parceira na exclusão |
| B365 | 7 | M | P | Citar a central na exclusão |
| B366 | 7 | M | P | Citar a singular na exclusão (tela de singulares) |
| B367 | 7 | M | P | Citar o PA na exclusão (tela de PAs) |
| B368 | 7 | M | P | Citar o cupom na exclusão |
| B369 | 7 | M | P | Citar a área na remoção da personalização |
| B370 | 7 | M | P | Citar o modelo de kit na exclusão |
| B371 | 7 | M | P | Citar o modelo de orçamento na exclusão |
| B372 | 7 | M | P | Citar o produto na exclusão de mockup do gerador |
| B373 | 7 | M | P | Corrigir o texto "excluir este lixeira" das coleções |
| B374 | 7 | M | P | Corrigir o texto "excluir este lixeira" dos favoritos |
| B375 | 7 | M | P | Confirmar a exclusão de modelo no editor de mockup |
| B376 | 7 | M | P | Confirmar a exclusão de comentário de campanha |
| B377 | 7 | M | P | Mostrar falha ao carregar imagens do produto (administração) |
| B378 | 7 | M | P | Mostrar falha ao carregar vídeos do produto (administração) |
| B379 | 7 | M | P | Citar o produto e o número do pedido nas confirmações do detalhe |
| B380 | 7 | M | P | Avisar falha de carga na auditoria do pedido |
| B381 | 7 | M | P | Avisar falha de carga no painel de orçamentos |
| B382 | 7 | M | P | Avisar falha de carga no histórico de alçadas |
| B383 | 7 | M | P | Avisar falha de carga em Coleções |
| B384 | 7 | M | P | Avisar falha de carga no detalhe da coleção |
| B385 | 7 | M | P | Separar "falhou" de "sem notificações" na central |
| B386 | 7 | M | P | Avisar falha de carga em Centros de custo |
| B387 | 7 | M | P | Avisar falha de carga em Campanhas e trocar "Carregando…" por esqueleto |
| B388 | 7 | M | P | Avisar falha de carga na auditoria de gestão |
| B389 | 7 | M | P | Avisar falha de carga nas competências de marca |
| B390 | 7 | M | P | Avisar falha de carga na lista de singulares |
| B391 | 7 | M | P | Avisar falha de carga na lista de PAs |
| B392 | 7 | M | P | Avisar falha de carga na lista de mockups gerados |
| B393 | 7 | M | P | Avisar falha de busca no comparador de similares |
| B394 | 7 | M | P | Avisar falha de carga na busca avançada de preços |
| B395 | 7 | M | P | Avisar falha de carga nos rascunhos do simulador |
| B396 | 7 | M | P | Confirmar ao remover país liberado |
| B397 | 7 | M | P | Confirmar ao remover dispositivo conhecido |
| B398 | 7 | M | P | Confirmar ao excluir vínculo de vídeo |
| B399 | 7 | M | P | Confirmar ao remover vínculo de vendedor com o CRM |
| B400 | 7 | M | P | Confirmar a exclusão de workflow e mostrar a execução em andamento |
| B401 | 7 | M | P | Confirmar a exclusão de modelo de pedido e avisar se falhar |
| B402 | 7 | M | P | Confirmar o cancelamento de exportação agendada |
| B403 | 7 | M | P | Confirmar a remoção de grupo e de produto do grupo |
| B404 | 7 | M | P | Confirmar a remoção de técnica de gravação |
| B405 | 7 | M | P | Confirmar a remoção de componente e de local de gravação do grupo |
| B406 | 7 | M | P | Confirmar a remoção de componente nas regras do produto |
| B407 | 7 | M | P | Confirmar a exclusão de comentário do orçamento |
| B408 | 7 | M | P | Confirmar a exclusão de modelo na lista de modelos de orçamento |
| B409 | 7 | M | P | Confirmar a exclusão de modelo no seletor do orçamento |
| B410 | 7 | M | P | Confirmar a exclusão de modelo na lateral do carrinho |
| B411 | 7 | M | P | Reescrever as duas telas de erro inesperado para quem não é técnico |
| B412 | 7 | M | M | Trocar o prompt do navegador ao criar kit no orçamento |
| B413 | 7 | M | G | Usar o EmptyState nas listas vazias feitas à mão |
| B414 | 7 | M | G | Ter um só indicador de carregamento de seção |
| B415 | 8 | M | P | Dar nome aos links só com ícone que abrem o pedido |
| B416 | 8 | M | P | Dar um ícone próprio a cada item de segurança do menu |
| B417 | 8 | M | P | Separar os ícones repetidos dentro do mesmo grupo do menu |
| B418 | 8 | M | P | Devolver o foco ao botão que abriu a janela |
| B419 | 8 | M | P | Fechar o menu do celular com Esc e com um botão X |
| B420 | 8 | M | P | Consertar os atalhos "Ir para a navegação" e "Ir para a busca" |
| B421 | 8 | M | P | Acender "Meus Orçamentos" e "Produtos" nas telas de lista e detalhe |
| B422 | 8 | M | P | Tirar o menu fechado do caminho do Tab no celular e no tablet |
| B423 | 8 | M | P | Fazer o "Voltar para…" dizer o destino certo |
| B424 | 8 | M | P | Parar o tremor infinito do botão Voltar |
| B425 | 8 | M | P | Trocar o código interno por um nome no caminho do detalhe |
| B426 | 8 | M | P | Remover o caminho repetido dentro de Pedidos e Clientes |
| B427 | 8 | M | P | Anunciar a busca de ações como janela e devolver o foco ao fechar |
| B428 | 8 | M | P | Parar de chamar de "Voltar" as setas de paginação e de galeria |
| B429 | 8 | M | P | Fazer o modo de alto contraste funcionar |
| B430 | 8 | M | P | Padronizar a caixa dos itens do menu lateral |
| B431 | 8 | M | M | Remover a seta do título nas telas de administração |
| B432 | 8 | M | M | Dar nome aos campos de busca que só têm texto de exemplo |
| B433 | 8 | M | M | Dar nome às caixas de seleção de filtro e ordenação |
| B434 | 8 | M | M | Fechar o menu de ações rápidas com Esc |
| B435 | 9 | M | P | Dar título próprio à tela de orçamentos da Singular |
| B436 | 9 | M | P | Traduzir os nomes lidos por leitor de tela que estão em inglês |
| B437 | 9 | M | P | Gravar valores com vírgula nos arquivos CSV exportados |
| B438 | 9 | M | P | Chamar o PA sempre de "posto de atendimento (PA)" |
| B439 | 9 | M | P | Chamar a segunda aprovação de "Diretoria" em toda parte |
| B440 | 9 | M | P | Escrever "Painel" no lugar de "Dashboard" |
| B441 | 9 | M | P | Usar "orçamento" dentro do sistema e "proposta" só no documento enviado ao cliente |
| B442 | 9 | M | P | Traduzir os selos e rótulos em inglês das telas de pedido e estoque |
| B443 | 9 | M | P | Escrever "Custo de preparação" no lugar de "Setup" |
| B444 | 9 | M | P | Traduzir o vocabulário de análise de cliente |
| B445 | 9 | M | P | Corrigir a acentuação da tela de Campanhas |
| B446 | 9 | M | M | Trocar "R$" montado à mão com toFixed por formatCurrency nas demais telas |
| B447 | 9 | M | M | Fixar pt-BR nas datas e números que seguem o idioma do navegador |
| B448 | 9 | M | M | Usar "Recusar" para todo não de aprovação |
| B449 | 9 | M | M | Escrever botões e itens de menu suspenso só com a primeira letra maiúscula |
| B450 | 9 | M | M | Escrever rótulos de campo e colunas de tabela só com a primeira letra maiúscula |
| B451 | 9 | M | M | Escrever "Modelo" no lugar de "Template" |
| B452 | 9 | M | M | Pôr verbo em português nos botões em inglês ou sem ação |
| B453 | 9 | M | M | Corrigir a acentuação das telas de conta, segurança e administração |
| B454 | 9 | M | M | Trocar "pedido(s)" e "item(ns)" pelo plural certo |
| B455 | 9 | M | G | Escrever títulos só com a primeira letra maiúscula |
| B456 | 10 | M | P | Travar index.css e preset corporate com teste de igualdade |
| B457 | 10 | M | M | Ligar as regras de acessibilidade do lint que já está instalado |
| B458 | 1 | B | P | Segurar o cartão de exemplo dentro da tela no celular |
| B459 | 1 | B | P | Separar o nome do aparelho dos números em Performance por Dispositivo |
| B460 | 1 | B | P | Mostrar o código da cor que está mesmo pintada na página de cores |
| B461 | 1 | B | P | Quebrar os nomes técnicos longos em Banco Externo no celular |
| B462 | 1 | B | P | Alargar os filtros que cortam a própria opção padrão |
| B463 | 1 | B | P | Impedir que o quadrado do ícone do título achate no celular |
| B464 | 1 | B | P | Trocar o tamanho de ícone que não existe por 20 px |
| B465 | 1 | B | P | Devolver o tamanho ao ícone da aba Por Tiragem |
| B466 | 1 | B | P | Manter "Não editável" em uma linha no perfil |
| B467 | 1 | B | P | Alinhar à esquerda as perguntas que quebram linha |
| B468 | 1 | B | P | Parar de cortar o contorno do mês atual no calendário do dossiê |
| B469 | 1 | B | P | Impedir que ícones e círculos fiquem amassados |
| B470 | 1 | B | P | Trocar a cor inexistente nos títulos das telas de convite |
| B471 | 2 | B | P | Escurecer levemente o brand para selo e fundo cinza |
| B472 | 2 | B | M | Remover os 37 tokens de cor que nenhuma tela usa |
| B473 | 3 | B | P | Trocar font-extrabold e font-black por font-bold |
| B474 | 3 | B | P | Trocar Roboto pela fonte do portal na impressão |
| B475 | 3 | B | P | Apagar as animações que não existem |
| B476 | 3 | B | P | Deixar uma só definição da animação de carregamento (shimmer) |
| B477 | 3 | B | P | Unificar as outras animações declaradas duas ou três vezes |
| B478 | 4 | B | P | Tirar o brilho e o aumento do botão liga/desliga |
| B479 | 4 | B | P | Fazer a barra de progresso nascer com 8px |
| B480 | 4 | B | P | Manter um só aviso de "alterações não salvas" |
| B481 | 4 | B | P | Apagar os componentes compartilhados que ninguém usa |
| B482 | 4 | B | P | Apagar as quatro definições da classe touch-target |
| B483 | 4 | B | P | Tirar os "!" que forçam estilo sobre Button e FormLabel |
| B484 | 4 | B | P | Baixar o número do cartão DataCard grande para 24 px |
| B485 | 4 | B | P | Tirar o título de aviso da lista de títulos da página |
| B486 | 4 | B | P | Remover LoadingButton e IconButton, que nenhuma tela usa |
| B487 | 4 | B | P | Completar hover e erro no RadioGroupItem |
| B488 | 4 | B | P | Completar hover no Switch |
| B489 | 4 | B | P | Completar hover e pressionado na alça do Slider |
| B490 | 4 | B | P | Dar foco visível e desabilitado próprios ao AccordionTrigger |
| B491 | 5 | B | P | Reduzir o ícone do título das telas de 28 para 20 px |
| B492 | 5 | B | P | Igualar o ícone ao texto de 14 px nos cartões de pedido e painel |
| B493 | 5 | B | P | Pôr o título da página antes do título "Filtros" no catálogo |
| B494 | 5 | B | P | Não usar título para número em Pedidos |
| B495 | 6 | B | P | Tirar a letra de máquina dos selos de status em Conexões |
| B496 | 6 | B | P | Trocar os cantos de 28 e 32 px da vitrine pelo raio do tema |
| B497 | 6 | B | P | Usar a mesma espessura de traço em todos os ícones |
| B498 | 6 | B | P | Escrever "Criar PA" no botão ao cadastrar um PA novo |
| B499 | 6 | B | P | Alinhar o título "Ações" aos botões nas tabelas de administração |
| B500 | 6 | B | P | Fechar a grade de indicadores da Qualidade do catálogo |
| B501 | 6 | B | P | Acertar aviso esticado e campo largo em Evidência de aceite |
| B502 | 6 | B | P | Baixar a linha de Cooperativas com o contato em duas linhas |
| B503 | 6 | B | P | Usar a largura única em Promover agente e Métricas de Kits |
| B504 | 6 | B | P | Compactar o topo das telas que repetem o título em dois tamanhos |
| B505 | 6 | B | P | Mostrar os indicadores em duas colunas no celular |
| B506 | 6 | B | P | Usar a largura da página no pré-flight de QA |
| B507 | 6 | B | P | Reduzir o topo e alargar a página de cores |
| B508 | 6 | B | P | Subir a matriz de evidências juntando a busca à tabela |
| B509 | 6 | B | P | Fechar o buraco ao lado de "Top Queries Lentas" na telemetria |
| B510 | 6 | B | P | Limitar a lista de medições na tela de performance |
| B511 | 6 | B | P | Reorganizar os cartões do topo da Central de Segurança |
| B512 | 6 | B | P | Juntar o filtro à lista em Tentativas de Login |
| B513 | 6 | B | P | Resumir numa linha os cartões sem problema em Auditoria de propriedade |
| B514 | 6 | B | P | Compactar filtros e linhas das chaves MCP |
| B515 | 6 | B | P | Mostrar as tabelas do banco externo antes dos comparadores |
| B516 | 6 | B | P | Fechar a fileira dos 5 indicadores em Novidades, Reposição e Estoque |
| B517 | 6 | B | P | Alinhar os botões das sugestões do Comparador |
| B518 | 6 | B | P | Usar a largura da tela na Busca avançada |
| B519 | 6 | B | P | Compactar os eventos da auditoria do pedido |
| B520 | 6 | B | P | Baixar a capa e o título da loja de demonstração e soltar o botão do cartão |
| B521 | 6 | B | P | Encaixar o selo de demonstração no topo e alinhar as colunas dos pedidos |
| B522 | 6 | B | P | Usar a largura toda na tela de convites |
| B523 | 6 | B | P | Orientar o próximo passo na tela de Alertas |
| B524 | 6 | B | P | Tirar o destaque do escopo na Competência de marca |
| B525 | 6 | B | P | Limitar a largura da barra no gráfico de volume |
| B526 | 6 | B | P | Mostrar inteira a dica da busca em Logística |
| B527 | 6 | B | P | Aumentar as abas de período dos gráficos do produto |
| B528 | 6 | B | P | Aumentar os marcadores da linha do tempo de incidentes |
| B529 | 6 | B | P | Trocar os hex soltos do login e da página inicial por tokens |
| B530 | 6 | B | P | Apagar os dois mapas de cor de técnica que ninguém usa |
| B531 | 6 | B | P | Trocar o arco-íris das técnicas de gravação por selo neutro |
| B532 | 6 | B | P | Apagar o mapa de situação de pedido que ninguém importa |
| B533 | 6 | B | P | Trocar a paleta crua dos painéis de telemetria |
| B534 | 6 | B | P | Trocar a paleta crua do painel de evidências de auditoria |
| B535 | 6 | B | P | Trocar blue, sky e cyan restantes por info |
| B536 | 6 | B | P | Trocar violet, indigo e purple restantes por primary |
| B537 | 6 | B | P | Trocar os cinzas restantes pelos neutros do tema |
| B538 | 6 | B | P | Trocar bg-white por bg-card nos editores de mídia do produto |
| B539 | 6 | B | P | Trocar o rosa e violeta da busca por voz pelas cores da marca |
| B540 | 6 | B | M | Trocar espaçamento vertical de 6 px entre linhas por 8 px |
| B541 | 6 | B | M | Trocar os vãos de 10 e 20 px pelos da escala |
| B542 | 6 | B | M | Encurtar as animações de entrada do framer-motion acima de 250 ms |
| B543 | 6 | B | M | Encurtar Consumo de IA pondo as tabelas lado a lado |
| B544 | 6 | B | M | Dar nome aos botões de ícone de mockup, simulador e ferramentas |
| B545 | 6 | B | M | Trocar a paleta crua dos painéis de diagnóstico |
| B546 | 6 | B | G | Trocar o recuo interno de 10 px por 12 px |
| B547 | 6 | B | G | Trocar as margens de 6, 10, 20 e 28 px pelas da escala |
| B548 | 6 | B | G | Trocar a paleta crua do módulo de conexões |
| B549 | 7 | B | P | Conter os textos de 48 px nas telas de erro e apresentação comparativa |
| B550 | 7 | B | P | Confirmar a remoção de validade de preço por produto |
| B551 | 7 | B | P | Confirmar a limpeza da telemetria |
| B552 | 7 | B | P | Confirmar a remoção de item da fila de otimização |
| B553 | 7 | B | P | Mostrar envio ao convidar e comentar no kit |
| B554 | 7 | B | P | Trocar o prompt do navegador ao salvar visão na consolidação |
| B555 | 7 | B | P | Trocar o confirm do navegador na curadoria por ramo |
| B556 | 7 | B | P | Avisar falha nos produtos mais comprados do cliente |
| B557 | 7 | B | P | Avisar falha de carga nos limites de desconto |
| B558 | 7 | B | P | Avisar falha de carga nos vídeos por variante |
| B559 | 7 | B | P | Avisar falha de carga nos modelos de kit (administração) |
| B560 | 7 | B | P | Avisar falha de carga nas métricas de kits |
| B561 | 7 | B | P | Avisar falha de carga nas negações de acesso recentes |
| B562 | 7 | B | P | Avisar falha de carga na execução de QA |
| B563 | 7 | B | P | Avisar falha de carga no preflight |
| B564 | 7 | B | P | Avisar falha de carga na telemetria |
| B565 | 7 | B | P | Avisar falha de carga na performance |
| B566 | 7 | B | P | Avisar falha de carga nas evidências de versão |
| B567 | 7 | B | P | Avisar falha de carga na auditoria de RLS |
| B568 | 7 | B | P | Avisar falha de carga nas tentativas de login |
| B569 | 7 | B | P | Avisar falha de carga no consumo de IA |
| B570 | 7 | B | P | Avisar falha de carga nas negações de acesso |
| B571 | 7 | B | P | Avisar falha de carga na auditoria de propriedade |
| B572 | 7 | B | P | Mostrar carregando e erro no painel de negócios |
| B573 | 8 | B | P | Corrigir a tecla mostrada na dica do botão Voltar |
| B574 | 8 | B | P | Corrigir a lista do caminho com mais de três níveis |
| B575 | 8 | B | P | Prender o foco no modo apresentação |
| B576 | 8 | B | P | Fechar com Esc a lista de empresas do mockup |
| B577 | 8 | B | M | Fazer a rolagem automática respeitar "reduzir movimento" |
| B578 | 9 | B | P | Padronizar o texto do título da aba |
| B579 | 9 | B | P | Mostrar o ano com quatro dígitos |
| B580 | 9 | B | P | Escrever "Sicoob" e não "SICOOB" nos textos de tela |
| B581 | 9 | B | P | Escrever abas só com a primeira letra maiúscula |
| B582 | 9 | B | P | Trocar "Role" por "papel" nas telas de acesso |
| B583 | 9 | B | P | Escrever "Nota" no lugar de "Score" no comparador e no Match |
| B584 | 9 | B | P | Tirar emoji de títulos, avisos e da proposta em PDF |
| B585 | 9 | B | M | Usar o caractere de reticências em carregamento e campos |
| B586 | 10 | B | P | Apagar as animações de foguete e as que ninguém usa |
| B587 | 10 | B | P | Apagar os valores de tema que ninguém lê |
| B588 | 10 | B | M | Apagar as classes próprias sem uso de index.css |
| B589 | 10 | B | M | Juntar os 5 arquivos de estilo auxiliares em um |

---

# Propostas além do refinamento

Mudam fluxo, estrutura, marca ou documento entregue ao cliente. Só com decisão do dono; nenhuma entrou nas 150.

**Fluxo e menu**

- "Novo Pedido" no painel do PA, no painel do vendedor e no quadro abre o catálogo, não um pedido. Chamar de "Escolher produtos" deixaria claro o próximo passo.
- Pôr a lista de pedidos antes dos indicadores em `/sicoob/pedidos`: hoje o primeiro pedido começa abaixo da primeira dobra em 1366×768.
- Reunir `/pedidos` e `/sicoob/pedidos` num só lugar.
- Abrir a câmera direto no comprovante de entrega, no celular.

**Percurso**

- Tocar na cor já conclui e troca de tela. Com um só produto é rápido; com vários, um botão "Continuar" evitaria escolha por engano.
- Pôr o comprovante de entrega como primeiro cartão da Logística quando o pedido está em trânsito.

**Componentes**

- Trocar o quadrado de ícone ao lado do título de página por nada ou por ícone solto: hoje só parte das páginas tem; mexe na identidade de cada tela.
- Transformar as tabelas administrativas em cartões no celular em vez de rolagem lateral: muda a estrutura das telas.

**Cor**

- O PDF da proposta comercial usa verde #00c853 e preto (`src/components/pdf/`), fora da marca Sicoob. Trocar muda um documento entregue ao cliente: decisão do dono.
- Reduzir a lista de temas oferecida ao usuário ao que for mantido com contraste conferido.
- O selo "Desenvolvedor" (reward) fica em 4,29:1 no escuro; só o perfil técnico vê.

**Fontes e forma**

- Hospedar as fontes no próprio portal (woff2 com preload) e tirar a dependência do Google.
- Subir também os ícones de 12 px (1.085) para 16 px fora de selos, depois de estabilizar os textos em 12 px.
- Menu Admin com menos itens por nível: 112 links tornam difícil dar um desenho distinto a cada um.
- Verificação automática no CI que recuse z-[…], max-w-[1920px] e transition-all novos (o tamanho de texto já está na E149).

**Estados**

- Aviso global de erro de gravação (`MutationCache.onError` em `query-config.ts`) para as gravações sem tratamento. Reduz trabalho por tela, mas pode duplicar avisos onde já existe tratamento.
- Desfazer por alguns segundos em exclusões leves (modelo, comentário, visão), no lugar de perguntar sempre.
- Trava de CI: proibir `prompt(`, `alert(` e `confirm(` nativos e `return null` em página sem dado.

**Acessibilidade**

- Abrir o menu lateral já com a tela atual visível, rolando até o item ativo. Hoje são 75 controles e o item pode ficar abaixo da dobra.
- Colocar Pedidos e Orçamentos no mesmo padrão de filtro salvo, com um botão "Copiar link desta lista". Depende de E144, B027, B234, B338, B339, B252, B340.
- Rodar uma verificação automática de acessibilidade nas 20 telas mais usadas a cada mudança. Exige mexer no CI, que é decisão do dono.

**Textos**

- Papel "Gestor Singular" (comprador_singular): docs/agentes/regras-dominio.md:14 já registra que o rótulo engana. Trocar o nome do papel é decisão de negócio.
- "Business Analytic": o nome está em inglês incompleto. Renomear o produto é decisão de marca.
- "Permissões", "Papéis" e "Permissões por papel": três telas vizinhas sobre o mesmo assunto. Unir muda a estrutura do menu.
- Dois mecanismos de tela de erro (ErrorBoundary e EnhancedErrorBoundary): unir num só depois de igualar o texto (B411).

**Pesquisa**

- Escolha de densidade pelo usuário (confortável/compacta), como na SAP.
- Fila de aprovação ordenada pelo prazo que vence primeiro.
- Aprovar e recusar em lote.
- Barra fixa no rodapé com Aprovar/Recusar no detalhe.
