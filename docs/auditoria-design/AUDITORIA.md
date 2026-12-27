# AUDITORIA DE REFINAMENTO DE DESIGN — Brindes Sicoob V2

23/12/2026 · `main` `ca36a58` · nenhuma linha do aplicativo foi alterada · padrão em [PADRAO-ALVO.md](PADRAO-ALVO.md) · execução em [PLANO-150.md](PLANO-150.md) · pedido original em [BRIEFING.md](BRIEFING.md)

**Índice:** 1. Resumo para o dono · 2. O que importa neste sistema · 3. Inventário e linha de base · 4. Espaços vazios e quebras · 5. Na cadeira do usuário · 6. Cobertura · 7. Fora de escopo · 8. Não verificado

---

# 1. Resumo para o dono

O sistema faz o que precisa e tem identidade. O que cansa é o acabamento: **de 166 telas, 162 têm algo a corrigir** e 4 passaram. A maioria dos defeitos nasce em poucos lugares comuns (topo, botão, tabela, cores), por isso as primeiras etapas melhoram quase todas as telas de uma vez.

## Notas

Nota de 0 a 10 = média dos percentuais ao lado, dividida por 10. Nenhuma nota é opinião.

| Dimensão | Nota | Números que formam a nota |
|---|---|---|
| Quebras no computador | **4,4** | telas sem quebra a 1366 px 20,8% · a 1920 px 67,9% |
| Quebras no celular | **2,0** | telas sem quebra a 375 px 20,1% |
| Aproveitamento do espaço | **3,2** | telas sem área vazia a 1366 px 39,0% · a 1920 px 25,2% |
| Fontes e tamanhos | **6,7** | textos dentro da escala 72,7% · textos com 12 px ou mais: 75,5% no código, 78,1% na tela · títulos de página até 28 px 54,2% |
| Proporção das listas | **0,4** | listas com 8 linhas à vista 0,0% · listas com linha entre 24 e 49 px 8,3% |
| Espaçamento | **5,2** | espaços na grade de 4 px 84,7% · telas com recuo lateral certo a 1920 px 19,0% |
| Cor e leitura | **7,3** | cor vinda do sistema 89,7% · contraste bom no claro 80,3% · no escuro 48,9% |
| Forma, camadas e movimento | **5,2** | cantos 81,9% · sombras 69,9% · sobreposição de janelas e menus 0,0% · durações 55,0% · ícones 55,5% |
| Botões, campos e tabelas | **4,3** | botões na altura pedida 11,6% · campo e botão vizinhos iguais 5,4% · botões que usam a peça comum 81,0% · tabelas que usam a peça comum 75,4% |
| Aviso de carregando, erro e envio | **4,8** | buscas que tratam carregamento 63,1% · que tratam erro 30,6% · botões que mostram envio 51,0% |
| Acesso e navegação | **4,5** | campos com nome lido por leitor de tela 42,6% · botões com nome 94,4% · cliques que aceitam teclado 33,1% · menu marca 1 item certo 36,2% · filtro guardado no endereço 18,8% |
| Textos e formatos | **3,3** | títulos com maiúscula certa 46,0% · dinheiro pelo formatador oficial 40,0% · erro que diz o que fazer 11,0% · datas no formato base 34,0% |
| **Geral** | **4,3** | média das 12 |

Telas com algum defeito, entre as 159 vistas: 126 no notebook (1366 px), 127 no celular (375 px), 51 no monitor grande (1920 px), 139 no tema escuro. Área vazia sem função: 97 no notebook e 119 no monitor grande. "Defeito" aqui vai de texto cortado a botão fora da tela; a tabela da seção 4 diz qual é cada um. Boa parte se repete em várias telas porque vem de uma peça comum.

## Os 10 piores problemas

1. **"Converter em Pedido" não responde.** O botão da faixa verde do orçamento aprovado não faz nada e, no celular, é o único caminho para virar pedido: a venda aprovada fica parada. No computador, o botão do topo da tela funciona. (E019)
2. **No celular, os botões de decidir saem da tela.** Aprovar orçamento, aprovar pedido e as ações da fila do gestor ficam cortados ou escondidos na lateral. (E021, E044, E047)
3. **Aprovar grava no primeiro toque**, a 8 px de Reprovar, sem perguntar. (E132)
4. **No tema escuro o texto some.** Títulos em verde-escuro sobre fundo escuro e textos de apoio apagados: só 48,9% dos textos medidos têm leitura boa. (E008, E009, E065)
5. **Falha aparece como "R$ 0,00" ou "nenhum pedido".** Quando a internet ou o servidor falha, a verba do PA mostra zero e as listas parecem vazias. Só 30,6% das buscas avisam erro. (E125, E126, E128, E131)
6. **Nenhuma das 36 listas mostra 8 linhas** na tela de notebook. Em 26 das 36 as linhas passam de 64 px (o alvo é 37 a 49), e há blocos demais antes delas. (E084, E097, E106, E111)
7. **O topo do sistema não cabe no notebook**: aparece rolagem lateral e o menu do usuário é cortado. (E002)
8. **Orçamento novo abre numa vitrine de modelos.** O formulário começa quase uma tela abaixo no notebook e mais de três no celular. (E098)
9. **No catálogo os cartões espremem preço, nome e botão.** O preço atropela o selo de estoque e o botão mostra "onar ao orç". (E022, E023, E025, E031)
10. **O cliente que abre a proposta não vê o próximo passo.** Ao tocar em Aprovar, a assinatura abre abaixo, fora da vista, e o valor sai em formato americano. (E053, E056, E113)

## O que o usuário vai perceber

- **Comprador do PA:** acha o orçamento sem descer a tela, vê o saldo certo ou um aviso claro de falha, e converte em pedido no celular.
- **Gestor da Singular:** aprova pelo celular com o botão à vista, confirma antes de gravar e vê 8 pedidos por vez em vez de 4.
- **Vendedor:** lê preço e nome no cartão, abre o orçamento direto no formulário e sabe em que etapa o cliente está.
- **Cliente:** abre o link no celular, lê o valor em reais, entende se está aprovando ou recusando e assina sem procurar.
- **Todos:** menos rolagem, botões e campos da mesma altura, letra de pelo menos 12 px em produtos, orçamentos, páginas principais e etiquetas (as demais telas estão no backlog), tema escuro legível e o menu mostrando onde a pessoa está.

## Como foi visto (leia antes de confiar nas fotos)

- **Site publicado na Vercel:** abri de verdade as telas públicas — login, redefinir senha e página não encontrada. O link "Esqueci minha senha" invisível no tema escuro foi confirmado lá. A última versão publicada (`ce917dc`) tem o mesmo código de telas desta base.
- **Telas internas:** não há login de teste no ambiente, e pela regra não pedi senha. Elas foram abertas em uma **cópia local do mesmo código, com servidor FALSO e dados FICTÍCIOS**, principalmente no perfil técnico, que vê tudo, e parte com cada papel. Quantidades, nomes e valores das fotos não são reais.
- **Larguras e cenários:** 375, 1366 e 1920 px no claro; 1366 no escuro; e, conforme a tela, nomes de 80 caracteres e valores de 9 dígitos, lista vazia, 1 item e centenas de itens.
- 7 telas não puderam ser vistas e estão marcadas **NÃO VERIFICADO VISUALMENTE**.

---

# 2. O que importa neste sistema

## 2.1 Para que serve

Portal de compras de brindes do Sicoob. Um Ponto de Atendimento (PA) escolhe produtos no catálogo, monta um orçamento e o transforma em pedido, dentro de uma verba mensal. A Singular aprova, consolida pedidos de vários PAs e acompanha produção, entrega e recebimento. Em volta disso há ferramentas de venda (simulador, mockup, kits, comparação), inteligência comercial e administração.

## 2.2 Perfis

| Perfil | O que faz | Tela de entrada | Rotas que abre (de 166) |
|---|---|---|---|
| agente | Cria orçamentos e atende clientes na sua alçada | `/` | 56 |
| comprador_pac e gerente_pa | Compram e controlam a verba do PA | `/dashboard-pa` | 63 |
| comprador_singular | Aprova e consolida os pedidos da Singular | `/gestor/orcamentos` | 78 |
| gestor_compras | O mesmo, mais a distribuição de verba | `/gestor/orcamentos` | 79 |
| vendedor | Atendimento comercial e carteira | `/sicoob/vendas` | 61 |
| supervisor | Aprova descontos, gerencia equipe e operação | `/admin/usuarios` | 119 |
| dev | Acesso técnico; vê tudo | `/admin/telemetria` | 143 |

Mais 23 rotas públicas (login, convite, links de cliente, 403 e 404). Fonte: `src/lib/access/role-policy.ts`, `src/lib/auth/auth-utils.ts`, `src/lib/roles.ts`.

**Por que agrupei:** `comprador_pac` e `gerente_pa` têm a mesma tela de entrada e aparecem juntos nas 25 regras de rota Sicoob: diferença de 0 rotas. `comprador_singular` e `gestor_compras` diferem em 1 rota (`/gestor/verbas`). A diferença de alçada entre eles é decidida no servidor e não foi verificada aqui.

## 2.3 Tarefas frequentes por perfil

### Agente
| # | Tarefa | Passo a passo (tela → ação → tela) e onde está o botão | Olha primeiro | Ação principal |
|---|---|---|---|---|
| 1 | Montar orçamento a partir do produto | `/` ou `/filtros` → clica no produto (`src/components/catalog/CatalogContent.tsx:230`, `src/pages/FiltersPage.tsx:429`) → `/produto/:id` → "Orçamento" (`src/pages/product-detail/ProductDetailHeroSections.tsx:211`) e escolhe a cor → `/orcamentos/novo` (`src/pages/product-detail/ProductDetailHeroSections.tsx:214`) → escolhe cliente e contato, acrescenta item em "Produto" (`src/pages/QuoteBuilderPage.tsx:222`) → "Criar" (`src/components/quotes/QuoteBuilderSummaryColumn.tsx:287`) → `/orcamentos/:id` (`src/hooks/useQuoteBuilderState.ts:550`) | Produto: foto, preço, estoque. Orçamento: itens e total | "Orçamento" no produto; botão grande do resumo no orçamento |
| 2 | Juntar itens no carrinho e gerar o orçamento | `/loja` → "Adicionar ao orçamento" (`src/pages/sicoob/StorePage.tsx:197`) ou `/produto/:id` → "Carrinho" (`src/pages/product-detail/ProductDetailHeroSections.tsx:209`) → "Seguir para o orçamento" (`src/pages/sicoob/StorePage.tsx:106`) ou carrinho do topo → "Ver todos" (`src/components/cart/CartHeaderButton.tsx:251`) → `/carrinhos` → "Gerar Orçamento" (`src/pages/seller-carts/CartSidebar.tsx:115`) → confirma (`src/pages/SellerCartsPage.tsx:548`) → `/orcamentos/novo` (`src/pages/seller-carts/useSellerCartsPage.ts:229`) | Subtotal e itens do carrinho da empresa | "Gerar Orçamento" |
| 3 | Achar e retomar um orçamento | menu Orçamentos → Meus Orçamentos (`src/components/layout/SidebarReorganized.tsx:186`) → `/meus-orcamentos` → clica na linha (`src/components/quotes/QuotesConfigurableList.tsx:235`) → `/orcamentos/:id` | Cliente, status e total | Abrir a linha; "Novo Orçamento" no topo (`src/pages/MeusOrcamentos.tsx:31`) |
| 4 | Enviar a proposta ao cliente | `/orcamentos/:id` → "Enviar ao cliente" (`src/pages/QuoteViewPage.tsx:111`); o cliente abre `/proposta/:token` (`src/pages/quote-view/QuoteBitrixSync.ts:43`) | Status, validade e total | "Enviar ao cliente" |
| 5 | Acompanhar pedido comum | `/dashboard` → atalho de pedidos (`src/components/dashboard/QuickActionsPanel.tsx:64`) → `/pedidos` → abre (`src/pages/OrdersPage.tsx:148`) → `/pedidos/:id` | Status e previsão | Abrir o pedido |
| 6 | Consultar cliente | `/clientes` → clica no cliente (`src/pages/ClientsPage.tsx:522`) → `/clientes/:id` → pedido (`src/pages/ClientDetailPage.tsx:292`) | Pedidos, LTV e último pedido | Abrir o cliente |

### Comprador PAC e Gerente PA
| # | Tarefa | Passo a passo (tela → ação → tela) e onde está o botão | Olha primeiro | Ação principal |
|---|---|---|---|---|
| 1 | Ver saldo e situação do PA (tela de entrada) | login → `/dashboard-pa` (`src/lib/auth/auth-utils.ts:70`) → linha em "Últimas Movimentações" (`src/pages/sicoob/PADashboardPage.tsx:174`) → `/sicoob/pedidos/:id` | Saldo Disponível (`src/pages/sicoob/PADashboardPage.tsx:101`) | "Novo Pedido" (`src/pages/sicoob/PADashboardPage.tsx:49`) |
| 2 | Fazer um pedido do PA | `/dashboard-pa` → "Novo Pedido" (`src/pages/sicoob/PADashboardPage.tsx:48`) → `/filtros` → produto (`src/pages/FiltersPage.tsx:429`) → "Orçamento" (`src/pages/product-detail/ProductDetailHeroSections.tsx:211`) → `/orcamentos/novo` → "Produto" (`src/pages/QuoteBuilderPage.tsx:222`) → salva (`src/components/quotes/QuoteBuilderSummaryColumn.tsx:287`) → `/orcamentos/:id` (`src/hooks/useQuoteBuilderState.ts:550`) | Preço unitário, mínimo e total | Botão grande do resumo |
| 3 | Pedir aprovação da Singular | `/orcamentos/:id` → "Solicitar aprovação da Singular" (`src/components/quotes/QuoteSingularRequestButton.tsx:50`); sem ela, "Enviar ao cliente" fica travado (`src/pages/QuoteViewPage.tsx:111`) | Status do orçamento e motivo da devolução, se houve | "Solicitar aprovação da Singular" |
| 4 | Pedir aumento de verba | `/dashboard-pa` → "Solicitar Aumento de Limite" (`src/pages/sicoob/PADashboardPage.tsx:242`) → `/pa/verba` → "Aumento de Limite" (`src/pages/sicoob/PAWalletPage.tsx:239`) → valor e justificativa → "Enviar Solicitação" (`src/pages/sicoob/PAWalletPage.tsx:276`) → aba Solicitações (`src/pages/sicoob/PAWalletPage.tsx:410`) | Saldo Disponível (`src/pages/sicoob/PAWalletPage.tsx:186`) | "Aumento de Limite" |
| 5 | Acompanhar pedidos | menu Operações → Pedidos (`src/components/layout/SidebarReorganized.tsx:158`) → `/sicoob/pedidos` → busca/filtra → clica no cartão (`src/pages/sicoob/orders/OrdersPage.tsx:318`) → `/sicoob/pedidos/:id` | Número, status, PA, valor e prazo (SLA) | Abrir o pedido (a tela destaca "Novo Pedido") |
| 6 | Conferir entrega e anexar comprovante | `/sicoob/pedidos/:id` → aba de logística → cartão "Comprovante de entrega" (`src/components/sicoob/orders/OrderLogisticsTab.tsx:99`), liberado só em trânsito/logística (`src/components/sicoob/orders/OrderLogisticsTab.tsx:109`) | Rastreio e status | Enviar a foto |
| 7 | Registrar recebimento de compra consolidada | menu → Agregados e recebimentos (`src/components/layout/SidebarReorganized.tsx:163`) → `/gestor/agregados` → "Receber" (`src/pages/sicoob/GestorConsolidatedOrdersPage.tsx:673`) → "Registrar recebimento" (`src/pages/sicoob/GestorConsolidatedOrdersPage.tsx:418`) | Quantidade que falta receber | "Receber" |
| 8 | Transformar orçamento aprovado em pedido | `/orcamentos/:id` (só aparece com status aprovado) → "Converter em Pedido" (`src/components/quotes/QuoteConvertToOrder.tsx:50`) → "Confirmar Conversão" (`src/components/quotes/QuoteConvertToOrder.tsx:72`) → `/sicoob/pedidos/:id` (`src/components/quotes/QuoteConvertToOrder.tsx:31`) | Status do orçamento | "Converter em Pedido" |

### Comprador da Singular e Gestor de Compras
| # | Tarefa | Passo a passo (tela → ação → tela) e onde está o botão | Olha primeiro | Ação principal |
|---|---|---|---|---|
| 1 | Aprovar solicitações dos PAs (tela de entrada) | login → `/gestor/orcamentos` (`src/lib/auth/auth-utils.ts:67`) → lista (`src/pages/GestorOrcamentos.tsx:93`) → linha (`src/components/quotes/QuotesConfigurableList.tsx:235`) → `/orcamentos/:id` → "Aprovar" / "Reprovar" / "Ajustar" (`src/components/quotes/QuoteSingularApprovalActions.tsx:71`, `src/components/quotes/QuoteSingularApprovalActions.tsx:69`, `src/components/quotes/QuoteSingularApprovalActions.tsx:67`) | Quantos aguardam, PA e valor | "Aprovar" |
| 2 | Decidir a fila de aprovação de pedidos | `/gestor` → "Aprovações" (`src/pages/sicoob/GestorDashboardPage.tsx:230`) → `/gestor/aprovacoes` → aprova na linha (`src/pages/sicoob/GestorApprovalsPage.tsx:373`), rejeita (`src/pages/sicoob/GestorApprovalsPage.tsx:355`) ou abre o pedido (`src/pages/sicoob/GestorApprovalsPage.tsx:336`) | PA, valor, excesso sobre a verba e motivo | Aprovar |
| 3 | Acompanhar pedidos | menu Operações → Pedidos (`src/components/layout/SidebarReorganized.tsx:158`) → `/sicoob/pedidos` → busca/filtra → clica no cartão (`src/pages/sicoob/orders/OrdersPage.tsx:318`) → `/sicoob/pedidos/:id` | Número, status, PA, valor e prazo (SLA) | Abrir o pedido (a tela destaca "Novo Pedido") |
| 4 | Mover pedidos no quadro | menu → Acompanhamento (`src/components/layout/SidebarReorganized.tsx:159`) → `/sicoob/pedidos/kanban` → arrasta ou abre o cartão (`src/pages/sicoob/orders/OrdersKanbanPage.tsx:490`) | Coluna com mais cartões e atrasos | Arrastar o cartão |
| 5 | Consolidar pedidos de vários PAs | `/gestor/agregados` → "Nova consolidação" (`src/pages/sicoob/GestorConsolidatedOrdersPage.tsx:313`) → marca pedidos → "Consolidar N pedido(s)" (`src/pages/sicoob/GestorConsolidatedOrdersPage.tsx:380`) → "Confirmar despacho" (`src/pages/sicoob/GestorConsolidatedOrdersPage.tsx:577`) | Pedidos elegíveis e total | "Nova consolidação" |
| 6 | Ver indicadores da Singular | `/gestor` → "Relatórios" (`src/pages/sicoob/GestorDashboardPage.tsx:290`) → `/relatorios/sicoob` | Gasto por PA contra a verba | Exportar (`src/pages/sicoob/reports/SicoobReportsPage.tsx:335`) |
| 7 | Convidar pessoas da Singular | menu → Convites institucionais (`src/components/layout/SidebarReorganized.tsx:106`) → `/gestor/convites` → preenche e envia (`src/pages/sicoob/SicoobInvitationsPage.tsx:552`) → copia o link (`src/pages/sicoob/SicoobInvitationsPage.tsx:522`) | Convites pendentes | Enviar o convite |
| 8 (só gestor_compras) | Distribuir verba dos PAs | menu → Verbas dos PAs (`src/components/layout/SidebarReorganized.tsx:118`) → `/gestor/verbas` → "Alocar Verba" (`src/pages/admin/sicoob/tabs/BudgetsTab.tsx:557`) → "Confirmar Alocação" (`src/pages/admin/sicoob/tabs/BudgetsTab.tsx:641`) | Teto da Singular e saldo de cada PA | "Alocar Verba" |

### Vendedor
| # | Tarefa | Passo a passo (tela → ação → tela) e onde está o botão | Olha primeiro | Ação principal |
|---|---|---|---|---|
| 1 | Ver como estão meus pedidos (tela de entrada) | login → `/sicoob/vendas` (`src/lib/auth/auth-utils.ts:72`) → pedido recente (`src/pages/sicoob/orders/SellerPanelPage.tsx:105`) → `/sicoob/pedidos/:id` | Aguardando, aprovados e rejeitados | "Novo Pedido" (`src/pages/sicoob/orders/SellerPanelPage.tsx:69`) |
| 2 | Montar orçamento a partir do produto | `/` ou `/filtros` → clica no produto (`src/components/catalog/CatalogContent.tsx:230`, `src/pages/FiltersPage.tsx:429`) → `/produto/:id` → "Orçamento" (`src/pages/product-detail/ProductDetailHeroSections.tsx:211`) e escolhe a cor → `/orcamentos/novo` (`src/pages/product-detail/ProductDetailHeroSections.tsx:214`) → escolhe cliente e contato, acrescenta item em "Produto" (`src/pages/QuoteBuilderPage.tsx:222`) → "Criar"; se o desconto passar da alçada, "Solicitar Aprovação" (`src/components/quotes/QuoteBuilderSummaryColumn.tsx:287`) → `/orcamentos/:id` (`src/hooks/useQuoteBuilderState.ts:550`) | Produto: foto, preço, estoque. Orçamento: itens e total | "Orçamento" no produto; botão grande do resumo no orçamento |
| 3 | Juntar itens no carrinho e gerar o orçamento | `/loja` → "Adicionar ao orçamento" (`src/pages/sicoob/StorePage.tsx:197`) ou `/produto/:id` → "Carrinho" (`src/pages/product-detail/ProductDetailHeroSections.tsx:209`) → "Seguir para o orçamento" (`src/pages/sicoob/StorePage.tsx:106`) ou carrinho do topo → "Ver todos" (`src/components/cart/CartHeaderButton.tsx:251`) → `/carrinhos` → "Gerar Orçamento" (`src/pages/seller-carts/CartSidebar.tsx:115`) → confirma (`src/pages/SellerCartsPage.tsx:548`) → `/orcamentos/novo` (`src/pages/seller-carts/useSellerCartsPage.ts:229`) | Subtotal e itens do carrinho da empresa | "Gerar Orçamento" |
| 4 | Pedir aprovação de desconto | `/orcamentos/novo` com desconto acima do limite → botão vira "Solicitar Aprovação" (`src/components/quotes/QuoteBuilderSummaryColumn.tsx:269`) → "Enviar para Aprovação" (`src/components/quotes/QuoteBuilderSummaryColumn.tsx:299`) | Desconto real e margem | "Solicitar Aprovação" |
| 5 | Enviar a proposta e cobrar resposta | `/orcamentos/:id` → "Enviar ao cliente" (`src/pages/QuoteViewPage.tsx:111`) ou "Gerar Link de Aprovação" (`src/components/quotes/QuoteApprovalLinkCard.tsx:75`); no celular, a barra fixa do orçamento (`src/pages/QuoteViewPage.tsx:192`) | Status e se o cliente já abriu | "Enviar ao cliente" |
| 6 | Transformar orçamento aprovado em pedido | `/orcamentos/:id` (só aparece com status aprovado) → "Converter em Pedido" (`src/components/quotes/QuoteConvertToOrder.tsx:50`) → "Confirmar Conversão" (`src/components/quotes/QuoteConvertToOrder.tsx:72`) → `/sicoob/pedidos/:id` (`src/components/quotes/QuoteConvertToOrder.tsx:31`) | Status do orçamento | "Converter em Pedido" |
| 7 | Cuidar da carteira | `/vendedor/dashboard` → clientes (`src/pages/sicoob/vendedor/SellerDashboardPage.tsx:33`) → `/clientes` → cliente (`src/pages/ClientsPage.tsx:522`) | Quem está sem comprar | Novo orçamento (`src/pages/sicoob/vendedor/SellerDashboardPage.tsx:38`) |

### Supervisor
| # | Tarefa | Passo a passo (tela → ação → tela) e onde está o botão | Olha primeiro | Ação principal |
|---|---|---|---|---|
| 1 | Responder pedidos de desconto | selo do topo (`src/components/admin/DiscountApprovalHeaderBadge.tsx:65`) ou menu (`src/components/layout/SidebarReorganized.tsx:306`) → `/admin/usuarios?tab=discounts` → aprovar (`src/components/admin/DiscountManagementPanel.tsx:577`) ou rejeitar (`src/components/admin/DiscountManagementPanel.tsx:581`) → confirma (`src/components/admin/DiscountManagementPanel.tsx:518`) | Vendedor, desconto pedido e limite | Aprovar |
| 2 | Cadastrar ou trocar papel de usuário (tela de entrada) | login → `/admin/usuarios` (`src/lib/auth/auth-utils.ts:64`) → "Novo Usuário" (`src/pages/admin/AdminUsuariosPage.tsx:376`) ou "Alterar Role" na linha (`src/components/admin/users/UserTable.tsx:34`) | Nome e papel atual | "Novo Usuário" |
| 3 | Aprovar pedido fora da verba | igual à tarefa 2 do gestor (`/gestor/aprovacoes`) | PA, valor e excesso | Aprovar |
| 4 | Acompanhar pedidos | menu Operações → Pedidos (`src/components/layout/SidebarReorganized.tsx:158`) → `/sicoob/pedidos` → busca/filtra → clica no cartão (`src/pages/sicoob/orders/OrdersPage.tsx:318`) → `/sicoob/pedidos/:id` | Número, status, PA, valor e prazo (SLA) | Abrir o pedido (a tela destaca "Novo Pedido") |
| 5 | Ajustar verba | menu Financeiro → Verbas (`src/components/layout/SidebarReorganized.tsx:375`) → `/admin/verbas` → nova verba (`src/pages/admin/AdminVerbasPage.tsx:326`) ou editar (`src/pages/admin/AdminVerbasPage.tsx:383`) | PA, mês e valor | Nova verba |
| 6 | Manter Singulares e PAs | menu Estrutura → Singulares (`src/components/layout/SidebarReorganized.tsx:347`) → `/admin/singulares` → incluir (`src/pages/admin/AdminSingularesPage.tsx:121`) → PAs (`src/pages/admin/AdminSingularesPage.tsx:217`) → `/admin/pas` → incluir (`src/pages/admin/AdminPAsPage.tsx:116`) | Nome, código e vínculo | Incluir |
| 7 | Consultar cadastro de produto | `/admin/cadastros` → aba Produtos (`src/pages/admin/AdminCadastrosPage.tsx:79`) → ficha nova (`src/pages/admin/AdminCadastrosPage.tsx:68`) | Nome, SKU e fornecedor | Abrir a ficha |

### Dev
| # | Tarefa | Passo a passo (tela → ação → tela) e onde está o botão | Olha primeiro | Ação principal |
|---|---|---|---|---|
| 1 | Ver lentidão e erros (tela de entrada) | login → `/admin/telemetria` (`src/lib/auth/auth-utils.ts:62`) → filtra → exporta CSV (`src/pages/admin/AdminTelemetriaPage.tsx:294`) | Consultas lentas e com erro | Atualizar |
| 2 | Testar integrações | menu → Conexões (`src/components/layout/SidebarReorganized.tsx:380`) → `/admin/conexoes` → testar todas (`src/components/admin/connections/ConnectionsOverviewTable.tsx:286`) ou uma (`src/components/admin/connections/ConnectionsOverviewTable.tsx:225`) | O que está fora do ar | Testar |
| 3 | Investigar acesso negado | `/admin/rls-denials` (`src/components/layout/SidebarReorganized.tsx:395`) → filtra por e-mail (`src/pages/admin/RlsDenialsAdminPage.tsx:405`) → Segurança (`src/pages/admin/RlsDenialsAdminPage.tsx:307`) | Quem, qual tabela, quando | Filtrar |
| 4 | Investigar login | `/admin/login-attempts` (`src/components/layout/SidebarReorganized.tsx:407`) → filtra por e-mail (`src/pages/admin/AdminLoginAttemptsPage.tsx:96`) | Falhas recentes | Filtrar |
| 5 | Preparar e conferir o ambiente de QA | `/admin/qa/preflight` (`src/components/layout/SidebarReorganized.tsx:434`) → verificar (`src/pages/admin/qa/PreflightPage.tsx:87`) → "Executar Seed QA" (`src/pages/admin/qa/PreflightPage.tsx:101`) | Itens reprovados | Verificar |
| 6 | Conferir como um papel enxerga o produto | abre as mesmas telas dos outros perfis: é o único que entra nas 143 rotas autenticadas | A tela do papel | — |

## 2.4 Onde é usado (o que o código indica)

| Contexto | Evidência | Leitura |
|---|---|---|
| Celular | Barra inferior só abaixo de 1024 px (`src/components/mobile/SmartMobileNav.tsx:182`), com botão central de ações; "Carrinhos" dá lugar a "Pedidos" para quem tem acesso (`src/components/mobile/SmartMobileNav.tsx:55`). Atalhos por papel: Pedidos, Vendas, Verba, Kanban (`src/lib/navigation/mobile-nav-roles.ts:13`) | Consulta e aprovação em pé/na agência |
| Aplicativo instalado | Manifesto `standalone`, retrato (`public/manifest.json:6`, `public/manifest.json:9`); registro do service worker (`src/lib/sw-register.ts:11`); tela `/instalar` | Ícone na tela inicial do celular |
| Foto do comprovante (POD) | Escolha de arquivo com ícone de câmera (`src/components/sicoob/orders/OrderLogisticsTab.tsx:99`). `rg 'capture='` em src: 0; a câmera não abre direto | Recebimento, provavelmente no celular |
| Quadro (kanban) | Arrastar em `/sicoob/pedidos/kanban` e `/orcamentos/kanban` | Escritório, tela larga e mouse |
| Computador do escritório | Menu lateral fixo, atalhos de teclado (Alt+N, Alt+O, Alt+R… em `src/components/layout/SidebarReorganized.tsx:182`), tabelas, exportação e impressão | Uso principal de gestor, supervisor e dev |

## 2.5 Reconhecimento técnico

| Item | O que é |
|---|---|
| Base | React 18.3, TypeScript 5.9, Vite 6.4, react-router-dom 7.18 (`package.json`) |
| Interface | Tailwind 3.4 + componentes no estilo shadcn sobre Radix (27 pacotes `@radix-ui/*`), ícones lucide-react, animação framer-motion 11, gráficos recharts 2, avisos sonner, arrastar com dnd-kit |
| Dados e formulários | TanStack Query 5, Supabase JS 2, react-hook-form 7 + zod 4, zustand 4 |
| Tokens (origem) | `src/index.css` (2.395 linhas, 306 linhas que declaram variável CSS), mapeados em `tailwind.config.ts` (323 linhas) |
| Tokens (o que vale na tela) | `src/lib/theme-presets.ts` aplica o preset `corporate` direto no `<html>` e vence o CSS (`src/lib/theme-presets.ts:992`); raio padrão 14 px (`src/lib/theme-presets.ts:947`) |
| CSS extra | 5 arquivos em `src/styles/`, 1.386 linhas (animations, design-polish, motion-tokens, performance-polish, responsive), mais `src/App.css` (124) |
| Fontes | Google Fonts por `<link>` sem bloquear a página (`index.html:22`): Plus Jakarta Sans, Outfit e Inter, com `display=swap`; nenhum arquivo de fonte local. Inter só serve às skins GX (`src/lib/theme-presets.ts:631`), mas entra no pedido de estilos de todos (o arquivo da fonte só baixa quando é usado) |
| Estrutura | `MainLayout` + `SidebarReorganized` + `Header` envolvem todas as rotas autenticadas |

### Componentes compartilhados (quantos arquivos importam cada um)

| Pasta | Arquivos | Sem nenhum importador | Os mais usados |
|---|---|---|---|
| `src/components/ui` | 58 | 0 pela busca de texto; pela árvore do código há peças sem uso (seção 6) | button.tsx 706 · badge.tsx 561 · card.tsx 440 · input.tsx 302 · skeleton.tsx 188 · label.tsx 177 · select.tsx 159 · dialog.tsx 158 · tooltip.tsx 150 · scroll-area.tsx 95 · table.tsx 90 · textarea.tsx 78 · switch.tsx 67 · tabs.tsx 56 |
| `src/components/common` | 29 | 3: GlassElements.tsx, ImageWithFallback.tsx, StatusTimeline.tsx | SelectionCheckbox.tsx 12 · BackButton.tsx 8 · ConfirmDialog.tsx 8 · PrivateStorageImage.tsx 8 · UnsavedChangesDialog.tsx 3 |
| `src/components/layout` | 19 | 1: PageHeader.tsx | PermissionsError.tsx 3 · AdminRoute.tsx 2 · Header.tsx 2 · MainLayout.tsx 2 · MfaGate.tsx 2 |

Prontos mas quase sem uso: `ui/EmptyState` 9 arquivos, `ui/KpiCard` 6, `ui/StatCard` 2, `ui/StatusBadge` 1, `ui/pagination` 1, `ui/LoadingState` 1. (Conta importadores em `src/`, sem testes e sem linhas comentadas.)

### Feito à mão em vez do compartilhado

Contagem em 1228 arquivos .tsx fora de `components/ui`, sem testes. O campo nativo inclui os seletores de arquivo escondidos, que são legítimos; a tabela nativa inclui o PDF.

| Peça | Feitas à mão | Arquivos | Compartilhadas | Arquivos | % à mão | Onde mais aparece |
|---|---|---|---|---|---|---|
| Botão | 479 | 263 | 2037 | 697 | 19,0% (479/2516) | components/dev/BridgeMetricsOverlay.tsx (8); components/presentation/PresentationMode.tsx (8); pages/sicoob/StorefrontDemoPage.tsx (8) |
| Campo de texto | 44 | 41 | 712 | 296 | 5,8% (44/756) | components/admin/suppliers-manager/SupplierFormDialog.tsx (3); components/sicoob/orders/OrderInvoicesTab.tsx (2); components/admin/ImageUploadButton.tsx (1) |
| Lista de opções | 12 | 10 | 234 | 158 | 4,9% (12/246) | components/admin/products/new-supplier/tabs/AddressTab.tsx (2); components/admin/suppliers-manager/SupplierFormDialog.tsx (2); components/admin/cms/CmsSectionFormDialog.tsx (1) |
| Texto longo | 2 | 2 | 88 | 74 | 2,2% (2/90) | components/ai/AIChat.tsx (1); components/expert/chat/ChatInputBar.tsx (1) |
| Tabela | 44 | 33 | 104 | 87 | 29,7% (44/148) | components/admin/telemetry/AppHealthDashboard.tsx (5); components/pdf/proposal/ProposalTotals.tsx (4); pages/admin/ai-usage/AiTables.tsx (3) |
| Cartão | 72 | 55 | 889 | 436 | 7,5% (72/961) | components/common/ContextualSkeleton.tsx (7); pages/admin/KitTemplatesMetricsPage.tsx (4); components/bi/BIBriefingMode.tsx (2) |

| Peça recriada localmente | Definições | Nomes diferentes | Compartilhado que já existe |
|---|---|---|---|
| Cartão de indicador | 43 | 23 | `ui/KpiCard`, `ui/StatCard` |
| Estado vazio | 50 | 44 | `ui/EmptyState` |
| Selo de status | 23 | 10 | `ui/StatusBadge` |
| Paginação | 10 | 9 | `ui/pagination` |
| Cabeçalho de página | 7 | 4 | `layout/PageHeader` |

Estes números vêm de busca por texto e a tabela inclui o PDF; os do tema Componentes (seção 3) vêm da árvore do código, sem o PDF. Por isso botões (2.037 e 2.048) e tabelas (44 e 34) diferem.

A busca é pelo nome da função (ex.: `MetricCard`, `EmptyResults`); inclui dicas de gráfico com nome parecido e não pega peça escrita direto no JSX. Leia como ordem de grandeza.

## 2.6 Linha de base

| Indicador | Hoje |
|---|---|
| Rotas que são tela de trabalho | 86,7% (144/166) |
| Rotas de vitrine | 13,3% (22/166) |
| Peso A (tarefa frequente) | 22,3% (37/166) |
| Peso B (eventual) | 41,0% (68/166) |
| Peso C (administração/dev) | 36,7% (61/166) |
| Arquivos de página com título (`<h1>`) escrito à mão | 89,9% (134/149) |
| Arquivos de página que usam o `PageHeader` compartilhado | 0,0% (0/149) |
| Botões feitos à mão | 19,0% (479/2516) |
| Tabelas feitas à mão | 29,7% (44/148) |
| Compartilhados sem uso (ui + common + layout) | 18,3% (20/109, detalhe na seção 6) |
| Telas A medidas com título acima do teto de 28 px | 57,1% (16/28) |

## 2.7 Como produtos maduros resolvem

Lido em 23/12/2026. Serve de **referência de proporção, não de cópia**.

### Quem foi comparado e por quê

| Produto | Por que se parece com o nosso | O que foi lido | Limite |
|---|---|---|---|
| **SAP Fiori** (Horizon) | Compras corporativas com aprovação e verba | Guia público de design + código aberto do SAPUI5 e do tema | Escala de fonte lida na página v1.108; os mesmos valores estão no tema atual publicado |
| **Shopify Admin / B2B** (Polaris) + tema de loja Dawn | Catálogo, pedido B2B, rascunho para revisão | Código aberto do Polaris React, guias atuais do shopify.dev e código do Dawn | O **Polaris React está arquivado e sem manutenção**; foi sucedido pelos Web Components (out/2025). Vale como medida histórica do Admin, não como versão corrente |
| **IBM Carbon** | Sistema de telas de trabalho densas (tabela, formulário, painel) | Páginas de especificação e a fonte delas no GitHub | Genérico: não trata aprovação nem catálogo |
| **Amazon Business** (só aprovação) | Compra B2B com aprovador | Página de treinamento e nota de versão | Não publica medidas em px |

Convenções: **lido** = número escrito na página ou no arquivo do link; **calculado** = soma nossa de números lidos; **não confirmado** = não achamos publicado. 1rem = 16px (a própria SAP declara essa base). Os links do GitHub abrem o mesmo arquivo que foi lido na versão bruta (raw); podem mudar de linha com o tempo. Os links do GitHub, da SAP e da ajuda da Shopify respondem 403 ao teste automático feito daqui; o conteúdo foi lido por outra via (raw ou leitor de páginas), e a abertura no navegador não foi testada.

### Veredito em uma linha

**Nenhum valor do padrão-alvo está fora do praticado.** O que está fora é o **hoje**: a linha de tabela mediana de 26 das 36 telas de lista medidas passa de 64px, a maior altura que o Carbon admite (e só para linha com dois textos). Houve um ajuste de redação no padrão-alvo, já feito (altura de linha, abaixo).

### 1. Lista / tabela

| Medida | SAP Fiori | Shopify Polaris | IBM Carbon | Nosso alvo | Leitura |
|---|---|---|---|---|---|
| Altura da linha | 48 toque / 32 mouse / 24 condensado, + 1 de borda ([código][s-tab]) — lido | texto 20 + 6 + 6 = **32** ([célula][p-it], [tokens][p-text]) — calculado | 24 / 32 / 40 / 48 / 64 ([estilo][c-dt]) — lido | px-3 py-2, "~44" | Dentro (entre 32 e 48) |
| Linha com 2 textos | não confirmado | não confirmado | 64, "só recomendada se houver duas linhas de conteúdo" ([estilo][c-dt]) | teto de 64 | Igual |
| Altura do cabeçalho | não confirmado | não confirmado (só o respiro: 8 em cima e embaixo) | igual à da linha: "use a mesma altura para cabeçalho e linhas" ([uso][c-dtu]) | 40 | Dentro; difere poucos px da linha |
| Fonte da linha | 14 ("tamanho padrão em botões, campos e tabelas", [tipografia][s-typ]) | 13/20 | 14, peso 400 | 14/20 | Igual a dois dos três |
| Fonte do cabeçalho | não confirmado | 12, peso médio, cor secundária ([célula][p-it]) | 14, peso 600 | 12, peso 500 | Igual ao Polaris |
| Respiro lateral da célula | não confirmado | 6 (12 nas pontas) | 16 | 12 | Dentro |
| Número | à direita "para que os valores sejam comparáveis"; código fica à esquerda ([tabela][s-rt]) | opção de alinhar ao fim | não confirmado | à direita, tabular-nums | Igual |
| Data | à direita ([tabela][s-rt]) | não confirmado | não confirmado | não definido | Só a SAP faz; não é motivo para mudar |
| Situação (status) | à esquerda ([tabela][s-rt]) | etiqueta na coluna Status ([índice][sh-idx]) | — | — | Etiqueta à esquerda |
| Cabeçalho fixo | "mantenha os cabeçalhos de coluna fixos" ([tabela][s-rt]) | não confirmado | não confirmado | fixo | Igual à SAP |
| Título de coluna longo | trunca se a coluna é ajustável; senão quebra | sem quebra | 2 linhas, depois corta com dica ao passar o mouse ([uso][c-dtu]) | truncar com tooltip | Igual |
| Botão de menu na linha | não confirmado | não confirmado | **32** ([estilo][c-dt]) | 32 (h-8) existe na escala | **Usar 32 dentro da linha** |

### 2. Formulário

| Medida | SAP Fiori | Shopify Polaris | IBM Carbon | Nosso alvo | Leitura |
|---|---|---|---|---|---|
| Altura do campo | 36 toque / 26 mouse ([tema][s-tema]) — lido | 32 ([global][p-glob]) — lido | 32 / **40 padrão** / 48 ([uso][c-tiu]) — lido | 32 / 36 / **40** | 40 = padrão do Carbon |
| Altura do botão | não confirmado para o botão em si | médio: 32 no celular, 28 no computador; grande: 36 e 32 ([botão][p-btn]) | 24 / 32 / 40 / 48 ([botão][c-btn]) | 32 / 36 / 40 | Dentro |
| Campo e botão juntos | não misturar densidades na mesma página ([densidade][s-den]) | — | "altura de campo consistente ao combinar componentes na mesma página" ([uso][c-tiu]) | iguais | Igual |
| Toque | **44** ([densidade][s-den]) | — | — | 44 | Igual |
| Fonte do campo | 14 | **16 no celular, 13 no computador** ([campo][p-tf]) | 14 | 14; ≥16 no celular | Igual à lógica do Polaris |
| Rótulo | acima do campo: "a opção mais usável" ([formulário][s-form]) | acima, 13 ([rótulo][p-lab]) | acima, 12, a 8 do campo ([estilo][c-ti], [padrão][c-form]) | 14, peso 500 | Dentro (12 a 14) |
| Erro | mensagem que faça sentido para a pessoa ([formulário][s-form]) | abaixo do campo, com ícone, 13 ([rótulo][p-labd], [erro][p-err]) | 12; contorno de 2 no campo ([estilo][c-ti]) | abaixo do campo | Ícone + texto, 12 a 14 |
| Obrigatório | asterisco automático no rótulo | indicador no rótulo | marca-se a minoria: "(opcional)" ou "(obrigatório)" ([padrão][c-form]) | marcado | Um só jeito no sistema todo |
| Colunas | uma coluna em telas pequenas; "um único grupo → uma coluna" ([formulário][s-form]) | — | — | uma coluna | Igual |
| Espaço entre campos | não confirmado | não confirmado | não confirmado | 16 | Sem número publicado para comparar |

### 3. Títulos e textos

| Papel | SAP Fiori ([tipografia][s-typ]) | Shopify Polaris ([papéis][p-text], [tamanhos][p-size]) | IBM Carbon ([escala][c-type]) | Nosso alvo | Leitura |
|---|---|---|---|---|---|
| Título de página | degraus 20 / 24 / 32 (qual a página usa: não confirmado) | **20/24, 700** ([título][p-tit]) | degraus 20/28, 28/36, 32/40 | 24/32, 700 (teto 28) | Dentro; do meio para cima |
| Título de seção | 16 ou 20 | 14/20, 650 | 16/24 ou 20/28 | 18/24, 600 | Dentro do intervalo; 18 não é degrau usado em nenhum dos três |
| Título de card | 16 | 14/20, 650 | 16/24, 600 | 16/24, 600 | Igual ao Carbon |
| Corpo | 14 | 13/20 | 14/20 | 14/20 | Igual ao Carbon |
| Apoio | 12, só em caso excepcional | 12/16 | 12/16 | 12/16 | Igual aos dois |
| Menor texto | 12 | 11/12 | 12 | 12 | Só o Polaris desce a 11; **nenhum usa 10 ou menos** |
| Corpo de vitrine | 16 (texto de realce) | — | 16/24 | 16/24 | Igual |
| Maior título | 48 | 36/48 | 42/50 e 54/64 | 48/52, só vitrine | Dentro |

O Carbon separa os dois mundos como nós: em tela de produto o título tem **tamanho fixo**; só página de divulgação usa título que cresce com a largura ([escala][c-type]).

### 4. Detalhe (pedido, orçamento)

- **Shopify:** a etiqueta de situação fica **colada ao título**, na mesma linha ([título][p-tit]). No modelo atual de detalhe, a coluna principal traz o que define o registro e a lateral traz o apoio, com a etiqueta de situação no cabeçalho do resumo ([detalhe][sh-det]).
- **SAP:** o cabeçalho traz título (obrigatório), dado-chave e situação; some ao rolar, mas o título fica. Aviso importante entra entre o título e o conteúdo e continua visível com o cabeçalho recolhido ([página de objeto][s-obj]).
- **Carbon:** situação nunca só por cor: pelo menos dois entre cor, forma e símbolo; ícone de 16 ou 20 ([situação][c-stat]).
- **Para nós:** situação ao lado do título, valor total logo abaixo, ações à direita. Ícone 16/20 confere com o alvo.

### 5. Painel

| Medida | SAP Fiori | Shopify | IBM Carbon | Nosso alvo | Leitura |
|---|---|---|---|---|---|
| Número de destaque | 36 grande, 32 médio, 28 pequeno; 24 em bloco pequeno no celular; peso leve ([número][s-num]) — lido | mesmo texto comum da tela, sem corpo especial, com etiqueta de variação ao lado ([métricas][sh-met]) | sem tamanho publicado | 24/32, 700 (teto 32) | Dentro (24 a 36) |
| Ordem | — | título em cima, número e variação embaixo | "o mais importante no topo", maior contraste e maior área ([painéis][c-dash]) | posição e peso | Igual |

Destaque de 30px ou mais **não é necessário**: o Shopify mostra o número no tamanho do texto e destaca por posição.

### 6. Catálogo

| Medida | Shopify Dawn ([card][d-card]) | Nosso alvo | Leitura |
|---|---|---|---|
| Ordem do card | foto → nome → marca → avaliação → **preço** → botão de compra | foto, nome, preço, atributo; sempre a mesma ordem | Igual na espinha: foto, nome, preço, ação |
| Etiqueta (esgotado, promoção) | uma por card, em canto configurável | — | **Uma** etiqueta por card |
| Respiro interno do card | 16 no Polaris ([card][p-card]) | 16 denso / 24 | Igual |

Tamanho do preço, proporção da foto e colunas por fileira: **não confirmado** (variam por configuração da loja).

### 7. Aprovação

- **Amazon Business:** o pedido que **vence primeiro aparece primeiro**; dá para buscar, filtrar e aprovar ou recusar em lote ([nota de versão][a-rel]). Preço e disponibilidade ficam travados por 7 dias; dá para recusar só um item; recusa pede o motivo no comentário ([treinamento][a-apr]).
- **SAP:** Aprovar e Recusar ficam numa **barra fixa no rodapé**, sempre visível, quando a pessoa precisa ler tudo antes de decidir; Aprovar com estilo positivo e Recusar com negativo ([página de objeto][s-obj]).
- **Shopify B2B:** o pedido do cliente pode entrar como rascunho para a loja revisar ([B2B][sh-b2b]).
- **Para nós:** prazo e valor visíveis na lista; decisão sempre à mão; motivo obrigatório na recusa. Medidas em px dessas telas: **não confirmado**.

### Padrão-alvo × praticado

| Valor do alvo | Faixa praticada | Situação |
|---|---|---|
| Corpo 14/20, apoio 12/16, título de card 16/24 | 13–14 · 12 · 14–16 | Dentro |
| Título de página 24, teto 28 | 20–32 | Dentro |
| Título de seção 18 | 14–20 | Dentro (degrau próprio nosso; manter, já é o `text-lg`) |
| Número 24, teto 32 | 24–36 | Dentro |
| Controle 32/36/40; toque 44 | 26–48; 44 | Dentro |
| Cabeçalho 40; linha ~44 | 24–48 | Dentro (já corrigido: 37 a 49, teto 64) |
| Card 16/24; ícone 16/20 | 16; 16/20 | Dentro |
| Display de vitrine 48 | 36–54 | Dentro |
| Largura 1920, raio, sombra, movimento | não pesquisado | — |

#### Ajuste já incorporado ao padrão-alvo

`px-3 py-2` não dá "~44" sempre. A conta (respiro 16 + borda 1 + conteúdo):

| Conteúdo da linha | Altura |
|---|---|
| só texto 14/20 | **37** |
| com botão de 32 (h-8) | **49** |
| com o botão de ícone atual, de 44 (`size: icon`, `src/components/ui/button.tsx:31`) | **61** |

Ficou: "linha de **37** (só texto) a **49** (com ação); botão dentro da linha = **32** no mouse, 44 só no toque; teto **64** quando houver dois textos". Sem isso, encolher só a célula não resolve: o botão de 44 segura a linha em 61.

O rótulo de campo também está sem tamanho no alvo. Referência: 12 (Carbon) e 13 (Polaris). O componente `src/components/ui/label.tsx:7` já usa 14 com peso 500: o alvo registra 14.

### Linha de base: nós hoje contra o praticado

Medido no build local com dados fictícios, 1366×768, tema claro, perfil dev, 165 de 166 rotas (`/admin/login-attempts` foi vista depois, à parte).

| Dimensão | Dentro da faixa praticada | Numerador/denominador |
|---|---|---|
| Linha de tabela mediana entre 24 e 49 (telas com 8+ linhas) | **8,3%** | 3/36 |
| Linha de tabela mediana até 64 | **27,8%** | 10/36 |
| Telas de lista que mostram 8+ linhas sem rolar (meta nossa) | **0%** | 0/36 |
| Título de página entre 20 e 28 | **48,7%** | 57/117 |
| Altura de campo entre 32 e 48 (inclui áreas de texto) | **86,7%** | 260/300 |
| Altura de botão entre 24 e 48 (inclui cards clicáveis) | **78,4%** | 2.415/3.080 |
| Botão exatamente em 32/36/40 (alvo) | **37,6%** | 1.157/3.080 |
| Classes de tamanho de texto ≥ 12px | **75,5%** | 6.868/9.096 |

#### Valores distintos

| Item | Distintos | Ocorrências | Mais comuns |
|---|---|---|---|
| Tamanho de texto (classe padrão) | 11 | 6.843 | text-xs 3.480 · text-sm 2.323 · text-lg 289 · text-2xl 267 · text-base 257 |
| Tamanho de texto (valor solto) | 14 | 2.253 | 10px 1.504 · 11px 447 · 9px 239 · 8px 32 |
| Título de página, em px | 6 | 117 telas | 24 (53) · 30 (49) · 18 (7) · 20 (4) · 36 (2) · 72 (2, vitrine) |
| Altura de campo, em px | 11 | 300 | 40 (174) · 32 (43) · 36 (29) · 80 (21) |
| Altura de botão, em px | 40 | 3.080 | 44 (1.002) · 36 (966) · 20 (194) · 32 (112) |

Linha de tabela mediana: **77px em 13 das 36 telas** = botão de 44 + respiro de 32 + borda de 1. Cabeçalho: 48px em 28 das 36.

#### Onde mais se afasta da referência

| Tela (linha mediana) | px |
|---|---|
| orcamentos_id e orcamentos_id_visualizar | 145 |
| mockups_historico | 109 |
| admin_video-variantes | 105 |
| admin_cooperativas | 92 |
| admin_cadastros | 81 |
| admin_usuarios | 79 |
| 13 telas empatadas | 77 |
| gestor_aprovacoes (fora da ordem: é a tela de aprovação) | 72 |

Arquivos com mais tamanho de texto solto: `src/components/admin/connections/ExpectedKeysMatchPanel.tsx` (26), `src/components/novelties/NoveltyCards.tsx` (22), `src/components/products/kit-composition/KitComponentCard.tsx` (21), `src/components/admin/connections/LastSyncRunPanel.tsx` (18), `src/components/search/GlobalSearchPaletteView.tsx` (18).

[s-den]: https://www.sap.com/design-system/fiori-design-web/v1-154/foundations/visual/cozy-compact
[s-typ]: https://www.sap.com/design-system/fiori-design-web/v1-108/foundations/visual/typography/typography-horizon
[s-rt]: https://www.sap.com/design-system/fiori-design-web/v1-154/ui-elements/responsive-table/usage
[s-form]: https://www.sap.com/design-system/fiori-design-web/v1-154/ui-elements/form/usage
[s-obj]: https://www.sap.com/design-system/fiori-design-web/v1-154/page-types/floorplans/object-page
[s-tab]: https://github.com/SAP/openui5/blob/master/src/sap.ui.table/src/sap/ui/table/utils/TableUtils.js#L96-L136
[s-num]: https://github.com/SAP/openui5/blob/master/src/sap.m/src/sap/m/themes/base/NumericContent.less
[s-tema]: https://unpkg.com/@sap-theming/theming-base-content/content/Base/baseLib/sap_horizon/css_variables.css
[p-text]: https://github.com/Shopify/polaris/blob/main/polaris-tokens/src/themes/base/text.ts
[p-size]: https://github.com/Shopify/polaris/blob/main/polaris-tokens/src/size.ts
[p-it]: https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/IndexTable/IndexTable.module.css
[p-tf]: https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/TextField/TextField.module.css
[p-glob]: https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/AppProvider/global.css#L47
[p-btn]: https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/Button/Button.module.css
[p-tit]: https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/Page/components/Header/components/Title/Title.tsx
[p-lab]: https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/Label/Label.tsx
[p-labd]: https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/Labelled/Labelled.tsx
[p-err]: https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/InlineError/InlineError.tsx
[p-card]: https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/Card/Card.tsx
[sh-met]: https://shopify.dev/docs/api/app-home/latest/patterns/compositions/metrics-card
[sh-det]: https://shopify.dev/docs/api/app-home/latest/patterns/templates/details
[sh-idx]: https://shopify.dev/docs/api/app-home/latest/patterns/templates/resource-index
[sh-b2b]: https://help.shopify.com/en/manual/b2b/checkout-and-orders
[d-card]: https://github.com/Shopify/dawn/blob/main/snippets/card-product.liquid
[c-dt]: https://carbondesignsystem.com/components/data-table/style/
[c-dtu]: https://carbondesignsystem.com/components/data-table/usage/
[c-ti]: https://carbondesignsystem.com/components/text-input/style/
[c-tiu]: https://carbondesignsystem.com/components/text-input/usage/
[c-btn]: https://carbondesignsystem.com/components/button/style/
[c-type]: https://carbondesignsystem.com/elements/typography/type-sets/
[c-form]: https://carbondesignsystem.com/patterns/forms-pattern/
[c-stat]: https://carbondesignsystem.com/patterns/status-indicator-pattern/
[c-dash]: https://carbondesignsystem.com/data-visualization/dashboards/
[a-apr]: https://business.amazon.com/en/learn/approving-requests
[a-rel]: https://business.amazon.com/en/release-notes/search-sort-filter-purchase-requests

---

# 3. Inventário e linha de base

Cada número abaixo saiu de comando rodado nesta base. É contra ele que se mede o progresso. Os códigos `E000` são etapas do plano; `B000`, itens do backlog.

## Temas 1 e 5 — Proporção entre título e corpo

Corpo padrão medido: 14 px. Das 138 telas de trabalho com título medido, a razão título ÷ corpo é 1,3 em 8 · 1,4 em 7 · 1,7 em 55 · 2,1 em 64 · 2,6 em 3 · 5,1 em 1. **Até o teto de 2,0: 70 de 138 (50,7%).** Por tela: coluna "Título px" da seção 4 ÷ 14.

- **Altura de linha:** 297 usos de classe, 12 valores — `leading-tight` 121 · `leading-relaxed` 83 · `leading-none` 42 · `leading-snug` 41 · outros 10.
- **Espaçamento entre letras:** 509 usos, 16 valores — `tracking-wider` 191 · `wide` 144 · `tight` 109 · `widest` 29 · `tighter` 7 · tamanhos soltos 29.

## Temas 4, 5, 7, 8, 9 e 11 — Fontes, texto, espaço, forma, largura e ícones

Temas 4, 5, 7, 8, 9 e 11 + estilo global. 98 achados (onda 1: 2 · onda 2: 5 · onda 3: 12 · onda 4: 9 · onda 5: 24 · onda 6: 35 · onda 7: 1 · onda 8: 5 · onda 9: 1 · onda 10: 4).

**Como foi medido.** Contagens: busca no código de `src/` (2.116 arquivos `.ts/.tsx`) na base ca36a58; esta contagem ignora linhas de comentário, por isso difere em até 3% das buscas diretas citadas nos achados. Medidas na tela: build local com servidor e dados FALSOS, perfil `dev`; 165 telas capturadas a 1366 px (claro), mais uma sonda própria a 375, 1366 (claro e escuro) e 1920 px. Dado estranho nas imagens é artefato, não achado. Todo critério de aceite com comando foi executado hoje e falha hoje.

#### Linha de base

| Medida | Hoje |
|---|---|
| Tamanho de texto dentro da escala-alvo (xs, sm, base, lg, 2xl) | 72,7% (6.587/9.061) |
| Textos medidos com 12 px ou mais (165 telas, 1366 px) | 78,1% (12.078/15.462) |
| Textos medidos em peso que existe na fonte (400/500/600/700) | 1,3% (201/15.462) |
| Classes de peso entre 400 e 700 | 99,8% (3.723/3.729) |
| h1 medidos em até 28 px (165 telas) | 54,2% (64/118) |
| \<CardTitle> que precisaram corrigir o tamanho à mão (quanto menor, melhor) | 75,1% (410/546) |
| Espaço interno (padding) na escala 4·8·12·16·24·32·48·64 | 79,5% (6.126/7.705) |
| Margem na escala | 79,2% (2.512/3.173) |
| Vão (gap/space) na escala | 85,7% (7.680/8.963) |
| Espaçamentos (os três juntos) na grade de 4 px | 84,7% (16.804/19.841) |
| Cantos no alvo (rounded, sm, md, lg, full, none) | 81,9% (3.001/3.664) |
| Sombras no alvo (sm, md, lg, none) | 69,9% (509/728) |
| Camadas (z) vindas do tema | 0,0% (0/239) |
| Durações até 250 ms | 55,0% (238/433) |
| Transições específicas (sem transition-all) | 64,4% (945/1.467) |
| Telas com recuo certo de 24 px a 1920 px | 19,0% (8/42) |
| Ícones em 16, 20 ou 24 px | 55,5% (3.114/5.612) |
| Classes próprias de CSS em uso | 18,1% (41/226) |
| Valores de tema (--*) lidos por alguém | 74,0% (134/181) |

#### 1. Fontes

| Família | Declarada | Carregada | Usada no tema padrão |
|---|---|---|---|
| Plus Jakarta Sans | --font-sans | 400, 500, 600, 700 | sim: 18.815 textos em 165 telas |
| Outfit | --font-display | 500, 600, 700 | sim: 1.098 textos; 468 font-display em 280 arquivos |
| Inter | skins GX e opção do CMS | 400, 500, 600, 700 | não: 0 textos |
| Roboto | impressão (index.css) e CMS | não | só no rodapé impresso, cai em sans-serif |
| Open Sans | opção do CMS | não | não |
| mono do sistema | font-mono | não precisa | 1.652 textos; 623 font-mono em 280 arquivos |

- Carregamento: 11 pesos em 3 famílias por folha do Google com `display=swap`, aplicada depois do primeiro desenho (`media="print" onload`), com preconnect e sem preload dos arquivos.
- Pesos **pedidos** no tema claro: 450, 550, 650 e 750, que não existem no carregamento. 98,7% dos textos medidos usam um deles.
- `font-mono` por finalidade (heurística por linha; esta leitura achou 630 ocorrências, o inventário geral 623): código/SKU/id/hash 336 · número/data 93 · atalho de teclado 58 · rótulo ou senha 16 · não classificado 127. Pelo menos **109 não são código**.
- Classes de peso: medium 1.698 · bold 1.007 · semibold 939 · normal 79 · extrabold 5 · black 1.

#### 2. Tamanhos de texto

Classes (9.061 usos): xs 3.472 · sm 2.306 · [10px] 1.499 · [11px] 447 · lg 288 · 2xl 265 · base 256 · [9px] 239 · 3xl 103 · xl 95 · [8px] 32 · 4xl 16 · [13px] 16 · 5xl 7 · 6xl 3 · [10.5px] 3 · 7xl 2 · [0.875rem] 2 · [12px] 2 · [15px] 2 · [6px] 2 · [11.5px] 1 · [0.975rem] 1 · [80px] 1 · [0.8rem] 1.

Medidos na tela (165 telas): 12 px 5.940 · 14 px 4.729 · 10 px 2.301 · 11 px 768 · 16 px 626 · 9 px 271 · 24 px 270 · 18 px 224 · 20 px 124 · 30 px 103 · 15,6 px 54 · 8 px 38 · 11,5 px 6 · 36 px 4 · 72 px 2 · 48 px 2.

Título da tela (h1) medido: 24 px 53 · 30 px 50 · 18 px 7 · 20 px 4 · 36 px 2 · 72 px 2.

##### 30 maiores textos (px em 375/1366/1920)

| # | px | Onde | Elemento e classe | Tipo de tela |
|---|---|---|---|---|
| 1 | 80/80/80 | `src/components/quotes/PdfGenerationDialog.tsx:178` | span text-[80px] | exceção (PDF/projetor) |
| 2 | 48/72/72 | `src/components/presentation/PresentationMode.tsx:153` | div text-5xl md:text-7xl | exceção (PDF/projetor) |
| 3 | 72/72/72 | `src/pages/NotFound.tsx:29` | h1 text-7xl | trabalho |
| 4 | 36/60/60 | `src/components/catalog/CatalogStorefrontHero.tsx:71` | h1 text-4xl | vitrine |
| 5 | 48/60/60 | `src/components/compare/ComparisonPresentationLauncher.tsx:147` | p text-5xl sm:text-6xl | trabalho |
| 6 | 36/60/60 | `src/pages/sicoob/StorefrontDemoPage.tsx:274` | h1 text-4xl sm:text-5xl lg:text-6xl | vitrine |
| 7 | 30/48/48 | `src/components/compare/ComparisonPresentationLauncher.tsx:146` | h2 text-3xl sm:text-5xl | trabalho |
| 8 | 36/48/48 | `src/pages/auth/AuthBranding.tsx:10` | h2 text-4xl xl:text-5xl | vitrine |
| 9 | 30/48/48 | `src/pages/PublicKitViewPage.tsx:136` | h1 sem classe (regra global) | vitrine |
| 10 | 36/48/48 | `src/pages/QAPage.tsx:89` | h1 text-4xl lg:text-5xl | ferramenta de teste |
| 11 | 36/36/36 | `src/components/admin/security/AutoDefenseTab.tsx:60` | span text-4xl | trabalho |
| 12 | 24/36/36 | `src/components/bi/ClientAffinityProducts.tsx:39` | h2 sem classe (regra global) | trabalho |
| 13 | 36/36/36 | `src/components/bi/ClientHealthHero.tsx:274` | text-4xl | trabalho |
| 14 | 24/36/36 | `src/components/bi/ClientLookalikes.tsx:110` | h2 sem classe (regra global) | trabalho |
| 15 | 24/36/36 | `src/components/bi/EmpiricalRecommendations.tsx:27` | h2 sem classe (regra global) | trabalho |
| 16 | 24/36/36 | `src/components/bi/IndustryTrendingProducts.tsx:81` | h2 sem classe (regra global) | trabalho |
| 17 | 30/36/36 | `src/components/compare/ComparisonPresentationLauncher.tsx:178` | h2 text-3xl sm:text-4xl | trabalho |
| 18 | 36/36/36 | `src/components/kit-builder/KitHeroPricingCard.tsx:58` | span text-4xl | trabalho |
| 19 | 30/36/36 | `src/components/presentation/PresentationMode.tsx:157` | div | exceção (PDF/projetor) |
| 20 | 36/36/36 | `src/components/simulator/wizard/ConfirmedSummary.tsx:140` | p text-4xl | trabalho |
| 21 | 36/36/36 | `src/pages/admin/AuditEnterprisePage.tsx:222` | h1 text-4xl | trabalho |
| 22 | 36/36/36 | `src/pages/admin/ColorDocumentationPage.tsx:88` | h1 text-4xl | trabalho |
| 23 | 36/36/36 | `src/pages/admin/qa/QARunDetailPage.tsx:90` | div text-4xl | trabalho |
| 24 | 36/36/36 | `src/pages/ForbiddenPage.tsx:23` | h1 text-4xl | trabalho |
| 25 | 30/36/36 | `src/pages/product-detail/ProductDetailHeroSections.tsx:261` | span text-3xl xl:text-4xl | trabalho |
| 26 | 18/30/36 | `src/pages/product-detail/ProductDetailHeroSections.tsx:82` | h1 text-lg sm:text-xl lg:text-2xl xl:text-3xl 2xl:text-4xl | trabalho |
| 27 | 30/30/30 | `src/components/admin/connections/DataSourceDebugTab.tsx:254` | div text-3xl | trabalho |
| 28 | 30/30/30 | `src/components/admin/connections/KeysValidationTab.tsx:15` | text-3xl | trabalho |
| 29 | 30/30/30 | `src/components/admin/connections/KeysValidationTab.tsx:363` | div text-3xl | trabalho |
| 30 | 20/30/30 | `src/components/admin/CouponRedemptionsPanel.tsx:97` | h3 sem classe (regra global) | trabalho |

##### Todos os textos ≥ 30 px em tela de trabalho

132 lugares, de 157 no total. "Base" = título sem classe de tamanho, que cresce pela regra global (54 casos no código, contando h4 de 24 px).

| Pasta | Arquivo:linha e px a 1366 |
|---|---|
| pages | NotFound.tsx:29 72 · ForbiddenPage.tsx:23 36 · ClientsPage.tsx:476 30 · ComparePage.tsx:176 30 · FavoritesPage.tsx:586 30 · FavoritesPage.tsx:93 (base) 30 · FiltersPage.tsx:222 30 · GestorApprovalsPage.tsx:197 30 · GestorCompras.tsx:114 30 · GestorCompras.tsx:69 (base) 30 · GestorOrcamentos.tsx:66 30 · HelpCenterPage.tsx:148 30 · KitBuilderPage.tsx:565 30 · KitLibraryPage.tsx:607 30 · MagicUp.tsx:49 30 · MeusOrcamentos.tsx:22 30 · MockupHistoryPage.tsx:101 30 · PermissionsPage.tsx:201 (base) 30 · PriceSimulatorPage.tsx:18 30 · QuotesListPage.tsx:309 30 · QuotesListPage.tsx:342 30 · QuoteViewPage.tsx:163 (base) 30 · QuoteViewPage.tsx:167 (base) 30 · SystemStatusPage.tsx:510 30 · TestDashboard.tsx:287 30 · TrendsPage.tsx:497 30 |
| components/compare | ComparisonPresentationLauncher.tsx:147 60 · ComparisonPresentationLauncher.tsx:146 48 · ComparisonPresentationLauncher.tsx:178 36 |
| components/admin/security | AutoDefenseTab.tsx:60 36 |
| components/bi | ClientAffinityProducts.tsx:39 (base) 36 · ClientHealthHero.tsx:274 36 · ClientLookalikes.tsx:110 (base) 36 · EmpiricalRecommendations.tsx:27 (base) 36 · IndustryTrendingProducts.tsx:81 (base) 36 · BIBriefingMode.tsx:263 30 · ClientOverview360.tsx:63 30 · ClientOverview360.tsx:70 30 · ClientOverview360.tsx:76 30 |
| components/kit-builder | KitHeroPricingCard.tsx:58 36 |
| components/simulator/wizard | ConfirmedSummary.tsx:140 36 |
| pages/admin | AuditEnterprisePage.tsx:222 36 · ColorDocumentationPage.tsx:88 36 · AdminAuditPage.tsx:227 30 · AdminCadastrosPage.tsx:54 30 · AdminCampanhasPage.tsx:218 30 · AdminCategoriesPage.tsx:17 30 · AdminCentraisPage.tsx:120 30 · AdminCMSPage.tsx:49 30 · AdminCooperativasPage.tsx:76 30 · AdminEstruturaLegadaPage.tsx:31 30 · AdminEvidenciaAprovacaoPage.tsx:59 30 · AdminMigracaoPapeisPage.tsx:27 30 · AdminNewsletterPage.tsx:270 30 · AdminPAsPage.tsx:105 30 · AdminPerformancePage.tsx:364 30 · AdminPromoverUsuarioPage.tsx:123 30 · AdminPromptsIAPage.tsx:19 30 · AdminSegurancaChavesPage.tsx:34 30 · AdminSegurancaPage.tsx:64 30 · AdminSingularesPage.tsx:110 30 · AdminTelemetriaPage.tsx:235 30 · AdminUsuariosPage.tsx:334 30 · AdminVerbasPage.tsx:270 30 · AdminWorkflowsPage.tsx:19 30 · AuditEvidenceDashboard.tsx:315 30 · DevChallengeExamplesPage.tsx:288 30 · KitTemplatesAdminPage.tsx:102 30 · KitTemplatesAdminPage.tsx:151 (base) 30 · OwnershipAuditAdminPage.tsx:127 30 · OwnershipAuditAdminPage.tsx:144 30 · OwnershipAuditAdminPage.tsx:186 30 · RLSAuditPage.tsx:120 30 · RLSAuditPage.tsx:132 30 · RlsDenialsAdminPage.tsx:294 30 · SellerDiscountLimitsAdminPage.tsx:368 30 |
| pages/admin/qa | QARunDetailPage.tsx:90 36 · PreflightPage.tsx:79 30 |
| pages/product-detail | ProductDetailHeroSections.tsx:261 36 · ProductDetailHeroSections.tsx:82 30 |
| components/admin/connections | DataSourceDebugTab.tsx:254 30 · KeysValidationTab.tsx:15 30 · KeysValidationTab.tsx:363 30 |
| components/admin | CouponRedemptionsPanel.tsx:97 (base) 30 |
| components/admin/ramos-segmentos-manager | RamoCard.tsx:34 (base) 30 |
| components/admin/telemetry | OptimizationMetricsCards.tsx:33 30 · OptimizationMetricsCards.tsx:45 30 |
| components/collections | CollectionDetailHeader.tsx:49 30 · CollectionListItem.tsx:75 (base) 30 · ExternalCollectionCard.tsx:32 (base) 30 |
| components/engraving | PricingPanel.tsx:222 (base) 30 |
| components/goals | SalesGoalsCard.tsx:44 (base) 30 |
| components/kit-library | KitCard.tsx:115 (base) 30 |
| components/mobile | SmartMobileNav.tsx:132 (base) 30 |
| components/pricing | ProductPriceSimulator.tsx:95 (base) 30 · ProductPriceSimulator.tsx:112 (base) 30 · ProductPriceSimulator.tsx:139 (base) 30 · ProductPriceSimulator.tsx:166 (base) 30 |
| components/products | FutureStockModal.tsx:68 (base) 30 · FutureStockModal.tsx:115 (base) 30 · ProductGrid.tsx:37 30 · ProductList.tsx:125 30 · ProductQuickView.tsx:64 30 |
| components/quotes/admin-templates | TemplateGridView.tsx:50 (base) 30 |
| components/quotes | QuoteApprovalCard.tsx:132 30 · QuoteItemsTable.tsx:114 (base) 30 · QuoteTemplateSelector.tsx:48 (base) 30 |
| components/security | SecurityDashboardSections.tsx:255 30 |
| components/settings | NotificationPreferences.tsx:60 (base) 30 · NotificationPreferences.tsx:74 (base) 30 |
| components/sicoob/orders | OrderPilotApprovalsTab.tsx:83 (base) 30 |
| components/ui | DataCard.tsx:65 30 |
| pages/admin/sicoob | SicoobManagementPage.tsx:45 30 |
| pages/quotes | QuoteApprovalHistoryPage.tsx:153 30 |
| pages/seller-carts | CartSidebar.tsx:73 30 |
| pages/sicoob | GestorAlertsPage.tsx:15 30 · GestorApprovalsPage.tsx:231 30 · GestorAuditPage.tsx:150 30 · GestorBudgetsPage.tsx:16 30 · GestorConsolidatedOrdersPage.tsx:308 30 · GestorDashboardPage.tsx:220 30 · GestorDelegationsPage.tsx:14 30 · GestorMetasPage.tsx:114 30 · LogisticsReportPage.tsx:41 30 · PADashboardPage.tsx:33 30 · PAWalletPage.tsx:390 30 · SicoobInvitationsPage.tsx:729 30 · StorePage.tsx:282 30 |
| pages/sicoob/orders | SellerPanelPage.tsx:64 30 |
| pages/sicoob/reports | SicoobKpiPage.tsx:206 30 · SicoobReportsPage.tsx:639 30 |
| pages/sicoob/vendedor | SellerDashboardPage.tsx:24 30 |

Exceções mantidas: marca d'água do PDF (PdfGenerationDialog:178, 80 px) e modo apresentação (PresentationMode:153 e :157), que são para impressão e projetor.

##### Textos < 12 px por módulo (2.223 usos)

| Módulo | Usos | Arquivos | Onde mais concentra |
|---|---|---|---|
| admin/connections | 287 | 56 | ExpectedKeysMatchPanel.tsx 26, LastSyncRunPanel.tsx 18, IncidentDetailsDrawer.tsx 17 |
| admin/products | 222 | 47 | SupplierFiscalInfo.tsx 16, ImageBulkToolbar.tsx 12, ProductVariationAxesConfig.tsx 12 |
| products | 140 | 43 | KitComponentCard.tsx 21, ProductSparkline.tsx 9, ProductCard.tsx 8 |
| admin/telemetry | 137 | 19 | ColdVsWarmCrmCard.tsx 16, AppHealthDashboard.tsx 15, BreakerStatusCard.tsx 14 |
| quotes | 119 | 36 | QuoteKanbanBoard.tsx 12, QuoteHistoryPanel.tsx 10, QuoteConsolidationPanel.tsx 8 |
| bi | 99 | 20 | ClientCategoryRadar.tsx 16, ClientHealthHero.tsx 12, IndustryTrendingProducts.tsx 11 |
| pages/admin | 82 | 23 | ColorDocumentationPage.tsx 15, AdminTelemetriaPage.tsx 9, AdminSingularesPage.tsx 7 |
| mockup | 76 | 21 | MockupHistoryPanel.tsx 8, MockupProductSelector.tsx 7, TemplatePreview.tsx 6 |
| kit-builder | 72 | 29 | FreightEstimator.tsx 11, KitBuilderHeader.tsx 7, KitAIPromptDialog.tsx 6 |
| intelligence | 68 | 21 | RankingResultRow.tsx 8, CategoryRanking.tsx 7, ProductRankingSearch.tsx 6 |
| pages (raiz) | 63 | 24 | VerificationPage.tsx 7, QAPage.tsx 6, PublicFavoriteListPage.tsx 5 |
| search | 57 | 13 | GlobalSearchPaletteView.tsx 15, GlobalSearchIdleState.tsx 7, SmartSearchInput.tsx 6 |
| inventory | 49 | 11 | StockAlertsIndicator.tsx 10, FutureStockDialog.tsx 9, ProductRiskDetail.tsx 7 |
| magic-up | 45 | 16 | PromptGenerator.tsx 9, AdImageResult.tsx 7, PromptCustomizationPanel.tsx 7 |
| novelties | 45 | 5 | NoveltyCards.tsx 22, NoveltyProductGrid.tsx 11, ExpiringNoveltiesWidget.tsx 8 |
| sicoob | 44 | 12 | OrderBudgetIntelligence.tsx 10, OrderCommentsTab.tsx 6, LogisticsCommandCenter.tsx 5 |
| pages/sicoob | 43 | 8 | OrdersPage.tsx 14, OrdersKanbanPage.tsx 8, StorefrontDemoPage.tsx 6 |
| orders | 43 | 15 | PilotApprovalPanel.tsx 8, OrderAuditTimeline.tsx 8, OrderStatusTimeline.tsx 4 |
| cart | 39 | 11 | CartHeaderButton.tsx 12, CartPaBudgetBalance.tsx 6, SortableCartItem.tsx 4 |
| expert | 37 | 7 | ChatMessageList.tsx 8, FlowFilterPrimitives.tsx 8, FlowFilterPanel.tsx 7 |
| admin/security | 37 | 14 | RoleMigrationPanel.tsx 6, McpAuditRow.tsx 5, FullScopeGrantsPanel.tsx 4 |
| replenishments | 35 | 5 | ReplenishmentCards.tsx 14, ReplenishmentToolbar.tsx 8, RecentReplenishmentsWidget.tsx 8 |
| simulator | 32 | 13 | PersonalizationSummary.tsx 10, StepSpecs.tsx 4, StepLocation.tsx 4 |
| admin (raiz) | 32 | 10 | CatalogQualityDashboard.tsx 7, ProductsManager.tsx 6, SystemFeatureToggles.tsx 4 |
| filters | 26 | 12 | PresetsBar.tsx 4, MaterialsFilter.tsx 4, ExternalCategoryFilter.tsx 4 |
| compare | 21 | 9 | OtherSuppliersRow.tsx 4, ComparisonMobileView.tsx 4, CompareTableView.tsx 3 |
| favorites | 20 | 10 | FavoriteListsSidebar.tsx 4, QuickListPicker.tsx 4, FavoritesViewHeader.tsx 3 |
| dashboard | 19 | 8 | MyClientsWidget.tsx 4, UpcomingDatesWidget.tsx 3, MyDiscountRequestsWidget.tsx 3 |
| layout | 18 | 7 | Header.tsx 6, SidebarNavGroup.tsx 3, SidebarFooterHealth.tsx 3 |
| pages/product-match | 17 | 3 | MatchCards.tsx 11, MatchFiltersPanel.tsx 4, ProductSearchPanel.tsx 2 |
| notifications | 16 | 4 | SuspiciousWarning.tsx 5, NotificationsBadgeStatsPanel.tsx 5, SystemAlertsSection.tsx 3 |
| dev | 15 | 4 | BridgeMetricsOverlay.tsx 7, DiagnosticOverlay.tsx 5, BridgeCallItem.tsx 2 |
| quote | 13 | 2 | NegotiationMarkupCard.tsx 11, MarginInsightBadge.tsx 2 |
| catalog | 13 | 4 | BulkVariantWizard.tsx 8, CatalogToolbar.tsx 3, CatalogStorefrontHero.tsx 1 |
| kit-library | 12 | 3 | KitCard.tsx 6, KitTemplatePreviewDialog.tsx 4, RelatedTemplates.tsx 2 |
| pages/product-detail | 11 | 1 | ProductDetailHeroSections.tsx 11 |
| categories | 11 | 1 | CategorySidebarPanel.tsx 11 |
| pages/magic-up | 10 | 1 | MagicUpConfigPanel.tsx 10 |
| collections | 10 | 7 | ExportCollectionButton.tsx 3, CollectionGridCard.tsx 2, CollectionsEmptyStateSmart.tsx 1 |
| ramo-atividade | 7 | 2 | RamoAtividadeGroupAccordion.tsx 4, RamoAtividadeBadge.tsx 3 |
| command | 6 | 2 | GlobalCommandBar.tsx 5, CommandActionGroup.tsx 1 |
| settings | 6 | 3 | BorderRadiusControl.tsx 4, PresetCard.tsx 1, NotificationPreferences.tsx 1 |
| admin/users | 6 | 1 | RoleAuditLogPanel.tsx 6 |
| pages/seller-carts | 5 | 1 | CartSidebar.tsx 5 |
| common | 5 | 3 | ErrorBoundary.tsx 3, BackButton.tsx 1, WeeklyActivityHeatmap.tsx 1 |
| pages/trends | 4 | 2 | TrendsKpiCards.tsx 2, TrendsCharts.tsx 2 |
| navigation | 4 | 2 | OrganizationSwitcher.tsx 3, FlowProgressBar.tsx 1 |
| errors | 4 | 1 | EnhancedErrorBoundary.tsx 4 |
| admin/ramos-segmentos-manager | 4 | 1 | RamoCard.tsx 4 |
| access | 3 | 1 | DevAccessDeniedPage.tsx 3 |
| mobile | 3 | 1 | SmartMobileNav.tsx 3 |
| ui | 3 | 2 | KpiCard.tsx 2, StatusBadge.tsx 1 |
| materials | 3 | 1 | MaterialBadge.tsx 3 |
| debug | 3 | 1 | APIInspector.tsx 3 |
| admin/categories | 3 | 2 | CategoryTreeDiagram.tsx 2, CategoriesManager.tsx 1 |
| admin/suppliers-manager | 3 | 2 | SupplierTable.tsx 2, SupplierFormDialog.tsx 1 |
| ai | 3 | 2 | AIMockupAssistant.tsx 2, AIChat.tsx 1 |
| presentation | 3 | 1 | PresentationMode.tsx 3 |
| pricing | 2 | 2 | ProductPriceSimulator.tsx 1, UpsellPlusPlus.tsx 1 |
| personalization | 2 | 1 | TechniqueSelector.tsx 2 |
| workflows | 2 | 1 | WorkflowStepCard.tsx 2 |
| pages/quotes | 1 | 1 | QuoteApprovalHistoryPage.tsx 1 |
| pages/mockup-generator | 1 | 1 | MockupEmptyState.tsx 1 |
| audit | 1 | 1 | AuditEventCard.tsx 1 |
| clients | 1 | 1 | ClientCard.tsx 1 |

#### 3. Regras globais que mudam o texto fora da classe

| Regra | Efeito medido |
|---|---|
| index.css, h1–h4 com @screen md/lg | sem classe, a 1366 px: h1 48, h2 36, h3 30, h4 24 (a 375: 30/24/20/18) |
| index.css, ":root p, span, label, td, th, li… 450" | span dentro de título ou botão em negrito cai para 450 no claro; no escuro herda |
| index.css, .font-medium/semibold/bold 550/650/750 | só no tema claro; no escuro 500/600/700 |
| index.css, "p, span, div leading-relaxed" | linha de 29,25 px em título de 18 px; leading-none do pai deixa de valer |
| index.css, ":root .text-muted-foreground" | cor fixa rgb(85,93,109) nos dois temas: 2,91:1 no escuro |
| App.css, inputs ≤ 768 px: 16px !important | não cobre busca, data nem campo sem type (medem 14 px) |
| App.css, :focus-visible com border-radius | botão redondo 9999 → 14 px enquanto focado |
| index.css, @media print | th 11px !important, td 12px !important, rodapé 9px (só impressão; mantido) |
| responsive.css, .form-mobile 16px | classe sem uso |

104 `!important` no CSS próprio.

#### 4. Espaçamento

- **Padding** (7.705 usos, 26 valores): 2 1.483 · 3 1.466 · 4 1.126 · 1 631 · 1.5 566 · 6 536 · 8 409 · 0 327 · 2.5 308 · 0.5 294 · 5 114 · 12 99 · 10 80 · 24 73 · 9 70 · 16 49 · 7 22 · 20 20 · 3.5 14 · 11 6 · 14 4 · 32 3 · [1px] 2 · 28 1 · 80 1 · [18px] 1.
- **Margem** (3.173, 23): 1 1.047 · 2 900 · 0.5 405 · 4 250 · 1.5 196 · 3 168 · 6 91 · 5 31 · 8 27 · 0 23 · 7 8 · 12 6 · 2.5 6 · 10 3 · px 3 · [18px] 2 · 9 1 · 13 1 · 24 1 · [-1px] 1 · [76px] 1 · [-1rem] 1 · 3.5 1.
- **Vão** (8.963, 18): 2 3.413 · 3 1.403 · 1 1.333 · 4 1.136 · 1.5 936 · 6 292 · 0.5 210 · 2.5 80 · 0 54 · 8 45 · 5 44 · 3.5 5 · px 4 · 10 2 · 12 2 · 16 2 · 7 1 · [3px] 1.

Exceções aceitas: `mt-0.5` para alinhar ícone, `pl-9/pl-10` em campo com ícone, `py-0.5` em selo, `pb-24` (sai junto com o recuo em dobro).

#### 5. Forma

- **Cantos** (3.664, 15 valores): lg 1.129 · full 928 · xl 496 · md 476 · rounded 421 · 2xl 152 · sm 37 · none 10 · 3xl 6 · [28px] 2 · [2rem] 2 · [2px] 2 · [inherit] 1 · [10px] 1. Valores reais: rounded 4 · sm 10 · md 12 · lg 14 · xl 18 · 2xl 22 · 3xl 26 px.
- **Sombras** (728): sm 204 · lg 178 · md 121 · xl 49 · 2xl 38 · glow-primary 13 · inner 12 · glow 10 · glow-secondary 10 · glow-success 7 · glow-warning 7 · none 6 · header 4 · entre colchetes 69. shadow-2xl não está na configuração.
- **Camadas** (239): 10 89 · 50 61 · 20 25 · 40 19 · 30 14 · [9999] 10 · [100] 8 · 0 2 · [120] 2 · [110] 2 · [1] 2 · [5] 1 · [60] 1 · [-1] 1 · [101] 1 · [80] 1. Tokens --z-*: 8 declarados, 0 lidos.
- **Opacidade** (621, 13 valores): 100 165 · 0 125 · 50 113 · 60 60 · 40 41 · 30 32 · 70 28 · 80 18 · 20 17 · 90 11 · 75 7 · 10 3 · 5 1. Sem achado: a maioria é estado desabilitado ou entrada de animação.
- **Durações** (433): 200 202 · 300 135 · 500 45 · 150 33 · 700 13 · 100 3 · 400 1 · 1000 1. **Transições**: transition-all 522 · transition-colors 438 · transition 306 · transition-opacity 97 · transition-transform 87 · transition-shadow 16 · transition-none 1.
- **framer-motion**: 135 arquivos; 3 consultam "reduzir movimento"; 0 MotionConfig; 47 molas (spring) em 36 arquivos.
- **Animações CSS**: 63 nomes em 76 declarações + 20 na configuração. shimmer 5 vezes no CSS; fade-in, scale-in, pulse-ring e float 2 vezes. 13 sem referência. Inexistentes em uso: pulse-soft (2) e pulse-once (1); pulse-subtle existe e tem 0 usos.

#### 6. CSS morto

| Arquivo | Classes | Sem uso |
|---|---|---|
| index.css | 137 | 102 |
| design-polish.css | 35 | 28 |
| performance-polish.css | 33 | 28 |
| animations.css | 21 | 18 |
| responsive.css | 18 | 17 |
| motion-tokens.css | 16 | 12 |
| App.css | 7 | 3 |
| **Nomes únicos** | 226 | **185 (81,9%)** |

Critério conservador: basta a palavra aparecer em qualquer `.ts/.tsx` ou no index.html para contar como usada. Classe montada por pedaços de texto pode escapar; conferir antes de apagar.

<details><summary>Lista das 185 classes sem uso</summary>

container-padding section-spacing card-padding animate-heart-beat animate-button-press card-glow text-display-xl text-display-2xl glass-strong text-gradient gradient-text gradient-text-secondary gradient-text-success gradient-text-highlight hover-lift hover-lift-sm hover-lift-lg hover-scale hover-scale-sm hover-glow hover-glow-primary hover-glow-secondary hover-glow-success shimmer-hover press-scale press-scale-sm glow-primary glow-secondary glow-success shadow-elevated animate-float animate-bounce-in animate-slide-up animate-slide-down animate-slide-left animate-slide-right animate-fade-out animate-border-glow animate-wiggle animate-pop animate-count-up animate-pulse-glow card-base card-interactive glass-card card-subtle card-prominent card-featured badge-featured badge-featured-outline color-badge filter-tag search-bar price-tag price-tag-small supplier-badge quick-filter-chip hero-banner product-card-enhanced product-image color-match-glow touch-target touch-target-lg safe-area-left safe-area-right skip-link btn-primary has-bottom-nav container-responsive form-grid table-responsive stack-to-row desktop-only mobile-only text-responsive-sm text-responsive-base text-responsive-lg text-responsive-xl text-responsive-2xl text-responsive-3xl modal-responsive modal-responsive-lg modal-responsive-xl card-grid card-grid-compact section-padding page-padding btn-group-responsive skeleton-pulse focus-within-highlight sr-only-focusable skin-icon-subtle skin-badge skin-badge-solid skin-accent-bg skin-accent-bg-strong skin-gradient-text skin-border skin-border-strong skin-hover skin-ring skin-glow select-none-interaction theme-transition no-transition shadow-subtle shadow-soft shadow-medium shadow-strong shadow-glow-orange hover-bg-accent hover-bg-primary-soft hover-border-primary touch-target-sm active-press active-inset focus-ring-primary card-glass btn-shine input-focus-glow gradient-primary-soft gradient-orange gradient-mesh text-balance text-gradient-primary text-gradient-orange skeleton-shimmer gpu-accelerated page-transition-enter page-transition-enter-active page-transition-exit page-transition-exit-active card-hover-lift card-hover spring-bounce animate-fade-in-up animate-slide-in-bottom animate-slide-in-right animate-success-pop animate-spin-slow stagger-children pulse-notification pulse-ring badge-pulse smooth-scroll loading-pulse btn-press img-loading scroll-progress touch-feedback content-visibility-auto transition-optimized grid-animate form-field-focus button-ripple button-ripple-dark active-scale input-focus checkbox-animated animate-shake btn-mobile floating-label table-scroll table-as-cards modal-mobile sheet-mobile sheet-handle form-mobile form-grid-mobile nav-bottom-safe hide-mobile btn-full-mobile hide-desktop swipe-hint landscape-compact landscape-hide animate-motion-fade-in animate-motion-slide-up animate-motion-slide-down animate-motion-scale-in animate-motion-pop motion-hover-lift motion-hover-scale motion-press page-enter

</details>

<details><summary>Lista dos 47 valores de tema sem leitura</summary>

--nav-h --highlight-gold --highlight-silver --highlight-bronze --elevated --elevated-hover --glass-bg-strong --glass-bg-subtle --glass-border-strong --glass-blur --glass-blur-strong --glass-shadow --gradient-surface --gradient-divider --gradient-cta --gradient-cta-hover --gradient-novelty --gradient-card-hover --gradient-overlay --space-0 --space-1 --space-2 --space-3 --space-4 --space-5 --space-6 --space-8 --space-10 --space-12 --space-16 --space-20 --space-24 --ease-out-expo --z-dropdown --z-sticky --z-overlay --z-modal --z-popover --z-toast --z-tooltip --z-spotlight --duration-slower --duration-slowest --ease-linear --ease-in --ease-elastic --ease-out-back

</details>

#### 7. Layout

- Larguras máximas: 736 usos, 69 valores. Maiores: md 114 · [1920px] 87 · xs 58 · 2xl 48 · sm 41 · [200px] 37 · lg 36 · 4xl 21 · 3xl 21 · 5xl 20 · [120px] 19 · 6xl 16 · [220px] 16 · [300px] 14 · xl 13 · full 12.
- Raízes de página com largura própria: 165 em 122 arquivos (max-w-[1920px] 86 · container 26 · 6xl 11 · [1500px] 11 · 5xl 10 · 4xl 7 · 3xl 5 · [1600px] 3 · 7xl 3 · [1200px] 2 · [1400px] 1); 138 delas repetem o recuo lateral, em 32 combinações.
- Recuo medido a 1920 px (42 telas internas): 56 px em 18 · 24 em 8 · 48 em 3 · 40 em 2 · 64 em 2 · 32 em 1 · e 280, 336, 344, 352, 384, 400, 472 e 608 em 1 cada. 14 valores.
- Quebras de tela: as padrão do Tailwind; o CSS próprio usa também 767, 768, 769 px e altura 500 px.

#### 8. Ícones

- Uma biblioteca só (lucide-react); 5.612 ícones em JSX: 16 px 2.410 · 12 px 1.085 · 14 px 855 · 20 px 572 · 10 px 172 · 32 px 157 · 24 px 132 · 48 px 64 · 40 px 53 · sem tamanho 34 · 28 px 28 · 8 px 18 · outros 32.
- Traço diferente de 2: 1.75 em 5 · 3 em 4 · 2.5 em 1 (10 ícones; a busca por texto acha 11 ocorrências).
- Ícone maior que o texto vizinho: 31 pares pela busca em uma linha só (18 de texto 14 px com ícone ≥ 20 px; os demais 10–12 px com 16 px).
- Mesmo ícone para itens diferentes no menu: ShieldCheck 13 · ClipboardCheck 7 · Palette, Users e Sparkles 5 · Gauge, BarChart3, DollarSign, Activity e Database 4 · Package, Bell, Building, Truck e outros 2–3.
- Emojis na tela: 188 em 80 arquivos (sem comentários, console e avisos toast).

## Tema 6 — Cor

65 achados (entre E008 e B456).

#### Como foi medido
- **Contagem estática** de `src/` (scripts descartáveis, não versionados).
- **Contraste calculado** com os valores do preset `corporate` sobre card, fundo e muted, nos dois temas. Só entram pares em que texto e fundo estão na mesma lista de classes, ou texto sem fundo próprio (assumido sobre card/fundo). 210 usos no claro e 198 no escuro ficaram fora porque o fundo vem de outro elemento.
- **Contraste medido no navegador**: build local do mesmo código, com backend falso e dados fictícios, perfil `dev`. Duas varreduras: (a) 40 rotas em 1366 px, claro e escuro, com lista completa de reprovados; (b) 397 fotos no tema claro, com dados. O escuro vem só de (a).
- Limite usado: 4,5:1 para texto normal, 3:1 para texto grande, ícone, borda de controle e foco. No cálculo estático o limite é sempre 4,5:1, inclusive para ícones, então ele é mais severo que a medida na tela.

#### Linha de base
| Indicador | Hoje | Conta | Meta |
|---|---|---|---|
| Cor por token semântico | **89,7%** | 18.025 / 20.101 usos (18.025 token + 1.267 paleta crua + 378 hex em classe + 431 branco/preto) | ≥ 99% fora de PDF e dados |
| Texto com contraste ok, claro (medido, 40 rotas) | **80,3%** | 5.036 / 6.274 textos | 100% |
| Texto com contraste ok, escuro (medido, 40 rotas) | **48,9%** | 2.443 / 4.992 textos | 100% |
| Pares ok no código, claro | **75,1%** | 7.349 / 9.789 usos (224 de 429 pares) | 100% |
| Pares ok no código, escuro | **23,6%** | 2.317 / 9.801 usos (251 de 438 pares) | 100% |
| Pares ok em hover/foco, claro e escuro | **60,1% e 56,7%** | 441 e 416 / 734 usos | 100% |
| Tokens iguais no CSS e no preset | **9,5%** | 6 / 63 | 63 / 63 |

A quantidade de textos difere entre temas porque algumas rotas ainda carregavam quando medidas.

#### O que contraria o ponto de partida
1. **O texto secundário não está em 4,26:1 na tela.** O token vale isso, mas `src/index.css:523-526` pinta `.text-muted-foreground` de cor fixa nos dois temas. No claro o texto puro fica em 6,62:1 (passa). **No escuro cai para 2,67:1**: é o maior problema de cor do sistema (1.727 dos 2.549 textos reprovados no escuro). Os 4,26:1 valem para placeholder, `hover:` e variações com opacidade.
2. **`bg-sidebar-accent` não é defeito.** A classe pura não é usada no código, por isso não gera CSS; as formas usadas (`/40`, `/50`, `hover:`) geram cor normalmente com o preset.
3. **`text-primary` no escuro: confirmado**, 1,37:1 no card e 1,49:1 no fundo.
4. **O verificador roda no CI** (`.github/workflows/ci.yml:115`) e passa sempre, porque lê a fonte errada.

#### Onde vivem os tokens
| Item | Número |
|---|---|
| Variáveis em `:root` / `.dark` do `src/index.css` | 169 / 117 |
| Tokens que o preset sobrescreve | 63 (todos também no CSS) |
| Divergentes em ao menos um tema | 57 (42 no claro, 53 no escuro) |
| Com opacidade embutida no CSS | 9 por tema; 3 quebram com `/50` (border, input, sidebar-accent) |
| Tokens de cor sem nenhum uso | 37 |
| Classes de cor que não geram CSS | 20 distintas, 42 usos (de 657 testadas) |
| Janela com tema errado ao abrir | 108 a 191 ms (4 cargas) |

| Token (claro) | index.css | preset (o que vale) |
|---|---|---|
| accent | 271 53% 37% (roxo) | 44 100% 50% (amarelo) |
| secondary | 158 100% 26% (verde) | 190 14% 92% (cinza) |
| muted-foreground | 190 40% 25% | 190 12% 46% |
| ring | 175 100% 24% | 190 100% 13% |
| orange | 175 100% 24% | 173 100% 34% |
| primary-glow | 190 100% 20% | 44 100% 23% (marrom) |
| border | 190 30% 15% / 0.12 | 190 14% 86% |
| input | 190 30% 15% / 0.08 | 190 14% 90% |

No escuro: primary 190 40% 75% no CSS × 190 100% 13% no preset; ring 175 90% 38% × 190 100% 13%.

`scripts/validate-wcag-colors.mjs`: a linha 23 aponta para `src/index.css`; a linha 75 lê só brand, primary, reward, background e foreground. São 11 pares, nenhum reprovado. Ele calcula primary no escuro em 12,17:1; o real é 1,49:1.

#### Contraste por token
Texto sobre card / fundo / muted. **Negrito** = abaixo de 4,5.

| Token | Claro | Escuro |
|---|---|---|
| foreground | 17,94 no card | passa |
| muted-foreground (token) | **4,26 / 4,01 / 3,44** | 9,32 / 10,14 / 7,32 |
| muted-foreground (na tela) | 6,62 / 6,22 / 5,34 | **2,67 / 2,91 / 2,10** |
| primary | 12,88 no card | **1,37 / 1,49 / 1,08** |
| brand | 5,20 / 4,89 / **4,19** | 8,69 no card |
| destructive | **3,78 / 3,56 / 3,05** | **3,69 / 4,01 / 2,90** |
| success | **3,51 / 3,30 / 2,83** | 7,33 no card |
| warning | **2,14 / 2,01 / 1,72** | 10,92 no card |
| info | **2,53 / 2,38 / 2,04** | 7,42 no card |
| orange (turquesa) | **2,81 / 2,64 / 2,27** | 6,29 no card |
| accent | **1,70** no card | 10,41 no card |
| sicoob-green | **1,73 / 1,63** | 10,20 no card |
| sicoob-green-dark | 13,09 no branco | **1,35 / 1,47** |
| status-production / separation / delivered | **2,14 / 2,53 / 3,51** (card) | seguem warning, info, success |
| status-transit / cancelled | 6,80 / 4,80 (card) | **3,80 / 4,03** (card) |

| Sobre o próprio tom a 10% | Claro | Escuro |
|---|---|---|
| primary | 10,70 | **1,34** |
| brand | 4,53 | 7,35 |
| destructive | **3,32** | **3,45** |
| success | **3,14** | 6,29 |
| warning | **1,98** | 8,90 |
| info | **2,31** | 6,34 |
| orange | **2,54** | 5,51 |

| Letra sobre fundo cheio | Claro | Escuro |
|---|---|---|
| brand / primary | 5,20 / 12,88 | 7,82 / 12,88 |
| destructive / success | **3,78 / 3,51** | 4,80 / **2,41** |
| warning / info | 6,02 / **2,53** | 7,95 / **2,38** |
| accent / orange / cart | 9,83 / **2,81 / 3,55** | **1,62 / 2,81 / 3,21** |
| branco em sicoob-green | **1,73** | **1,73** |
| reward | 9,26 | **4,29** |

Não textual (mínimo 3:1), contra o card: ring 12,88 no claro e **1,37** no escuro; borda de campo **1,24** e **1,11**; chart-3 **1,70** e chart-4 **2,47** no claro; chart-1 **1,37** no escuro.

##### Pares mais usados que reprovam (código)
| Tema | Par | Razão (card) | Usos | Arquivos |
|---|---|---|---|---|
| Escuro | muted-foreground sem fundo próprio | 2,67 | 4.517 | 955 |
| Escuro | primary sem fundo próprio | 1,37 | 979 | 529 |
| Claro e escuro | destructive sem fundo próprio | 3,78 e 3,69 | 640 | 408 |
| Claro | success | 3,51 | 249 | 156 |
| Claro | warning | 2,14 | 227 | 163 |
| Escuro | primary em primary/10 | 1,34 | 130 | 98 |
| Escuro | muted-foreground em muted | 2,10 | 112 | 95 |
| Claro e escuro | destructive em destructive/10 | 3,32 e 3,45 | 111 | 96 |
| Claro | warning em warning/10 | 1,98 | 72 | 61 |
| Claro | success em success/10 | 3,14 | 63 | 54 |

##### Pares que mais aparecem nas telas (medido, 40 rotas)
| Tema | O que é | Razão | Telas | Textos |
|---|---|---|---|---|
| Claro | rótulos de grupo do menu (/50) | 3,38 | 36 | 229 |
| Claro | nome do portal e rodapé do menu (/40) | 2,53 | 36 | 141 |
| Claro | contador branco sobre âmbar | 2,15 | 34 | 34 |
| Claro | contador branco sobre destructive | 3,78 | 33 | 85 |
| Claro | item ativo do menu (turquesa) | 2,44 | 22 | 24 |
| Claro | letra branca em botão ou selo verde-limão | 1,73 | 5 | 23 |
| Escuro | texto secundário no fundo | 2,91 | 39 | 298 |
| Escuro | texto secundário no card | 2,68 | 31 | 1.151 |
| Escuro | text-primary no card | 1,37 | 9 | 58 |
| Escuro | verde-escuro fixo no card | 1,35 | 6 | 84 |

No conjunto de 397 fotos do claro, 300 têm reprovação; os dois primeiros pares do menu aparecem em 132 e 140 telas (amostra de até 12 textos por foto).

#### Cores fora do sistema
| Tipo | Usos | Valores distintos |
|---|---|---|
| Paleta crua do Tailwind | 1.267 | 356 |
| Hex em classe | 378 | 154 |
| Hex total (635 dos distintos são a tabela Pantone, dado de produto) | 1.405 | 864 |
| rgb/hsl inline (104 no próprio preset, 66 na busca por voz) | 242 | 174 |
| Branco e preto | 431 | 72 |

A recontagem da paleta crua, usada nas etapas, deu 1.278 (11 a mais que o inventário).

| Família | Usos / arquivos | Destino |
|---|---|---|
| amber, yellow | 344 / 78 e 27 / 13 | warning |
| emerald, green | 227 / 44 e 145 / 39 | success |
| red, rose | 95 / 22 e 15 / 6 | destructive |
| blue, sky, cyan | 86 / 35, 21 / 9 e 14 / 8 | info |
| violet, indigo, purple, fuchsia, pink | 116 / 20, 34 / 15, 20 / 9, 15 / 8 e 11 / 4 | primary; no mapa de sazonalidade, escala de brand |
| zinc, slate, gray | 37 / 6, 29 / 6 e 13 / 8 | muted, muted-foreground, border |
| orange, teal, lime | 17 / 6, 8 / 5 e 4 / 2 | warning, info, success |

| Onde se concentra a paleta crua | Usos | Arquivos |
|---|---|---|
| Inteligência comercial | 295 | 17 |
| Conexões | 225 | 20 |
| Orçamentos | 145 | 21 |
| Mapas de técnica sem uso | 72 | 2 |
| Painéis de diagnóstico | 63 | 5 |
| Pedidos | 56 | 7 |
| Selo de preço atualizado | 54 | 1 |
| Telemetria | 33 | 6 |
| Painel de descontos | 31 | 1 |

| Onde se concentra o hex em classe | Usos |
|---|---|
| `src/pages/sicoob/StorefrontDemoPage.tsx` | 124 |
| `src/pages/sicoob/DemoPortalPage.tsx` | 99 |
| `src/components/catalog/CatalogStorefrontHero.tsx` | 50 |
| `src/pages/sicoob/StorePage.tsx` | 48 |
| `src/components/catalog/CatalogHeader.tsx` | 13 |

Destino dos hex mais comuns: #003641 → foreground ou primary; #4D6869 → muted-foreground; #007A70 e #005E55 → brand; #D9E7E5 e #D6E4E2 → border; #E3F5F2 e #F0F7F6 → brand/10.

#### Quantas cores de "ação principal" existem: 8
| Cor | Onde | Quantidade |
|---|---|---|
| brand (turquesa) — a correta | variante padrão de `<Button>` | 409 + 17 explícitos |
| primary (verde-escuro) | `bg-primary` à mão em botões; variante sicoob | 56 em 48 arquivos; 2 |
| sicoob-green (limão, letra branca) | aprovar, criar e salvar das telas Sicoob | 24 em 17 arquivos |
| accent (amarelo) | variante orange | 7 |
| orange (turquesa claro) | busca visual, filtros, chave de acesso | 3 |
| success, emerald e green | aprovar | 2 + 3 com token, 3 cruas |
| cart (verde) | adicionar ao carrinho | 3 telas de produto |
| premium (degradê brand) | recomendações de IA, favoritos | 4 (2 na página de documentação) |

Outros `<Button>`: outline 734, ghost 667, secondary 55, destructive 26, link 18; 107 têm a variante definida em tempo de execução.

## Temas 1 e 10 — Componentes

Base: main ca36a58. Contagens feitas pela árvore de código (TypeScript AST) de src/ (2123 arquivos), descontando os de teste. Medidas de tela: build local com backend falso e dados fictícios, perfil dev, 166 rotas a 1366×768 no tema claro (sonda própria) e 10 telas a 375×812. Conferidas a olho: admin_centrais, admin_limites-desconto, admin_usuarios, admin_telemetria, sicoob_pedidos, gestor_aprovacoes e admin_cadastros a 1366px; orcamentos_id e admin_cms a 375px. O restante está marcado como não verificado visualmente em cada achado.

59 achados: onda 3: 1 · onda 4: 48 · onda 5: 2 · onda 6: 1 · onda 7: 5 · onda 8: 2. Todos os comandos de aceite foram rodados hoje e falham, ou seja, há o que corrigir. As contagens por comando (linhas de texto) podem diferir em poucos itens das contagens por árvore de código (elementos); cada achado informa as duas.

#### O que mais pesa

1. **Botão e campo não têm a mesma altura.** O botão padrão sai com 44px e o campo com 40px. Pior: o min-height fixo do botão anula, sem aviso, 602 pedidos de altura menor em 300 arquivos (E082, E083).
2. **Tabela alta demais.** Linha mediana de 77px na maioria das telas administrativas; ela é a soma de 16+16px de respiro e botões de 44px (E084, depende de E082, E083).
3. **Título de cartão do tamanho do título da página.** CardTitle nasce com 24px e 75% dos usos desfazem isso à mão (E079, B204).
4. **Quatro a cinco botões Voltar ao mesmo tempo no celular**, e em três telas todos tremem sem parar (B424, E091).
5. **Componentes prontos que ninguém usa** (PageHeader, StatusBadge, LoadingState, LoadingButton, paginação) enquanto cada tela refaz os seus (E087, E094, B414, E081, E096, B198).

#### Linha de base

| Indicador | Hoje | Alvo |
|---|---|---|
| Botões que saem na altura pedida pela tela (entre os 681 que pedem altura) | 79/681 = 11,6% | 100% |
| Botões do conteúdo mais altos que a própria classe, medidos na tela | 537/1108 = 48,5% | 0% |
| Pares campo + botão vizinhos com a mesma altura | 2/37 = 5,4% | 100% |
| Campos e seletores em 32, 36 ou 40px | 881/951 = 92,6% | 100% |
| CardTitle que já usa 16px | 163/555 = 29,4% | 100% |
| CardTitle sem tamanho escrito à mão | 138/555 = 24,9% | 100% |
| Etiquetas (Badge) com letra de 12px ou mais | 646/1244 = 51,9% | 100% |
| Telas com o componente Table e linha mediana ≤49px | 0/24 = 0% | 100% |
| Tabelas pelo componente (104 Table contra 34 \<table> de tela) | 104/138 = 75,4% | 100% |
| TableHeader fixo ao rolar | 1/106 = 0,9% | 100% |
| Botões pelo componente (2.048 Button contra 479 \<button>) | 2048/2527 = 81% | ≥88% |
| Seletores pelo componente (234 SelectTrigger contra 12 \<select>) | 234/246 = 95,1% | 100% |
| Rótulos pelo componente (723 Label contra 145 \<label>) | 723/868 = 83,3% | ≥95% |
| Arquivos de aviso já no sonner (370 contra 38) | 370/408 = 90,7% | 100% |
| Janelas com altura máxima | 51/184 = 27,7% | 100% |
| Janelas em largura padrão, sem largura própria | 50/184 = 27,2% | 100% por size |
| Páginas com o cabeçalho PageHeader | 0/136 = 0% | ≥85% |
| Listas vazias com EmptyState (14 contra 210 à mão) | 14/224 = 6,3% | ≥90% |
| Componentes compartilhados com algum uso | 89/109 = 81,7% | 100% |

#### Números do tema

##### Button — 2.048 usos em 702 arquivos
| Variante | Usos | | Tamanho | Usos | Altura pedida → real |
|---|---|---|---|---|---|
| outline | 734 | | sm | 1.027 | 36 → 36 |
| ghost | 667 | | default | 585 | 40 → **44** |
| default | 426 | | icon | 400 | 44 → 44 |
| secondary | 55 | | lg | 27 | 48 → 48 |
| destructive | 26 | | xl | 0 | — |
| link | 18 | | | | |
| orange / premium / sicoob / success | 7 / 4 / 2 / 2 | | | | |
| sicoobSecondary / sicoobAccent | 0 / 0 | | | | |

Sobrescritas anuladas pelo min-height: sm+h-7 171 · icon+h-8 100 · sm+h-8 90 · icon+h-7 71 · icon+h-6 49 · sm+h-6 47 · icon+h-10 26 · icon+h-9 13 · icon+h-5 11 · outras 24. Total 602.
Letra reduzida em botão: text-xs 227 · 10px 52 · 11px 18 · 9px 4. Trio repetido sm + h-7/h-8 + text-xs: 144.
Cor de fundo própria: 71 botões com cor sólida (bg-primary 26, bg-sicoob-green 21).
Mais concentrados: StickyFilterBar, MockupResultCard e GalleryToolbar (7 cada); ImageBulkToolbar, SupplierListHeader, KitCard, layout/Header e sicoob/orders/OrdersPage (6 cada).

##### Campos — 951 Input e SelectTrigger
| Altura | Input | SelectTrigger |
|---|---|---|
| padrão (40) | 468 | 134 |
| h-9 | 94 | 42 |
| h-8 | 98 | 40 |
| h-7 | 20 | 13 |
| h-6 | 7 | 3 |
| h-11 | 16 | 2 |
| h-10 repetido / h-auto / h-12 / h-14 | 5 / 3 / 3 / 3 | 0 |

Campo de busca montado à mão: 117 em 110 arquivos, 6 recuos (pl-9 54, pl-8 34, pl-10 18, pl-7 8, pl-11 2, pl-12 1).

##### Card — 891 usos em 438 arquivos
| Parte | Usos | No padrão | Desvios mais comuns |
|---|---|---|---|
| CardTitle | 555 | 138 (24%) | text-base 163, text-sm 138, text-lg 83, text-xs 21, xl ou maior 11, text-md (não existe) 1 |
| CardHeader | 584 | 300 (51%) | pb-2 129, pb-3 127, pb-4 11 |
| CardContent | 844 | 525 (62%) | p-4 75, p-0 30, p-5 27, pt-6 26, p-3 24, p-6 23, py-8 17 |
| Card (borda) | 891 | — | border-[1.5px] 106, border-border/50 69, /40 28, border-2 15 |
| Card (sombra) | 891 | 848 | shadow-sm 15, shadow-2xl 8, brilho colorido 9 |

##### Tabela a 1366×768 (componente Table)
| Tela | Linha mediana | Maior botão na linha |
|---|---|---|
| gestor_verbas | 133px | 36 |
| mockups_historico | 108px | 44 |
| admin_video-variantes | 105px | 44 |
| admin_cooperativas | 91,5px | 44 |
| admin_cadastros | 81px | 36 |
| admin_usuarios | 78,5px | 44 |
| admin_centrais, singulares, pas, cms, newsletter, campanhas, verbas, permissoes, categories | 77px | 44 |
| admin_roles | 73px | — |
| admin_rbac-rotas | 70,9px | — |
| admin_qualidade_suites, validade-precos | 69px | 36 |
| admin_auditoria, auditoria_evidencias, kit-templates_metricas, rate-limit | 56px | — |

358 de 456 linhas medidas têm 60px ou mais. Cabeçalho: 48px em todas, exceto rbac-rotas (62,5). tabular-nums em 6 de 669 células.

##### Badge — 1.244 usos em 560 arquivos
Letra: 12px ou mais 646 (padrão 442, text-xs 193, maior 11) · 10px 465 · 9px 102 · 8px 19 · 11px 12. Altura forçada h-4/h-5: 154. Cor própria: 270. Variantes: outline 534, secondary 327, default 143, destructive 73, success 4, warning 3.

##### Janelas, painéis e menus
| Superfície | Usos | Larguras distintas | Mais comuns |
|---|---|---|---|
| Dialog | 184 | 27 | padrão 512px 50 · 672px 26 · 448px 38 · 512px repetido 16 · 768px 9 · 896px 10 |
| Sheet | 21 | 14 | 672px 3 · 512px 3 · 448px 4 · 320px 2 |
| AlertDialog | 40 | 3 | padrão 36 · max-w-lg 3 · max-w-md 1 |
| Popover | — | — | auto 13 · 320px 12 · 256px 7 · 224px 5 |
| Menu suspenso | — | — | padrão 16 · 224px 11 · 192px 5 |

Menu lateral principal: 256px aberto e 64px recolhido (SidebarReorganized.tsx), igual nas 115 rotas que o mostram a 1366px; ui/sidebar.tsx define outros valores (256/288/48px) e é usado por 3 arquivos. Sem achado: a largura está coerente.
Altura máxima de Dialog: 133 sem nenhuma; quem define usa 85vh 21, 90vh 14, 95vh 5, 80vh 3, 72/70/64vh.

##### Duplicatas
| Função | Pronto no sistema | Feito à mão | Achado |
|---|---|---|---|
| Cartão de indicador | KpiCard 5, StatCard 1, DataCard 0 | 27 componentes locais | B197, B030 |
| Carregamento | LoadingState 0, LoadingScreen 0, LoadingOverlay ×2 0, LoadingButton 0 | 461 elementos com animate-spin em 340 arquivos (240 em botões, 221 fora) | E094, B414, B177 |
| Aviso | sonner 370 arquivos | use-toast 38 | E090 |
| Voltar | BackButton 8, FloatingBackButton 1 | 61 em 47 arquivos (16 no título de páginas) | B424, E091, E140 |
| Caminho | PersistentBreadcrumbs 2, Breadcrumbs 1 (morto), DynamicBreadcrumbs 0 | 4 listas de nomes de rota | E141 |
| Ações em lote | BulkActionsBar 1, BulkSelectionBar 1 | 8 outros desenhos | B208 |
| Confirmação | askConfirm 28 arquivos, ConfirmDialog/DeleteConfirmDialog 8 | AlertDialog em 34 arquivos, 3 prompt, 1 window.confirm | B209, E129, B480 |
| Vazio | EmptyState 14 usos | 210 blocos em 184 arquivos | B176, B413 |
| Erro | nenhum | 43 componentes em 42 arquivos | E080 |
| Situação | StatusBadge 0 | 23 componentes locais | E087, E088, E122, B169 |
| Cabeçalho de página | PageHeader 0 | 148 h1 em 136 páginas, 16 combinações de tamanho | E081, E096 |
| Paginação | pagination 0 | 10 | B198 |

A contagem de `animate-spin` dá 454 por linha e 461 por elemento.

##### HTML cru fora de ui/
\<button> 479 em 263 arquivos (230 sem type; 447 sem classe de foco própria, mas src/index.css já aplica foco global a button) · \<input> 44 em 41 (24 são envio de arquivo) · \<select> 12 em 10 · \<textarea> 2 · \<table> 34 de tela · \<label> 145 em 72. Mais concentrados em \<button>: BridgeMetricsOverlay, PresentationMode e StorefrontDemoPage (8 cada), CartHeaderButton (7).

##### Estilo inline e !important
Atributo style: 531 elementos em 231 arquivos, fora o PDF; 60 são da folha de aprovação para impressão. Só 86 têm valor fixo, e quase todos são legítimos (área segura do celular, contenção de rolagem, atraso de animação, folha A4). **Sem achado**: trocar por classe não muda nada para quem usa.
!important em className: 12 classes em 6 elementos; 4 elementos a corrigir (B483). Em CSS são 104 linhas (index.css 84, performance-polish 11, App.css 6, responsive 3), assunto do tema de estilos globais.

## Tema 12 — Estados, confirmação e retorno

Achados: 129 (31 itens entre E080 e B378). 42 de impacto alto, 59 médio, 28 baixo. Todos os critérios de aceite por comando foram executados hoje e falham.

**Como foi medido.** Análise da árvore do código (TypeScript) e leitura das telas prioritárias. Este levantamento é do código. As listas vazias foram vistas depois, em foto, pela auditoria de telas (seção 4); o estado de erro não foi fotografado.

#### Linha de base

| Medida | Hoje | % |
|---|---|---|
| Consumos de consulta em tela que leem carregamento | 406 de 643 | 63,1% |
| Consumos de consulta em tela que leem erro | 197 de 643 | 30,6% |
| Páginas de rota com algum sinal de carregamento | 132 de 149 | 88,6% |
| Páginas de rota com algum sinal de vazio | 124 de 149 | 83,2% |
| Páginas de rota com algum sinal de erro na tela | 73 de 149 | 49,0% |
| Páginas de rota com mensagem de sucesso | 91 de 149 | 61,1% |
| Botões assíncronos com estado de envio | 125 de 245 | 51,0% |
| Gravações (useMutation alcançáveis) com onError ou catch | 173 de 231 | 74,9% |
| Gravações alcançáveis com aviso de sucesso no hook | 183 de 231 | 79,2% |
| Perguntas por função que usam askConfirm em vez de janela do navegador | 31 de 35 | 88,6% |

Leitura dos números:
- "Páginas" são os 149 arquivos distintos de rota. O sinal é procurado no arquivo da página e nos componentes que ele importa diretamente; estar presente não prova que cobre a consulta principal. Páginas sem dados (ajuda, instalar, 403) entram no denominador, então 100% não é a meta.
- Gravações sem onError no hook são um teto: algumas tratam o erro onde são chamadas (exemplo: `AdminRecomendacoesRamoPage.tsx:255`).
- Botões: estimativa pelo nome da variável em `disabled`/`loading`; parte dos 120 é copiar ou baixar.
- `src/lib/query-config.ts:122` cria o cliente de consultas sem tratamento global de erro e sem refazer a consulta ao voltar à tela. Uma consulta que falha fica falhada até recarregar, por isso o botão "Tentar novamente" é necessário.

#### 1. Componentes base × estados

| Componente | Onde | Hover | Foco | Pressionado | Desabilitado | Carregando | Erro | Achado |
|---|---|---|---|---|---|---|---|---|
| Button | button.tsx:9 | sim | sim | sim (menos `link`) | sim | **não** | não se aplica | E094 |
| Input | input.tsx:11 | sim (:18) | sim (:15) | — | sim (:19) | — | sim (:11) | — |
| Textarea | textarea.tsx:11 | sim (:16) | sim (:14) | — | sim (:18) | — | **não** | B184 |
| SelectTrigger | select.tsx:20 | sim (:25) | parcial: `focus:` (:23) | — | sim (:27) | — | **não** | B185 |
| Checkbox | checkbox.tsx:14 | **não** | sim | **não** | sim | — | **não** | B186 |
| RadioGroupItem | radio-group.tsx:23 | **não** | sim | **não** | sim | — | **não** | B487 |
| Switch | switch.tsx:12 | **não** | sim | **não** | sim | **não** | — | B488 |
| Slider (alça) | slider.tsx:18 | **não** | sim | **não** | sim | — | — | B489 |
| Toggle | toggle.tsx:8 | sim | sim | **não** | sim | — | — | — (menor) |
| TabsTrigger | tabs.tsx:30 | sim (:33) | sim (:38) | **não** | sim (:39) | — | — | — (menor) |
| AccordionTrigger | accordion.tsx:25 | sublinhado | só regra global | **não** | **não** | — | — | B490 |
| Dialog: fechar | dialog.tsx:87 | sim | parcial: `focus:` | **não** | sim | — | — | — (tema acessibilidade) |
| Sheet: fechar | sheet.tsx:60 | sim | parcial: `focus:`; texto "Close" (:62) | **não** | sim | — | — | — (tema textos) |
| DropdownMenuItem | dropdown-menu.tsx:82 | via foco | sim (`focus:bg-accent`) | **não** | sim | **não** | — | — |
| DropdownMenuSubTrigger | dropdown-menu.tsx:28 | via foco | sim | **não** | **não** | — | — | — (menor) |
| Calendar: dia | calendar.tsx:36 | sim (herda ghost) | sim (herda Button) | sim (herda) | sim (:43) | — | — | — |
| AlertDialogAction | alert-dialog.tsx:76 | sim (herda) | sim (herda) | sim (herda) | sim (herda) | **não** | — | E095 |
| StatCard com onClick | StatCard.tsx:91 | sim, mesmo sem ação (:95) | **não** | **não** | — | — | — | B187 |

"—" nas colunas de estado significa que não se aplica ao componente. `LoadingButton`, `IconButton`, `DataCard`, `LoadingOverlay`, `pagination`, `carousel` e `input-otp` não são alcançados por nenhuma rota. `aria-invalid` aparece 15 vezes em 9 arquivos.

#### 2. Telas de tarefa frequente

| Rota | Carregando | Vazio | Erro | Sucesso | Achados |
|---|---|---|---|---|---|
| `/orcamentos` | sim | sim | sim | sim | — |
| `/orcamentos/kanban` | sim | sim | só aviso rápido | sim | B050 |
| `/orcamentos/dashboard` | sim | sim | só aviso rápido | não se aplica | B381 |
| `/orcamentos/historico-aprovacoes` | sim | sim | **não** | não se aplica | B382 |
| `/orcamentos/:id` | sim | sim | sim | sim | — |
| `/pedidos` | sim | sim | sim | sim | — |
| `/pedidos/:id` | sim | sim | **vira "não encontrado"** | sim | B049 |
| `/pedidos/:id/auditoria` | sim | sim | **não** | não se aplica | B380 |
| `/sicoob/pedidos` | sim | texto errado sem filtro | **não** | sim | E126, E135, B045 |
| `/sicoob/pedidos/kanban` | sim | sim | **não** | sim | B047 |
| `/sicoob/pedidos/:id` | só texto | **tela em branco** | **tela em branco** | sim | E127, E136, B379 |
| `/gestor/aprovacoes` | sim | sim | **tabela sem linhas** | sim | E128, E129, B048 |
| `/pa/verba` | **não** | engana na carga e no erro | **não** | sim | E125 |
| `/gestor/verbas` | sim | sim | **não** | sim | B061 |
| `/admin/verbas` | parcial | sim | só aviso rápido | sim | B072 |
| `/produtos` | sim | sim | **não** | sim | E131 |
| `/carrinhos` | sim | sim | **só com id na URL** | sucesso antes da hora ao limpar | E130, B052, B053, B054, B410, B357 |
| `/meus-kits` | sim | sim | **não** | sim | B055 |
| `/colecoes` | sim | sim | **não** | sim | B383 |
| `/colecoes/:id` | sim | sim | **não** | sim | B384 |
| `/favoritos` | sim | sim | **não** | sim | B056 |
| `/clientes` | sim | sim | sim | não se aplica | — |
| `/clientes/:id` | sim | sim | parcial | não se aplica | B556 |
| `/notificacoes` | só texto | sim | **não** | **não** ao limpar | B385 |
| `/gestor/metas` | parcial | sim | **não** | sim | B058 |
| `/gestor/alertas` | **não** | não se aplica | **não** | sim | B071 |
| `/gestor/centros-custo` | sim | sim | **não** | sim | B386 |
| `/gestor/campanhas` | sim | sim | **não** | sim | B387 |
| `/gestor/marketing/artes` | sim | sim | **não** | sim | B059, B060 |
| `/gestor/marketing/competencias` | sim | sim | **não** | sim | B389 |
| `/gestor/auditoria` | sim | sim | **não** | não se aplica | B388 |

Modelos a copiar: `/clientes`, `/pedidos`, `/orcamentos/:id` e o aviso de verba em `src/pages/sicoob/orders/OrderDetailPage.tsx:306`.

#### 3. Ações destrutivas

| Situação | Quantidade | Achados |
|---|---|---|
| Ação destrutiva gravada sem confirmação (achados) | 37 | B053, B057, B062, B064, B065, B066, B396, B067, B397, B398, B068, B069, B399, B400, B401, B402, B070, B403, B404, B405, B406, B407, B408, B409, B410, B357, B358, B359, B360, B361, B362, B550, B551, B552, B375, B046, B376 |
| Confirmação que não cita o item ou tem texto errado (achados) | 19 | B379, B048, B051, B055, B063, B363, B043, B044, B364, B365, B366, B367, B368, B369, B370, B371, B372, B373, B374 |
| Janela nativa do navegador | 4 | E129, B412, B554, B555 |

Janelas nativas: `GestorApprovalsPage.tsx:204`, `AdminRecomendacoesRamoPage.tsx:254`, `QuoteBuilderSummaryColumn.tsx:199`, `QuoteConsolidationPanel.tsx:490`. São 31 chamadas de `askConfirm` e 36 arquivos com `<AlertDialog>`. Exclusões que só mexem em rascunho local, filtro ou memória não contam.

#### 4. Botão assíncrono sem estado de envio: onde mais concentra

| Arquivo | Botões |
|---|---|
| `src/components/admin/connections/WebhooksTab.tsx` | 4 |
| `src/pages/admin/AdminVerbasPage.tsx` | 4 |
| `src/components/admin/security/ActiveIpsList.tsx` | 3 |
| `src/components/mockup/ShareMenu.tsx` | 3 |
| `src/components/security/GeoBlockingManager.tsx` | 3 |
| `src/components/workflows/WorkflowCanvas.tsx` | 3 |
| `src/pages/admin/AdminCampanhasPage.tsx` | 3 |
| `src/pages/sicoob/SicoobInvitationsPage.tsx` | 3 |

#### 5. Consultas que engolem ou ignoram o erro

22 consultas, 21 alcançáveis. Concentração: `useProductVideoGallery.ts` (3, linhas 137, 157, 181), `useProductImageGallery.ts` (2), `useProductRecommendations.ts` (2), `useCommercialIntelligence.ts` (2). As galerias viraram achado (B377, B378). `BundleSuggestionCard.tsx:35` some quando falha e `KitHealthCard.tsx:90` fica sem o histórico de comparação; são blocos secundários e não viraram achado.

<details><summary>Estados de todas as rotas (sinal no código)</summary>

| Rota | Carregando | Vazio | Erro | Sucesso | Consultas: total / leem carga / leem erro |
|---|---|---|---|---|---|
| `/admin/sicoob` | sim | sim | sim | sim | 15 / 8 / 4 |
| `/admin/sicoob/notificacoes` | sim | sim | sim | sim | 1 / 1 / 1 |
| `/admin/notificacoes` | sim | sim | sim | sim | 2 / 2 / 2 |
| `/admin/usuarios` | sim | sim | sim | sim | 6 / 5 / 1 |
| `/admin/cadastros` | sim | sim | **não** | **não** | 33 / 16 / 12 |
| `/admin/cadastros/produtos/novo` | sim | sim | **não** | **não** | 30 / 24 / 6 |
| `/admin/cadastros/produtos/:id` | sim | sim | **não** | sim | 31 / 25 / 6 |
| `/admin/categories` | sim | sim | **não** | sim | 0 / 0 / 0 |
| `/admin/qualidade-catalogo` | sim | **não** | sim | **não** | 1 / 1 / 1 |
| `/admin/qualidade/suites` | sim | sim | sim | **não** | 1 / 1 / 1 |
| `/admin/centrais` | sim | sim | **não** | sim | 0 / 0 / 0 |
| `/admin/singulares` | sim | sim | **não** | sim | 0 / 0 / 0 |
| `/admin/pas` | sim | sim | **não** | sim | 0 / 0 / 0 |
| `/admin/estrutura-legada` | sim | sim | sim | **não** | 1 / 1 / 1 |
| `/admin/evidencia-aceite` | sim | sim | sim | sim | 1 / 1 / 1 |
| `/admin/cooperativas` | sim | sim | **não** | sim | 0 / 0 / 0 |
| `/admin/cms` | sim | sim | sim | sim | 4 / 4 / 4 |
| `/admin/newsletter` | sim | sim | **não** | sim | 0 / 0 / 0 |
| `/admin/campanhas` | sim | sim | **não** | sim | 0 / 0 / 0 |
| `/admin/verbas` | sim | sim | sim | sim | 1 / 0 / 0 |
| `/admin/validade-precos` | sim | sim | sim | **não** | 1 / 1 / 1 |
| `/admin/limites-desconto` | sim | sim | **não** | sim | 3 / 1 / 0 |
| `/admin/permissoes` | sim | **não** | **não** | sim | 0 / 0 / 0 |
| `/admin/roles` | **não** | **não** | **não** | **não** | 0 / 0 / 0 |
| `/admin/role-permissoes` | sim | **não** | **não** | sim | 0 / 0 / 0 |
| `/admin/video-variantes` | sim | sim | **não** | **não** | 1 / 1 / 0 |
| `/admin/kit-templates` | sim | sim | **não** | **não** | 1 / 1 / 0 |
| `/admin/usuarios/promover` | sim | sim | sim | sim | 0 / 0 / 0 |
| `/admin/auditoria` | sim | sim | **não** | sim | 1 / 1 / 1 |
| `/admin/business` | sim | sim | sim | **não** | 5 / 3 / 1 |
| `/admin/kit-templates/metricas` | sim | sim | **não** | **não** | 3 / 3 / 0 |
| `/admin/auditoria/evidencias` | sim | sim | sim | **não** | 2 / 2 / 1 |
| `/admin/qa/run/:id` | sim | **não** | **não** | sim | 3 / 2 / 0 |
| `/admin/auditoria/enterprise` | sim | sim | sim | **não** | 3 / 2 / 2 |
| `/dev/challenge-examples` | **não** | **não** | **não** | sim | 0 / 0 / 0 |
| `/sicoob/qa/preflight` | sim | sim | sim | sim | 1 / 1 / 0 |
| `/admin/telemetria` | sim | sim | sim | sim | 29 / 25 / 8 |
| `/admin/performance` | sim | sim | sim | sim | 4 / 4 / 3 |
| `/admin/seguranca` | sim | sim | **não** | sim | 0 / 0 / 0 |
| `/admin/seguranca-acesso` | sim | sim | **não** | sim | 0 / 0 / 0 |
| `/admin/conexoes` | sim | sim | sim | sim | 17 / 10 / 3 |
| `/admin/external-db` | sim | sim | **não** | sim | 0 / 0 / 0 |
| `/external-db-test` | sim | sim | sim | **não** | 0 / 0 / 0 |
| `/admin/prompts-ia` | sim | sim | **não** | sim | 0 / 0 / 0 |
| `/admin/workflows` | sim | sim | **não** | sim | 0 / 0 / 0 |
| `/admin/rbac-rotas` | **não** | sim | **não** | **não** | 0 / 0 / 0 |
| `/admin/qa/laboratorio` | **não** | **não** | **não** | **não** | 0 / 0 / 0 |
| `/admin/qa/release-evidences` | sim | sim | sim | sim | 2 / 1 / 0 |
| `/admin/seguranca/rls` | sim | sim | **não** | sim | 1 / 1 / 0 |
| `/admin/seguranca/chaves` | sim | sim | sim | sim | 1 / 1 / 1 |
| `/admin/seguranca/migracao-papeis` | sim | sim | **não** | sim | 0 / 0 / 0 |
| `/admin/rate-limit` | sim | sim | **não** | sim | 0 / 0 / 0 |
| `/admin/login-attempts` | sim | sim | **não** | **não** | 2 / 1 / 0 |
| `/admin/consumo-ia` | sim | sim | **não** | sim | 4 / 4 / 0 |
| `/admin/rls-denials` | sim | sim | **não** | **não** | 1 / 1 / 0 |
| `/admin/auditoria-propriedade` | sim | sim | **não** | sim | 1 / 1 / 0 |
| `/status` | sim | sim | sim | **não** | 1 / 1 / 1 |
| `/loja` | sim | sim | sim | **não** | 1 / 1 / 1 |
| `/produtos` | sim | sim | sim | sim | 38 / 25 / 14 |
| `/produto/:id` | sim | sim | sim | sim | 33 / 20 / 11 |
| `/novidades` | sim | sim | sim | **não** | 11 / 8 / 3 |
| `/colecoes` | sim | sim | **não** | sim | 7 / 4 / 0 |
| `/colecoes/:id` | sim | sim | **não** | sim | 10 / 6 / 1 |
| `/estoque` | sim | sim | **não** | sim | 7 / 6 / 3 |
| `/favoritos` | sim | sim | **não** | sim | 17 / 9 / 1 |
| `/comparar` | sim | sim | **não** | sim | 4 / 2 / 0 |
| `/reposicao` | sim | sim | sim | **não** | 11 / 8 / 3 |
| `/meus-kits` | sim | sim | **não** | sim | 4 / 2 / 0 |
| `/mockups/historico` | sim | sim | **não** | sim | 1 / 1 / 0 |
| `/tendencias` | sim | sim | sim | sim | 11 / 8 / 8 |
| `/inteligencia-comercial` | sim | sim | sim | sim | 19 / 13 / 4 |
| `/ferramentas/bi` | sim | sim | sim | sim | 52 / 28 / 23 |
| `/ferramentas/bi/comparar` | sim | sim | **não** | **não** | 2 / 2 / 0 |
| `/dropbox` | sim | sim | **não** | **não** | 0 / 0 / 0 |
| `/loja-demo` | sim | sim | **não** | **não** | 0 / 0 / 0 |
| `/demonstracao` | **não** | **não** | **não** | **não** | 0 / 0 / 0 |
| `/login` | sim | **não** | sim | sim | 0 / 0 / 0 |
| `/reset-password` | sim | sim | sim | sim | 0 / 0 / 0 |
| `/convite/:token` | sim | **não** | sim | sim | 2 / 1 / 1 |
| `/verificacao/:id` | sim | **não** | sim | **não** | 0 / 0 / 0 |
| `/sso/callback` | **não** | **não** | **não** | **não** | 0 / 0 / 0 |
| `/colecao-publica/:token` | sim | sim | sim | sim | 0 / 0 / 0 |
| `/approve/:token` | sim | sim | sim | sim | 1 / 1 / 1 |
| `/kit/:token` | sim | **não** | sim | **não** | 0 / 0 / 0 |
| `/comparar-publica/:token` | sim | sim | sim | sim | 0 / 0 / 0 |
| `/dossie/:token` | sim | sim | sim | **não** | 10 / 6 / 6 |
| `/lista-publica/:token` | sim | sim | sim | **não** | 4 / 2 / 2 |
| `/magic-up-publico/:token` | sim | sim | sim | sim | 0 / 0 / 0 |
| `/orcamentos` | sim | sim | sim | sim | 3 / 2 / 2 |
| `/orcamentos/dashboard` | sim | sim | **não** | **não** | 2 / 2 / 0 |
| `/orcamentos/kanban` | sim | sim | **não** | sim | 8 / 2 / 0 |
| `/orcamentos/templates` | sim | sim | **não** | sim | 0 / 0 / 0 |
| `/orcamentos/novo` | sim | sim | sim | sim | 11 / 8 / 1 |
| `/orcamentos/historico-aprovacoes` | sim | sim | **não** | **não** | 1 / 1 / 0 |
| `/meus-orcamentos` | sim | sim | sim | sim | 4 / 3 / 2 |
| `/orcamentos/:id` | sim | sim | sim | sim | 11 / 5 / 2 |
| `/carrinhos` | sim | sim | sim | sim | 3 / 1 / 1 |
| `/gestor/centros-custo` | sim | sim | **não** | sim | 2 / 1 / 0 |
| `/gestor/campanhas` | sim | sim | **não** | sim | 7 / 3 / 0 |
| `/pa/verba` | **não** | sim | **não** | sim | 2 / 0 / 0 |
| `/dashboard-pa` | sim | sim | sim | **não** | 2 / 2 / 1 |
| `/gestor/compras` | sim | sim | sim | sim | 15 / 12 / 7 |
| `/gestor` | sim | sim | sim | **não** | 3 / 2 / 1 |
| `/gestor/agregados` | sim | sim | sim | sim | 4 / 3 / 4 |
| `/gestor/convites` | sim | sim | sim | sim | 6 / 2 / 3 |
| `/gestor/aprovacoes` | sim | sim | sim | sim | 4 / 3 / 2 |
| `/gestor/delegacoes` | sim | sim | sim | sim | 2 / 1 / 1 |
| `/gestor/verbas` | sim | sim | sim | sim | 6 / 5 / 4 |
| `/gestor/metas` | sim | sim | **não** | sim | 3 / 2 / 0 |
| `/gestor/alertas` | **não** | **não** | **não** | sim | 2 / 0 / 0 |
| `/gestor/auditoria` | sim | sim | **não** | **não** | 13 / 9 / 8 |
| `/gestor/marketing/artes` | sim | sim | **não** | sim | 1 / 1 / 0 |
| `/gestor/marketing/competencias` | sim | sim | **não** | sim | 3 / 1 / 0 |
| `/vendedor/dashboard` | sim | sim | sim | **não** | 2 / 2 / 1 |
| `/relatorios/sicoob` | sim | sim | sim | sim | 3 / 3 / 3 |
| `/kpis/sicoob` | sim | sim | sim | **não** | 1 / 1 / 1 |
| `/gestor/orcamentos` | sim | sim | sim | sim | 16 / 8 / 4 |
| `/sicoob/pedidos` | sim | sim | sim | sim | 7 / 3 / 1 |
| `/sicoob/pedidos/kanban` | sim | sim | **não** | **não** | 1 / 1 / 0 |
| `/sicoob/pedidos/:id` | sim | sim | sim | sim | 30 / 13 / 6 |
| `/sicoob/logistica` | sim | sim | sim | **não** | 1 / 1 / 1 |
| `/sicoob/vendas` | sim | sim | sim | **não** | 1 / 1 / 1 |
| `/ajuda` | sim | **não** | **não** | **não** | 0 / 0 / 0 |
| `/instalar` | **não** | **não** | **não** | **não** | 0 / 0 / 0 |
| `/mockup-generator` | sim | sim | sim | sim | 7 / 6 / 2 |
| `/magic-up` | sim | sim | **não** | **não** | 4 / 2 / 1 |
| `/match` | sim | sim | sim | **não** | 3 / 2 / 1 |
| `/montar-kit` | sim | sim | sim | sim | 19 / 9 / 3 |
| `/simulador` | sim | sim | **não** | sim | 4 / 2 / 0 |
| `/simulador-precos` | sim | **não** | **não** | **não** | 7 / 4 / 2 |
| `/busca-preco` | sim | sim | **não** | **não** | 3 / 2 / 0 |
| `/simulador-personalizacao` | **não** | **não** | **não** | **não** | 0 / 0 / 0 |
| `/busca-avancada` | **não** | sim | **não** | **não** | 1 / 0 / 0 |
| `/` | sim | sim | sim | sim | 32 / 20 / 10 |
| `/dashboard` | sim | sim | sim | sim | 8 / 7 / 2 |
| `/perfil` | sim | sim | sim | sim | 1 / 1 / 1 |
| `/seguranca` | **não** | **não** | **não** | **não** | 0 / 0 / 0 |
| `/pedidos` | sim | sim | sim | **não** | 4 / 3 / 3 |
| `/pedidos/:id` | sim | sim | **não** | sim | 9 / 7 / 0 |
| `/clientes` | sim | sim | sim | **não** | 2 / 2 / 1 |
| `/clientes/:id` | sim | sim | sim | **não** | 3 / 3 / 2 |
| `/notificacoes` | sim | sim | **não** | **não** | 6 / 4 / 0 |
| `/admin/temas` | **não** | **não** | **não** | sim | 0 / 0 / 0 |
| `/pedidos/:id/auditoria` | sim | sim | **não** | **não** | 2 / 1 / 0 |
| `/admin/design-system/colors` | **não** | **não** | **não** | sim | 0 / 0 / 0 |
| `/admin/saude-testes` | **não** | **não** | **não** | **não** | 0 / 0 / 0 |
| `/admin/recomendacoes-ramo` | sim | **não** | sim | sim | 2 / 1 / 1 |
| `/403` | **não** | **não** | **não** | **não** | 0 / 0 / 0 |
| `/rota-inexistente` | **não** | **não** | **não** | **não** | 0 / 0 / 0 |

Rotas com 0 consultas buscam dados com useEffect. Nas telas administrativas desse grupo que foram lidas (centrais, singulares, PAs, cooperativas, newsletter, campanhas, permissões, papéis), o erro vira um aviso rápido e depois a tela mostra o vazio.

</details>

## Tema 13 — Acessibilidade e navegação

73 achados. Por onda: 2: 3 · 4: 6 · 5: 19 · 6: 17 · 8: 25 · 9: 2 · 10: 1. Impacto: A: 17 · M: 44 · B: 12. Esforço: P: 46 · M: 26 · G: 1.

**Como foi medido.** Base main ca36a58. (1) Leitura da árvore do código em 1.286 arquivos .tsx. (2) Build local com backend FALSO e dados fictícios, perfil `dev`: 166 rotas a 1366 px no tema claro, lendo a árvore de acessibilidade do Chromium. (3) Testes de comportamento em telas escolhidas: Tab, Esc, abas, voltar, menu recolhido e celular a 375 px. Telas que mostraram "Ops" por causa do dado falso não viraram achado. Todo comando de aceite foi rodado hoje e ainda não atinge o alvo.

#### Linha de base

| Medida | Hoje | % |
|---|---|---|
| Imagens com texto alternativo (código) | 214 de 214 | 100% |
| Botões e links com nome (código) | 2.994 de 3.170 | 94,4% |
| Controles com nome (tela, 1366 px) | 11.685 de 12.365 | 94,5% |
| Campos com rótulo ligado (código) | 532 de 1.250 | 42,6% |
| Campos com rótulo (tela, 1366 px) | 520 de 605 | 86,0% |
| Elementos sem semântica com clique que também aceitam teclado (código) | 53 de 160 | 33,1% |
| Usos de outline-none com foco substituto (código) | 114 de 122 | 93,4% |
| Temas com anel de foco de 3:1 ou mais | 1 de 2 | 50% |
| Telas com exatamente 1 h1 | 141 de 165 | 85,5% |
| Telas sem salto de nível de título | 61 de 165 | 37,0% |
| Alvos com 24 px ou mais (1366 px) | 8.924 de 9.345 | 95,5% |
| Atalhos do topo que funcionam | 1 de 3 | 33,3% |
| Arquivos com framer-motion que consultam "reduzir movimento" | 3 de 134 | 2,2% |
| Telas internas com exatamente 1 item ativo no menu | 50 de 138 | 36,2% |
| Telas internas com nomes certos em todo o caminho | 24 de 145 | 16,6% |
| Telas com filtro ou aba que guardam o estado no endereço | 13 de 69 | 18,8% |
| Páginas com título de aba próprio | 133 de 149 | 89,3% |

Os 94,5% e os 86% medidos na tela são melhores que o código porque diálogos, formulários e abas fechadas não aparecem na carga da página. A meta deve usar o número do código. A diferença entre 138 e 145 telas internas: 7 não mostraram o menu, 5 delas por erro causado pelo dado falso.

#### O que mais pesa

1. **No celular há 4 ou 5 botões Voltar ao mesmo tempo** nas 12 telas medidas (E091); no computador, 24 rotas têm dois (E140, B431).
2. **O Voltar perde o trabalho.** Clientes e o quadro de pedidos esquecem a busca; Orçamentos já guarda e serve de modelo (E144, B027, B234, B338, B339, B252, B340).
3. **O menu não diz onde você está** em 68 de 138 telas, e em 20 acende dois itens (E138, E139, B421).
4. **Produto, orçamento e pedido não abrem pelo teclado** a partir das listas (E143, B025, B026).
5. **O foco some no tema escuro**: 1,49:1, contra o mínimo de 3:1 (E066). A correção mexe em poucas linhas de um arquivo só.

#### Botões e links sem nome

176 em 128 arquivos (mais 26 que só têm `title`; têm nome, por isso ficaram fora).

| Área | Botões | Arquivos | Achado |
|---|---|---|---|
| Administração | 75 | 48 | B333 |
| Catálogo, estoque, coleções, kit e carrinho | 52 | 40 | B332 |
| Pedidos e aprovações | 21 | 15 | B023 |
| Mockup, simulador e ferramentas | 17 | 15 | B544 |
| Orçamentos | 11 | 10 | B227 |

| Arquivos que mais concentram | Botões |
|---|---|
| src/components/inventory/StockFilterToolbar.tsx | 7 |
| src/components/admin/connections/WebhooksTab.tsx | 3 |
| src/components/admin/products/ProductRamosSection.tsx | 3 |
| src/components/admin/suppliers-manager/SupplierFormDialog.tsx | 3 |
| src/components/cms/BannerCarousel.tsx | 3 |
| src/components/orders/BatchExportDialog.tsx | 3 |
| src/pages/GestorApprovalsPage.tsx | 3 |
| src/components/admin/CouponManager.tsx | 2 |
| src/components/admin/DevAccessAuditAlert.tsx | 2 |
| src/components/admin/DiscountManagementPanel.tsx | 2 |

Telas com mais controles sem nome (inclui seletor, caixa e alça de arrastar):

| Rota | Sem nome | Controles |
|---|---|---|
| /orcamentos/kanban | 46 | 99 |
| /admin/campanhas | 37 | 89 |
| /admin/sicoob | 36 | 114 |
| /admin/singulares | 36 | 102 |
| /admin/pas | 36 | 84 |
| /admin/cooperativas | 36 | 84 |
| /admin/role-permissoes | 36 | 100 |
| /orcamentos/templates | 36 | 84 |
| /orcamentos/:id/editar | 24 | 141 |
| /orcamentos/novo | 22 | 86 |
| /dashboard | 22 | 165 |
| /admin/categories | 21 | 77 |
| /admin/cms | 21 | 80 |
| /orcamentos | 21 | 176 |
| /orcamentos/lista | 21 | 177 |
| /meus-orcamentos | 21 | 181 |
| /gestor/orcamentos | 21 | 190 |
| /sicoob/pedidos/:id | 21 | 120 |
| / | 20 | 333 |
| /gestor/aprovacoes | 19 | 164 |

#### Campos sem rótulo

718 de 1.250. Destes, 419 têm rótulo visível ao lado, só que solto; 136 têm apenas placeholder; 163 não têm nada.

| Tipo de campo | Sem rótulo |
|---|---|
| Input | 402 |
| SelectTrigger | 189 |
| Switch | 51 |
| Textarea | 31 |
| Slider | 15 |
| Checkbox | 13 |
| input | 11 |
| select | 5 |

| Área | Rótulo solto | Só placeholder | Nada | Arquivos |
|---|---|---|---|---|
| Administração | 285 | 66 | 72 | 112 |
| Demais telas | 83 | 55 | 65 | 117 |
| Pedidos | 33 | 9 | 3 | 26 |
| Orçamentos | 18 | 6 | 23 | 24 |

| Arquivos que mais concentram | Campos |
|---|---|
| src/components/admin/suppliers-manager/SupplierFormDialog.tsx | 51 |
| src/components/admin/products/NewSupplierDialog.tsx | 19 |
| src/components/admin/products/kit-components/ComponentForm.tsx | 17 |
| src/components/admin/products/new-supplier/tabs/AddressTab.tsx | 17 |
| src/components/admin/products/VariantForm.tsx | 14 |
| src/components/admin/techniques-manager/TechniqueFormDialog.tsx | 14 |
| src/components/admin/ProductPersonalizationManager.tsx | 12 |
| src/components/admin/personalization-manager/ComponentAccordionItem.tsx | 10 |
| src/components/admin/products/new-supplier/tabs/BasicDataTab.tsx | 10 |
| src/components/admin/products/kit-components/PrintAreaForm.tsx | 9 |

#### Clique sem teclado

160 cliques em div, span, li, tr e cartões; 107 sem papel, foco nem tecla, em 92 arquivos. A sonda visual registra 0 "div clicável" porque ela só vê o atributo HTML, não o evento do React.

| Padrão | Pontos | Achado |
|---|---|---|
| Linha de orçamento | 1 modelo, 4 telas | E143 |
| Cartões de pedido e quadros | 3 | B025 |
| Produto (cartão, lista, tabela, carrosséis, carrinho) | 8 | B026 |
| Áreas de envio de arquivo | 3 | B297 |
| Cabeçalho ordenável | 1 modelo, 6 telas | B181 |
| Linhas de tabela da administração e do estoque | 9 | B335 |
| Avisos, coleções, cartões de escolha, categorias | 1 + 6 + 7 + 4 | B228, B298, B336, B299 |

#### Foco

O problema de "outline-none sem substituto" **quase não existe para quem usa teclado**: ao primeiro Tab o app liga a classe `keyboard-mode`, que desenha contorno de 3 px em tudo. Dos 8 usos sem substituto na própria classe, 4 são contêineres. O que falha é a cor no escuro.

| Situação | Contraste |
|---|---|
| Claro, 190 100% 13% sobre o fundo | 12,11:1 |
| Escuro hoje, mesmo valor sobre 240 6% 6% | 1,49:1 |
| Escuro hoje, sobre a superfície 240 5% 9% | 1,41:1 |
| Escuro proposto, 190 90% 42% sobre o fundo | 7,08:1 |
| Escuro proposto, sobre o campo 240 5% 14% | 5,85:1 |

#### Alvos menores que 24 px

421 de 9.345 controles, em 17 telas (1366 px).

| Tela | Menores que 24 px | Controles | Causa principal | Achado |
|---|---|---|---|---|
| admin_conexoes_status | 89 | 301 | pontos de 10×10 | B528 |
| admin_conexoes | 89 | 288 | pontos de 10×10 | B528 |
| admin_role-permissoes | 39 | 97 | caixas de 20×20 | B182 |
| orcamentos, orcamentos_lista, meus-orcamentos, orcamentos_kanban | 26 cada | 79 a 128 | caixas de 20×20, no quadro 16×16 | B182, B231 |
| orcamentos_id_editar | 23 | 142 | caixas, Prazo/Data, etiquetas | B182, B229 |
| admin_seguranca_migracao-papeis | 18 | 119 | caixas | B182 |
| gestor_aprovacoes | 18 | 161 | caixas | B182 |
| produto_id | 14 | 103 | abas de período de 20 px | B527 |
| estoque | 11 | 94 | etiquetas de 19 px | B300 |
| admin_singulares | 6 | 100 | link de texto na tabela | sem achado (link em linha) |
| montar-kit | 5 | 88 | opções de 20×20, "Pular tour" | B182, B013 |
| carrinhos_cartId, carrinhos, produtos | 3, 1, 1 | 94 a 103 | quantidade espremida, observação | B230 |

#### Voltar em duplicidade

A 375 px: pedidos, pedidos_id, comparar, clientes_id, estoque e produto_id mostram 4; orcamentos_id, orcamentos_kanban, gestor_aprovacoes, sicoob_pedidos_id, sicoob_pedidos_kanban e admin_limites-desconto mostram 5. Entre 640 e 1023 px, pelo código, são 2.

A 1366 px, 29 rotas têm a seta da barra e outra com o mesmo nome. Em 5 delas a segunda é paginação ou galeria com nome errado (B428). As outras 24:

`/admin/cadastros/produtos/:id`, `/admin/limites-desconto`, `/admin/permissoes`, `/admin/roles`, `/admin/role-permissoes`, `/admin/usuarios/promover`, `/admin/qa/run/:id`, `/admin/seguranca/chaves`, `/admin/seguranca/migracao-papeis`, `/admin/rls-denials`, `/ferramentas/bi/comparar`, `/orcamentos/kanban`, `/orcamentos/novo`, `/orcamentos/:id`, `/orcamentos/:id/editar`, `/orcamentos/:id/visualizar`, `/gestor/aprovacoes`, `/sicoob/pedidos/kanban`, `/sicoob/pedidos/:id`, `/montar-kit`, `/busca-avancada`, `/pedidos/:id`, `/clientes/:id`, `/pedidos/:id/auditoria`.

#### Menu

| Itens ativos | Telas internas |
|---|---|
| 0 | 68 |
| 1 | 50 |
| 2 | 20 |

Com dois ativos: `/admin/usuarios`, `/admin/usuarios/promover`, `/admin/conexoes/status`, `/admin/seguranca/rls`, `/admin/seguranca/chaves`, `/admin/seguranca/migracao-papeis`, `/orcamentos/novo`, `/gestor/centros-custo`, `/gestor/compras`, `/gestor/agregados`, `/gestor/convites`, `/gestor/aprovacoes`, `/gestor/delegacoes`, `/gestor/verbas`, `/gestor/metas`, `/gestor/alertas`, `/gestor/marketing/artes`, `/gestor/marketing/competencias`, `/gestor/orcamentos`, `/sicoob/pedidos/kanban`.

Das 68 sem nenhum, 38 estão no menu dentro de um submenu (E139). `/pedidos` e `/clientes` também ficam sem item ativo; `/pedidos` não está no menu, que aponta para `/sicoob/pedidos`.

#### Estado no endereço

| Teste no navegador | Resultado |
|---|---|
| /orcamentos: buscar, sair, voltar | busca mantida (`?q=exemplo`) |
| /clientes: buscar, sair, voltar | busca perdida |
| /sicoob/pedidos/kanban: buscar, sair, voltar | busca perdida |
| /pa/verba: abrir "Solicitações" e recarregar | volta para "Status da Verba" |
| /admin/verbas: abrir "Por Categoria" e recarregar | volta para "Limites por PA" |
| /meus-kits: abrir "Sugeridos" e recarregar | volta para "Meus Kits" |

Quem já faz certo: QuotesListPage, OrdersPage, sicoob/OrdersPage (menos a página), TrendsPage, SicoobManagementPage, AdminUsuariosPage e AdminCadastrosPage. O hook `useUrlState` existe e hoje só é usado por TrendsPage.

#### Título da aba

16 páginas sem título (B073) e 16 com sufixo próprio (B578). 25 rotas abrem com o genérico "Brindes SICOOB"; 8 delas são links públicos que só definem o título depois que o conteúdo carrega, e com dado falso ele não carregou, então não viraram achado.

#### Movimento e idioma

- CSS: `prefers-reduced-motion` coberto por regra global em index.css, performance-polish.css e App.css.
- Código: 134 arquivos com framer-motion, 0 com MotionConfig, 27 rolagens suaves fixas (B154, B577).
- Idioma da página: `pt-BR`, correto. 14 nomes lidos por leitor de tela ainda em inglês (B436).

#### Janelas feitas à mão

| Janela | Esc fecha | Papel de janela | Foco preso e devolvido | Achado |
|---|---|---|---|---|
| Tour do Montar Kit | não (medido) | não | não (medido: foco no fundo) | B013 |
| Ações rápidas do celular | não (medido) | não | não | B434 |
| Ações rápidas do computador | não | não | não | B434 |
| Busca de ações | sim | não | não | B427 |
| Modo apresentação | sim | não | não | B575 |
| Lista de empresas do mockup | não | não | não se aplica | B576 |

Onde não está escrito "medido", a resposta vem da leitura do código.

<details><summary>Títulos de todas as rotas a 1366 px</summary>

166 rotas: 141 com 1 h1, 22 com nenhum (uma sem título algum) e 3 com 2. Das sem h1, 9 são artefato do dado falso e 13 são reais. 104 telas têm salto de nível; em 88 é h1 seguido direto de h3, quase sempre por causa do CardTitle (B203). 6 telas com h1 mostram outro título antes dele.

A coluna "Sequência" lista os níveis na ordem em que aparecem: `1 3×4` é um h1 seguido de quatro h3.

| Rota | h1 | Sequência | Saltos | Situação |
|---|---|---|---|---|
| /403 | 1 | 1 | — | ok |
| /admin/sicoob/notificacoes | 0 | 2 | — | artefato do ambiente |
| /admin/sicoob | 1 | 1 | — | ok |
| /admin/notificacoes | 1 | 1 3×4 | h1→h3 | ok |
| /admin/usuarios | 1 | 1 5 3×6 | h1→h5 | ok |
| /admin/cadastros/produtos/novo | 1 | 1 5 3×9 | h1→h5 | ok |
| /admin/cadastros | 1 | 1 2 | — | ok |
| /admin/categories | 1 | 1 3×3 | h1→h3 | ok |
| /admin/cadastros/produtos/:id | 0 | 5 3×5 | — | B337 |
| /admin/qualidade-catalogo | 1 | 1 2 3×8 | — | ok |
| /admin/qualidade/suites | 1 | 1 3 | h1→h3 | ok |
| /admin/centrais | 1 | 1 3 | h1→h3 | ok |
| /admin/singulares | 1 | 1 3 | h1→h3 | ok |
| /admin/estrutura-legada | 1 | 1 | — | ok |
| /admin/pas | 1 | 1 3 | h1→h3 | ok |
| /admin/evidencia-aceite | 1 | 1 5×2 3×2 | h1→h5 | ok |
| /admin/cooperativas | 1 | 1 3 | h1→h3 | ok |
| /admin/cms | 1 | 1 3 | h1→h3 | ok |
| /admin/newsletter | 1 | 1 | — | ok |
| /admin/campanhas | 1 | 1 3 | h1→h3 | ok |
| /admin/verbas | 1 | 1 3×4 | h1→h3 | ok |
| /admin/validade-precos | 1 | 1 3 | h1→h3 | ok |
| /admin/limites-desconto | 1 | 1 5 3×2 | h1→h5 | ok |
| /admin/permissoes | 1 | 1 3×9 | h1→h3 | ok |
| /admin/roles | 1 | 1 3 | h1→h3 | ok |
| /admin/role-permissoes | 1 | 1 3×4 | h1→h3 | ok |
| /admin/video-variantes | 1 | 1 3 | h1→h3 | ok |
| /admin/kit-templates | 1 | 1 3×18 | h1→h3 | ok |
| /admin/usuarios/promover | 1 | 1 3×2 | h1→h3 | ok |
| /admin/auditoria | 1 | 1 3×2 | h1→h3 | ok |
| /admin/business | 1 | 1 3×3 | h1→h3 | ok |
| /admin/kit-templates/metricas | 1 | 1 3×3 | h1→h3 | ok |
| /admin/auditoria/evidencias | 1 | 1 3×4 | h1→h3 | ok |
| /admin/qa/run/:id | 1 | 1 3×2 | h1→h3 | ok |
| /admin/auditoria/enterprise | 1 | 1 3×6 4 | h1→h3 | ok |
| /dev/challenge-examples | 1 | 1 5 3×3 | h1→h5 | ok |
| /sicoob/qa/preflight | 1 | 1 3×5 | h1→h3 | ok |
| /admin/telemetria | 0 | 2 | — | artefato do ambiente |
| /admin/performance | 1 | 1 3×9 | h1→h3 | ok |
| /admin/seguranca | 1 | 1 3×5 | h1→h3 | ok |
| /admin/seguranca-acesso | 1 | 1 3×8 | h1→h3 | ok |
| /admin/conexoes | 1 | 1 2 3×3 2 3 2 3×3 5 3 5 | h3→h5 | ok |
| /admin/conexoes/status | 1 | 1 2 3×3 2 3 2 3×3 5 3 5 | h3→h5 | ok |
| /admin/external-db | 1 | 1 3×3 | h1→h3 | ok |
| /external-db-test | 1 | 1 3×3 | h1→h3 | ok |
| /admin/prompts-ia | 1 | 1 3×2 | h1→h3 | ok |
| /admin/workflows | 1 | 1 2 3 | — | ok |
| /admin/rbac-rotas | 1 | 1 3×8 5 3 | h1→h3, h3→h5 | ok |
| /admin/qa/laboratorio | 2 | 1 2 1 2×3 3×2 2×2 3×2 | — | demonstração |
| /admin/qa/preflight | 1 | 1 3×5 | h1→h3 | ok |
| /admin/qa/release-evidences | 1 | 1 3×2 | h1→h3 | ok |
| /admin/seguranca/rls | 1 | 1 3 | h1→h3 | ok |
| /admin/seguranca/chaves | 1 | 1 3 | h1→h3 | ok |
| /admin/seguranca/migracao-papeis | 1 | 1 3×2 | h1→h3 | ok |
| /admin/rate-limit | 1 | 1 3×4 | h1→h3 | ok |
| /admin/login-attempts | 1 | 1 3 | h1→h3 | ok |
| /admin/consumo-ia | 1 | 1 3×7 | h1→h3 | ok |
| /admin/rls-denials | 1 | 1 3×5 | h1→h3 | ok |
| /admin/auditoria-propriedade | 1 | 1 3×7 | h1→h3 | ok |
| /status | 1 | 1 2 3×4 | — | ok |
| /loja | 1 | 1 3×24 | h1→h3 | ok |
| /produtos | 1 | 3 1 3×25 | h1→h3 | título antes do h1 |
| /produto/:id | 1 | 1 4×2 3 4×12 3 2 4×12 3×3 | h1→h4, h2→h4 | ok |
| /novidades | 1 | 1 2 3×34 | — | ok |
| /colecoes/:id | 1 | 1 3 | h1→h3 | ok |
| /filtros | 1 | 3 1 3×25 | h1→h3 | título antes do h1 |
| /colecoes | 0 | 2 3×18 2 3×12 | — | B337 |
| /estoque | 0 | 2 3×2 4 | — | B337 |
| /favoritos | 1 | 1 2×2 3 | — | ok |
| /comparar | 1 | 1 2 | — | ok |
| /reposicao | 0 | 2 3 | — | B337 |
| /mockups/historico | 1 | 1 3 | h1→h3 | ok |
| /meus-kits | 1 | 1 3×13 | h1→h3 | ok |
| /tendencias | 1 | 1 3×9 | h1→h3 | ok |
| /ferramentas/bi | 1 | 1 3 | h1→h3 | ok |
| /inteligencia-comercial | 1 | 1 3×10 | h1→h3 | ok |
| /ferramentas/bi/comparar | 1 | 1 | — | ok |
| /loja-demo | 1 | 1 | — | ok |
| /demonstracao | 1 | 1 | — | ok |
| /login | 1 | 2 1 | — | título antes do h1 |
| /dropbox | 0 | 2 | — | B337 |
| /convite/:token | 1 | 1 | — | ok |
| /sso/callback | 1 | 2 1 | — | título antes do h1 |
| /colecao-publica/:token | 1 | 1 | — | ok |
| /reset-password | 0 | 2 | — | B337 |
| /verificacao/:id | 0 | 3 4 | — | B337 |
| /approve/:token | 0 | 3 | — | B337 |
| /proposta/:token | 0 | 3 | — | B337 |
| /kit/:token | 0 | 2 | — | artefato do ambiente |
| /comparar-publica/:token | 1 | 1 | — | ok |
| /dossie/:token | 1 | 1 | — | ok |
| /public/colecao/:token | 1 | 1 | — | ok |
| /lista-publica/:token | 1 | 1 | — | ok |
| /magic-up-publico/:token | 0 | nenhum | — | artefato do ambiente |
| /public/comparativo/:token | 1 | 1 | — | ok |
| /public/orcamento/:token/aprovacao | 0 | 3 | — | B337 |
| /public/kit/:token | 0 | 2 | — | artefato do ambiente |
| /public/dossie/:token | 1 | 1 | — | ok |
| /public/favoritos/:token | 1 | 1 | — | ok |
| /orcamentos/dashboard | 0 | 2 | — | artefato do ambiente |
| /orcamentos | 1 | 1 | — | ok |
| /orcamentos/lista | 1 | 1 | — | ok |
| /orcamentos/templates | 1 | 1 3×18 | h1→h3 | ok |
| /orcamentos/kanban | 1 | 1 3×13 | h1→h3 | ok |
| /orcamentos/novo | 1 | 1 3×26 | h1→h3 | ok |
| /orcamentos/historico-aprovacoes | 1 | 1 3 | h1→h3 | ok |
| /meus-orcamentos | 2 | 1×2 | — | B233 |
| /orcamentos/:id | 1 | 1 4 3×2 4 3×6 | h1→h4 | ok |
| /orcamentos/:id/editar | 1 | 1 3×7 4 3 | h1→h3 | ok |
| /orcamentos/:id/visualizar | 1 | 1 4 3×2 4 3×6 | h1→h4 | ok |
| /carrinhos | 1 | 1 2 4×4 | h2→h4 | ok |
| /carrinhos/novo | 1 | 1 2 4×4 2 | h2→h4 | ok |
| /gestor/centros-custo | 1 | 1 3 | h1→h3 | ok |
| /carrinhos/:cartId | 1 | 1 2 4×4 | h2→h4 | ok |
| /gestor/campanhas | 0 | 2 | — | artefato do ambiente |
| /pa/verba | 1 | 1 3×4 | h1→h3 | ok |
| /dashboard-pa | 1 | 1 3×7 | h1→h3 | ok |
| /gestor/compras | 1 | 1 3×4 | h1→h3 | ok |
| /gestor | 1 | 1 3×5 | h1→h3 | ok |
| /gestor/agregados | 1 | 1 3×21 | h1→h3 | ok |
| /gestor/convites | 1 | 1 2×2 | — | ok |
| /gestor/aprovacoes | 1 | 1 3×3 | h1→h3 | ok |
| /gestor/delegacoes | 1 | 1 3 | h1→h3 | ok |
| /gestor/verbas | 1 | 1 3 | h1→h3 | ok |
| /gestor/metas | 1 | 1 3×18 | h1→h3 | ok |
| /gestor/alertas | 1 | 1 3 | h1→h3 | ok |
| /gestor/auditoria | 1 | 1 3×2 5 3 5 | h1→h3, h3→h5 | ok |
| /gestor/marketing/artes | 1 | 1 3 | h1→h3 | ok |
| /gestor/marketing/competencias | 1 | 1 3×2 | h1→h3 | ok |
| /vendedor/dashboard | 1 | 1 3×6 | h1→h3 | ok |
| /relatorios/sicoob | 1 | 1 3×4 | h1→h3 | ok |
| /kpis/sicoob | 1 | 1 3×6 | h1→h3 | ok |
| /gestor/orcamentos | 2 | 1×2 | — | B233 |
| /sicoob/pedidos | 1 | 3×5 4×3 1 3×9 | h1→h3 | título antes do h1 |
| /sicoob/pedidos/kanban | 1 | 1 3×13 | h1→h3 | ok |
| /sicoob/logistica | 0 | 2 | — | artefato do ambiente |
| /sicoob/pedidos/:id | 1 | 5 1 5 3×9 | h1→h5 | título antes do h1 |
| /sicoob/vendas | 1 | 1 3×6 | h1→h3 | ok |
| /ajuda | 1 | 1 2 3×11 | — | ok |
| /instalar | 1 | 1 3×3 4×2 | h1→h3 | ok |
| /mockup-generator | 0 | 3 4×10 3 | — | B337 |
| /magic-up | 1 | 1 3×11 | h1→h3 | ok |
| /match | 1 | 1 | — | ok |
| /montar-kit | 0 | 3×2 2 3 | — | B337 |
| /simulador | 1 | 1 4 3 | h1→h4 | ok |
| /simulador-precos | 1 | 1 3×2 | h1→h3 | ok |
| /busca-preco | 1 | 1 3×2 | h1→h3 | ok |
| /simulador-personalizacao | 1 | 1 3×3 | h1→h3 | ok |
| /busca-avancada | 1 | 1 | — | ok |
| /perfil | 1 | 1 3×5 | h1→h3 | ok |
| /dashboard | 1 | 1 3×12 | h1→h3 | ok |
| / | 1 | 1 2×21 3×25 2 3×6 2×2 | — | ok |
| /configuracoes | 1 | 1 3×5 | h1→h3 | ok |
| /seguranca | 0 | 2 3×5 | — | B337 |
| /pedidos | 1 | 1 | — | ok |
| /pedidos/:id | 1 | 1 3×8 | h1→h3 | ok |
| /clientes | 1 | 1 | — | ok |
| /notificacoes | 1 | 1 3×18 2 3×10 | h1→h3 | ok |
| /admin/temas | 1 | 1 2×2 3×10 2 3×9 2 | — | ok |
| /clientes/:id | 0 | 3×2 | — | artefato do ambiente |
| /minhas-skins | 1 | 1 2×2 3×10 2 3×9 2 | — | ok |
| /pedidos/:id/auditoria | 1 | 1 3 | h1→h3 | ok |
| /admin/saude-testes | 1 | 1 3×6 4 | h1→h3 | ok |
| /admin/design-system/colors | 1 | 1 2 3×5 2 3×2 2 3 5×4 3×2 2 3 2 3×5 2 3×2 | h3→h5 | ok |
| /admin/recomendacoes-ramo | 1 | 1 3×18 | h1→h3 | ok |
| /rota-inexistente | 1 | 1 | — | ok |

</details>

## Tema 14 — Textos e formatos

Base: main ca36a58. Medido por análise da árvore do código (AST) nos 2.003 arquivos alcançáveis a partir de src/main.tsx: 20.832 textos visíveis, 13.281 distintos. Fotos: build local, dados fictícios, 1366 px, tema claro. Valores e nomes estranhos nas fotos são do dado de exemplo e não viraram achado.

#### Linha de base

| Medida | No padrão hoje | % |
|---|---|---|
| Títulos (h1–h6, cartão, janela) só com a 1ª maiúscula | 475 de 1.026 | 46% |
| Títulos passados por propriedade | 298 de 540 | 55% |
| Botões só com a 1ª maiúscula | 465 de 685 | 68% |
| Abas | 16 de 60 | 27% |
| Itens de menu suspenso e lista | 112 de 170 | 66% |
| Rótulos de campo | 189 de 385 | 49% |
| Colunas de tabela | 37 de 80 | 46% |
| Botões que começam por verbo | 1.185 de 1.477 | 80% |
| Item do menu com o mesmo nome da página | 26 de 84 | 31% |
| Avisos de erro que dizem o que fazer | 96 de 838 | 11% |
| Avisos de erro sem mensagem técnica crua | 609 de 838 | 73% |
| Chamadas toLocale* com pt-BR explícito | 333 de 384 | 87% |
| Datas em um dos formatos-base (dd/MM/yyyy, com ou sem HH:mm; HH:mm; por extenso) | 69 de 203 | 34% |
| Arquivos com moeda que usam o formatador oficial | 53 de 133 | 40% |
| Reticências no caractere certo | 224 de 674 | 33% |

Capitalização conta só textos de 2 ou mais palavras, tirando nome próprio e sigla. "Arquivos com moeda" = 53 que importam src/lib/format.ts + 80 com formatador próprio.

#### Capitalização

| Grupo | Classificáveis | Inicial Em Cada Palavra | Só a 1ª | Mista ou caixa alta | Quem concentra |
|---|---|---|---|---|---|
| Títulos | 1.026 | 532 (52%) | 475 (46%) | 19 | ColorDocumentationPage 15, QAPage 12, CatalogQualityDashboard 9, QuoteTemplateForm 7, PAWalletPage 7 |
| Título por propriedade | 540 | 230 (43%) | 298 (55%) | 12 | PromptBank 24, CustomizableDashboard 13, onboarding 12, SpotlightItems 10 |
| Botões | 685 | 211 (31%) | 465 (68%) | 9 | ColorDocumentationPage 11, StepComparison 6, AdminCMSPage 5, OrdersPage (Sicoob) 4 |
| Abas | 60 | 43 (72%) | 16 (27%) | 1 | AdminUsuariosPage 7, AdminSegurancaAcessoPage 4 |
| Menu suspenso e lista | 170 | 48 (28%) | 112 (66%) | 10 | NoveltyProductGrid 5, SupplierFormDialog 4 |
| Rótulos | 385 | 179 (46%) | 189 (49%) | 17 | SupplierFormDialog 21, QuoteTemplateForm 7, AdminCMSPage 7, NewSupplierDialog 7 |
| Colunas | 80 | 40 (50%) | 37 (46%) | 3 | VariantStockTable 3, GestorApprovalsPage 3, AdminCentraisPage 3 |

204 textos existem com duas ou mais grafias. Exemplos: "Novo Orçamento" 11 × "Novo orçamento" 2; "Tentar novamente" 79 × "Tentar Novamente" 2; "Sem Estoque" 4 × "Sem estoque" 16; "Ticket Médio" 8 × "Ticket médio" 5; "Salvar Alterações" 4 × "Salvar alterações" 1; "Nome Completo" 5 × "Nome completo" 1.

#### Um conceito, vários nomes

| Conceito | Nomes em uso (textos/arquivos) | Nome que fica |
|---|---|---|
| Unidade local | PA 131/41 · posto 16/10 · ponto de atendimento 5/5 · agência 3/3 | posto de atendimento (PA) |
| Unidade do Sicoob | Singular 112/45 · cooperativa 92/36 | Singular; "cooperativas parceiras" só para a outra entidade |
| Segunda aprovação | Alçada Superior · Diretoria · Board · Workflow Board (6 grafias em 4 arquivos) | Diretoria |
| Dinheiro do PA | verba 148/35 · "Orçamentos" no título de Verbas · "Overbudget" | verba |
| Pedido de preço | orçamento 403/177 · proposta 45/28 · cotação 2/2 | orçamento dentro; proposta no documento do cliente |
| Tela de resumo | painel 38/33 · dashboard 20/10 | painel |
| Dizer não | recusar 19/11 · rejeitar 49/25 · reprovar 15/9 | recusar |
| Texto pronto para reusar | template 152/48 · modelo 35/22 | modelo |
| Nível de acesso | role(s) 30 · papel · perfil de acesso | papel |
| Carrinho | carrinho 63/25 · sacola 0 | carrinho (já consistente) |
| Marca | Sicoob 99 · SICOOB 17/12 | Sicoob |
| Situação do orçamento | 6 dicionários; pending, sent, rejected e converted com 2 nomes cada | QUOTE_STATUS_CONFIG |

Excluir (152) e remover (147) têm sentidos diferentes (apagar × tirar da lista) e não viraram achado.

#### Inglês em tela

| Termo | Textos/arquivos | Destino |
|---|---|---|
| template(s) | 152/48 | modelo |
| score | 34/22 | nota (comparador, Match e análise de cliente) |
| role(s) | 30 | papel |
| preview | 30/23 | prévia / pré-visualizar |
| setup | 24/20 | custo de preparação |
| upload · download | 22/12 · 16/11 | enviar · baixar (em botão) |
| dashboard | 20/10 | painel |
| Close, Toggle Sidebar, More, More pages, Previous/Next slide | 8/5 | componentes base |
| Live BI, BPMN Compliance, Workflow, Overbudget, drop-off, Best-Seller | 9/8 | remover ou traduzir |

Nomes de produto da casa, listados e mantidos: Magic Up (12/9), Kit Maker (5/5), Match (7/4), Business Analytic (3/2), Magic Score, Brand Kit, Flow. "Mockup" (46/28), "markup" (11/10), "ranking" (14/7), "insights" (14/10), "briefing" (9/4) e "kanban" (9/7) são de uso corrente na equipe e não viraram achado.

#### Números, dinheiro e porcentagem

| Medida | Ocorrências | Observação |
|---|---|---|
| toFixed | 328 | 280 chegam a texto (tela, PDF, CSV), 29 só cálculo, 13 em atributo, 1 em log, 5 com troca de ponto por vírgula |
| Casas usadas | 0→52 · 1→154 · 2→108 · 3→11 · 4→3 | — |
| "R$" + toFixed na mesma linha | 28 | 4 na aprovação pública |
| "R$" + toLocaleString na mesma linha | 44 | perde a casa final do centavo |
| toFixed seguido de "%" com casa decimal | 77 | aparece "47.4%" |
| Abreviação "k", peso, volume e medida com ponto | 37 | aparece "1.2k", "3.5kg" |
| toLocale* sem idioma | 51 de 384 | AdminVerbasPage 6, HighLimitTelemetryCard 5, AdminCampanhasPage 3, useQuoteBuilderState 3 |
| Formatadores de moeda próprios | 81 em 80 arquivos | formatCurrency, formatPrice, fmtBRL, fmt, formatBRL, brl, moeda; 21 cortam centavos |
| Intl.NumberFormat | 57 (53 em BRL) | — |

#### Datas

203 chamadas de format com 31 padrões. Os mais usados: dd/MM/yyyy 38 · yyyy-MM-dd 24 (chave técnica) · dd/MM/yyyy HH:mm 22 · dd/MM/yyyy HH:mm:ss 17 · dd/MM HH:mm 15 · dd/MM 14 · dd/MM/yyyy 'às' HH:mm 13 · dd/MM/yy 11. Ano com 2 dígitos: 17. Concentram: SicoobReportsPage 11, SicoobKpiPage 9, OrdersPage (Sicoob) 6, IncidentDetailsDrawer 6. src/lib/date-utils.ts tem as funções prontas e é usado em 2 arquivos. Nenhuma data com nome de mês sai em inglês.

#### Erros e escrita

| Medida | Ocorrências | Quem concentra |
|---|---|---|
| Avisos de erro | 838 | — |
| Começam com "Erro" ou "Falha" | 433, 419 sem próximo passo | usePersonalizationManager 11, useProductVideoGallery 9, useGroupPersonalization 9, useQuotes 8 |
| Mostram error.message | 229 em 134 arquivos | useFavoriteLists 6, useExternalCollections 5, MeuPerfilPage 5 |
| Título só "Erro" | 12 | — |
| "(s)" / "(ns)" | 136 em 78 arquivos | GestorConsolidatedOrdersPage 8, useProductImageGallery 7 |
| Texto sem acento | 82 em 28 arquivos (cerca de 8 falsos) | CampaignsPage 20 |
| Emoji em título | 16 em 12 arquivos | src/components/intelligence |
| Emoji em qualquer texto | 169 em 92 arquivos | promptGeneratorConstants 12, AdminTelemetriaPage 7 |
| "..." × "…" | 450 × 224 | — |

---

# 4. Espaços vazios e quebras

Uma linha por tela. `—` = nada encontrado; medidas em px. "Não capturado" = cenário não fotografado naquela tela. "Dados extremos" = nome de 80 caracteres e valor de 9 dígitos. A coluna Etapas aponta o conserto; "+n no backlog" são ajustes menores listados no fim do plano.

### Orçamentos (11 telas)

| Tela | Título px | 1º dado útil (px do topo, 1366) | Linhas à vista | Quebra 375 | Quebra 1366 | Quebra 1920 | Dados extremos | Tema escuro | Vazio 1366 | Vazio 1920 | Salta primeiro → deveria | Veredito | Etapas |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `/meus-orcamentos` | 30 | 911 | 0 | 2º 'Novo Orçamento' fora da tela; primeira linha em y 1315 | 2º 'Novo Orçamento' cortado pela moldura; mesmas quebras da lista | Nome da empresa cortado, como na lista | Contato de 90 letras cobre data, valor, entrega e número | As mesmas da lista (E065, E009) | 0 px de respiro dentro da moldura e topo repetido (85 px) | Topo repetido (85 px) | Dois títulos de 30 px e dois botões iguais → A lista de orçamentos | reprovada | E009, E010, E011, E012, E013, E014, E065, E097 +3 no backlog |
| `/orcamentos` | 30 | 826 | 0 | Botões do topo vão até x 1044: 'Novo Orçamento' fora da tela; tabela só mostra Status e Empresa | Menu de ações da linha fora da caixa (x 1551); nome da empresa com 0 px; contato sobre a data; selo do pedido em 3 linhas; 'Novo Orçamento' passa da borda (1370) | Nome da empresa com 65 de 127 px; contato encosta na data | Contato de 90 letras cobre data, valor, entrega e número | Cartão 'Aguardando Vc' branco (E009); textos na cor da marca ilegíveis (E065) | Faixa de 65 px só para 'Colunas' e 64 px mortos no fim da tabela | 137 px mortos à direita da tabela | Gráfico do funil (241 px) e quatro indicadores → A lista de orçamentos | reprovada | E009, E010, E011, E012, E013, E014, E065, E097 +2 no backlog |
| `/orcamentos/:id` | 24 | 936 | 0 | Barra de ações 93% coberta pelo menu; nome do produto sobre a personalização; 'Nova Versão' fora da tela (x 429); selo do pedido até x 378 | Selo do pedido em 3 linhas e título em 2; versões cortadas em 280 px sem rolagem | — | E-mail longo cruza o WhatsApp e sai do cartão; nome do produto invade a coluna ao lado | Etapa atual, validade e cabeçalho da tabela ilegíveis (E065) | Cerca de 390 px de faixas empilhadas antes do cliente | Faixas empilhadas antes do cliente, como a 1366 | 'Itens do Orçamento' com 30 px e três botões cheios → Número do orçamento, total e itens | reprovada | E016, E018, E065, E099 +5 no backlog |
| `/orcamentos/:id/editar` | 24 | 451 | — | Três colunas até x 421: total e botões de salvar cortados; aviso de salvamento sobre o caminho | Nome do produto com 70 de 178 px; subtotal sai da caixa; condições cortadas (656 de 1.538 px) | '+' cobre a beirada de 'Salvar Alterações' | Colunas até x 890 a 375; subtotais saem da caixa a 1366 | Total em R$ ilegível (E065) | Cerca de 860 px vazios sob a coluna do meio | 345 px à direita das etapas | O aviso de escolher item, vazio, no meio → Total, itens e o botão Salvar | reprovada | E015, E017, E065 +6 no backlog |
| `/orcamentos/:id/visualizar` | 24 | 936 | 0 | Barra de ações 93% coberta pelo menu; nome do produto sobre a personalização; 'Nova Versão' fora da tela (x 429); selo do pedido até x 378 | Selo do pedido em 3 linhas e título em 2; versões cortadas em 280 px sem rolagem | — | E-mail longo cruza o WhatsApp e sai do cartão; nome do produto invade a coluna ao lado | Etapa atual, validade e cabeçalho da tabela ilegíveis (E065) | Cerca de 390 px de faixas empilhadas antes do cliente | Faixas empilhadas antes do cliente, como a 1366 | 'Itens do Orçamento' com 30 px e três botões cheios → Número do orçamento, total e itens | reprovada | E016, E018, E065, E099 +5 no backlog |
| `/orcamentos/kanban` | 24 | 351 | — | Filtros mostram 'Todos os…'; quadro só começa em y 393 | Filtros mostram 'Todos os…'; título em 2 linhas | Filtros mostram 'Todos os…' | — (nome em reticências, valor cabe) | Valor do cartão ilegível (E065) | Colunas vazias com 'Arraste aqui' onde não se pode soltar; rodapé de 44 px no cartão | Colunas de 320 px, cerca de 4,6 de 14 à vista | Botão 'Novo' e o topo em duas linhas → Os cartões e o valor de cada coluna | reprovada | E065 +3 no backlog |
| `/orcamentos/lista` | 30 | 826 | 0 | Botões do topo vão até x 1044: 'Novo Orçamento' fora da tela; tabela só mostra Status e Empresa | Menu de ações da linha fora da caixa (x 1551); nome da empresa com 0 px; contato sobre a data; selo do pedido em 3 linhas; 'Novo Orçamento' passa da borda (1370) | Nome da empresa com 65 de 127 px; contato encosta na data | Contato de 90 letras cobre data, valor, entrega e número | Cartão 'Aguardando Vc' branco (E009); textos na cor da marca ilegíveis (E065) | Faixa de 65 px só para 'Colunas' e 64 px mortos no fim da tabela | 137 px mortos à direita da tabela | Gráfico do funil (241 px) e quatro indicadores → A lista de orçamentos | reprovada | E009, E010, E011, E012, E013, E014, E065, E097 +2 no backlog |
| `/orcamentos/novo` | 24 | 1361 | — | Formulário só em y 3367; ícone do modelo com 5,8 px; aviso de salvamento sobre o caminho | Coluna de condições cortada (656 de 1.450 px); ícone sobre o texto da busca | Formulário só em y 1361 | — (nomes em reticências) | Total em R$ ilegível (E065) | 207 px à direita das etapas; 1.122 px de modelos antes do formulário | 345 px à direita das etapas | A vitrine de 18 modelos → Empresa, itens e o total | reprovada | E017, E065, E098 +4 no backlog |
| `/orcamentos/dashboard` | 24 | 277 | — | — (visto sem dados) | 'PDF' cai sozinho na 2ª linha do topo; 5º cartão sozinho | 5º cartão sozinho na 2ª linha | não capturado (a tela dá erro com dados no servidor de teste) | não capturado (idem) | 76% da linha de 'Rentabilidade Total' (808 px) | 76% da mesma linha | Botão de período preenchido em cor cheia → Os indicadores, na mesma grade | reprovada · **NÃO VERIFICADO VISUALMENTE** | — +1 no backlog |
| `/orcamentos/historico-aprovacoes` | 30 | 395 | 6 | Tabela com 235 de 375 px: 2 de 6 colunas à vista | Motivo cortado sem dica | — | — a 375 e 1366; não capturado a 1920 | Cabeçalho da tabela e ícone ilegíveis (E065) | 32 px a mais de cada lado | Largura limitada: conteúdo de 320 a 1856 | Ícone de 56 px e título de 30 px → As solicitações e o valor | reprovada | E065 +2 no backlog |
| `/orcamentos/templates` | 24 | 295 | — | — | '+' cobre a beirada da lixeira do 6º cartão | — | Nome de 90 letras toma 5 linhas e estica o cartão | Selo de desconto com fundo claro destoa | Rodapé 'Ações' de 70 px (31% do cartão) | Cartões de 506 px quase vazios em 3 colunas | Selo 'Público' e a faixa 'Ações' → Nome do modelo e quantidade de itens | reprovada | — +2 no backlog |

### Pedidos Sicoob, verba e gestor (25 telas)

| Tela | Título px | 1º dado útil (px do topo, 1366) | Linhas à vista | Quebra 375 | Quebra 1366 | Quebra 1920 | Dados extremos | Tema escuro | Vazio 1366 | Vazio 1920 | Salta primeiro → deveria | Veredito | Etapas |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `/dashboard-pa` | 30 | — | — | topo de Últimas Movimentações espremido; círculo do pedido vira oval | topo da página rola para o lado e corta o usuário; título do painel de verba em 3 linhas | — | saldo de 9 dígitos sai do cartão | título e saldo somem (E065) | 442 px em branco no fim da página | 392 px em branco no fim da página | indicadores coloridos → Saldo disponível | reprovada | E002, E065 +5 no backlog |
| `/gestor` | 30 | — | — | botões do topo até x=456 (limite 363) | topo da página rola para o lado e corta o usuário | — | — | título, consumo e Ações Rápidas somem (E065) | Ações Rápidas com metade vazia | Ações Rápidas com ~320 px vazios | cartão verde de Ações Rápidas → aprovações pendentes | reprovada | E002, E046, E065 +1 no backlog |
| `/gestor/agregados` | 30 | — | — | — | topo da página rola para o lado e corta o usuário | — | destino sai do cartão do lote a 375 px (x=353 de 339) | título some (E065) | metade da 2ª linha de destinos vazia em cada lote | metade da 2ª linha de destinos vazia em cada lote | parede de cartões iguais → situação de cada lote | reprovada | E002, E065, E110 +1 no backlog |
| `/gestor/aprovacoes` | 30 | 395 | 4 | botões de decidir fora da vista (tabela até x=989) | data e nome em 2 linhas; topo da página rola para o lado e corta o usuário | — | linha de 285 px: 1 pedido por tela | título, valores e cabeçalho da tabela somem (E065) | — | — | botões verdes de aprovar repetidos → pedido mais antigo e seu valor | reprovada | E002, E047, E065, E111 +1 no backlog |
| `/gestor/compras` | 30 | — | — | — | valor de Pedidos do mês sai do quadro; topo da página rola para o lado e corta o usuário | — | valor sai do painel e da tela | cartões sem contorno; texto azul-escuro some (E065) | coluna principal vazia abaixo dos alertas (~530 px) | coluna principal vazia abaixo dos alertas | Fila de aprovações, com título do tamanho do da página → pedidos aguardando decisão | reprovada | E002, E049, E065 +2 no backlog |
| `/gestor/orcamentos` | 30 | 974 | 0 | botões do topo cortados | nome da empresa oculto; textos sobrepostos; menu da linha fora do quadro; Novo Orçamento até x=1370 | textos sobrepostos com nomes longos | textos sobrepostos em todas as linhas | cartão Aguardando fica claro com texto ilegível (E009) | — | — | dois títulos de 30 px e o funil → solicitações aguardando decisão | reprovada | E002, E009, E010, E046, E097 |
| `/gestor/verbas` | 30 | 608 | 1 | tabela rola por dentro até x=804 | cadeado passa da moldura (x=1327 de 1310); nome em até 5 linhas; topo da página rola para o lado e corta o usuário | — | linha de 424 px; última coluna até x=1464 | cabeçalho da tabela some (E065) | cartão do teto ocupa mais de 200 px antes da tabela | — | cartão Teto da cooperativa → saldo de cada PA | reprovada | E002, E048, E065, E112 +1 no backlog |
| `/pa/verba` | 30 | — | — | topo do cartão espremido; botão Aumento de Limite cortado | topo da página rola para o lado e corta o usuário | — | valores altos cabem | título e saldo somem (E065) | — | ~40% da tela em branco abaixo do conteúdo | Consumido em vermelho → Saldo disponível | reprovada | E002, E065 +2 no backlog |
| `/sicoob/pedidos` | 24 | 843 | 0 | Kanban cortado e Novo Pedido fora da tela (x=562) | topo da página rola para o lado e corta o usuário | — | — | cartões de recompra ficam brancos (E009); título e números somem (E065) | recuo sem motivo no número do pedido | recuo sem motivo no número do pedido | cartão vermelho Alertas de SLA → lista de pedidos | reprovada | E002, E009, E046, E065, E109 |
| `/sicoob/pedidos/:id` | 24 | — | — | título em 4 linhas; botões de decidir fora da tela | título em 4 linhas; Aprovar e Salvar rateio passam da borda; campo de valor cortado | valor do rateio cortado com 9 dígitos | preço até x=413 e lixeira some a 375 px; conteúdo até x=1432 a 1366 | número do pedido e Exportar somem (E065) | 2/3 da largura vazios ao lado da análise de verba | 2/3 da largura vazios ao lado da análise de verba | avisos amarelos → situação do pedido e a decisão a tomar | reprovada | E002, E044, E045, E065, E108 +2 no backlog |
| `/sicoob/pedidos/kanban` | 20 | — | — | — | 4ª coluna cortada; topo da página rola para o lado e corta o usuário | — | — | título e nomes dos PAs somem (E065) | 40% da altura vazia com 1 ou 2 pedidos por coluna | mais da metade da altura vazia | botão verde Novo Pedido → pedidos atrasados | reprovada | E002, E065 +1 no backlog |
| `/sicoob/vendas` | 30 | — | — | — | topo da página rola para o lado e corta o usuário | — | — | — | Volume observado com metade vazia | Volume observado com ~350 px vazios | os 4 indicadores → os 4 indicadores | reprovada | E002 +1 no backlog |
| `/vendedor/dashboard` | 30 | — | — | título e botões até x=469 (limite 363) | topo da página rola para o lado e corta o usuário | — | meta até x=376 a 375 px | título, vendas do mês e realizado somem (E065) | Top Clientes com ~40% vazio | Top Clientes com mais de 40% vazio | cartão de vendas concluídas → meta do mês e quanto falta | reprovada | E002, E046, E065 +2 no backlog |
| `/gestor/alertas` | 30 | — | — | — | topo da página rola para o lado e corta o usuário | — | — | seletor branco com texto ilegível (B193) | metade da tela em branco (conteúdo até y=380) | 65% da tela em branco (conteúdo até y=380) | título repetido no cartão → escolha do PA | reprovada | E002 +1 no backlog |
| `/gestor/auditoria` | 30 | 391 | 6 | busca com ~97 px; campos de mês até x=387 | topo da página rola para o lado e corta o usuário | — | — | título e cabeçalho da tabela somem (E065) | — | — | tabela de ações → tabela de ações | reprovada | E002, E065 +1 no backlog |
| `/gestor/campanhas` | 24 | — | — | título espremido e botão até x=371 (limite 363) | só vista vazia: sem quebra | não capturado com dados | não capturado | não capturado | só vista vazia | não capturado | botão de nova campanha → a lista de campanhas | reprovada · **NÃO VERIFICADO VISUALMENTE** | E002, E046, E047 +1 no backlog |
| `/gestor/centros-custo` | 24 | 360 | 5 | texto em coluna de ~120 px ao lado do botão; ações da tabela fora da vista | topo da página rola para o lado e corta o usuário | — | linha alta: 3 por tela | cabeçalho da tabela some (E065) | — | — | botão Novo centro de custo → a lista de centros | reprovada | E002, E046, E047, E065 +1 no backlog |
| `/gestor/convites` | 30 | — | — | — | topo da página rola para o lado e corta o usuário | conteúdo 320 px mais estreito que nas telas vizinhas | e-mail longo leva o cartão até x=805 a 375 px e espreme o formulário a 1366 | — | formulário com fundo vazio ao lado do histórico | formulário com fundo vazio; margens laterais largas | formulário Novo convite → formulário Novo convite | reprovada | E002 +3 no backlog |
| `/gestor/delegacoes` | 30 | 465 | 3 | botão Revogar fora da vista (tabela até x=696) | nomes em 2 linhas; topo da página rola para o lado e corta o usuário | — | só 1 linha gerada; nomes longos não avaliados | cabeçalho da tabela some (E065) | cartão só para título e botão | cartão só para título e botão | título repetido → substituições ativas | reprovada | E002, E047, E065 +1 no backlog |
| `/gestor/marketing/artes` | 24 | — | — | só vista vazia: sem quebra | só vista vazia: topo da página rola para o lado e corta o usuário | sem quebra (vazia) | não capturado com dados | sem quebra (vazia) | fila vazia só com uma frase (B413) | fila vazia só com uma frase (B413) | título da página → artes aguardando decisão | reprovada | E002, E047 |
| `/gestor/marketing/competencias` | 24 | 556 | 2 | — | topo da página rola para o lado e corta o usuário | — | ação da linha fora da vista a 375 px (x=470) | cabeçalho da tabela some (E065) | — | — | pilha de selos de escopo → nome do responsável | reprovada | E002, E047, E065 +1 no backlog |
| `/gestor/metas` | 30 | — | — | — | topo da página rola para o lado e corta o usuário | — | cartão até x=401 a 375 px; meta sai do cartão a 1366 | título e realizado somem (E065) | cartões sem meta com ~150 px vazios | cartões sem meta com ~150 px vazios | 18 botões Salvar → vendedor sem meta ou abaixo dela | reprovada | E002, E065 +2 no backlog |
| `/kpis/sicoob` | 30 | — | — | Exportar passa 13 px da margem; bolinhas da legenda amassadas | rótulo do eixo cortado; topo da página rola para o lado e corta o usuário | rótulo do eixo cortado com valores altos | valor sai do cartão; todos os rótulos do eixo cortados | título e fatias escuras do gráfico somem (E065) | — | — | barra verde gigante → volume total do período | reprovada | E002, E065 +5 no backlog |
| `/relatorios/sicoob` | 30 | 658 | 1 | Exportar passa 11 px da margem | topo da página rola para o lado e corta o usuário | — | tabela rola por dentro a 375 px (x=524) | título, gasto e cabeçalho da tabela somem (E065) | abas de ~500 px cada | abas ainda mais largas que a 1366 | cartão Gasto no Período → Gasto no Período | reprovada | E002, E065 +2 no backlog |
| `/sicoob/logistica` | 30 | — | — | só vista vazia: dica da busca cortada | só vista vazia: dica da busca cortada; topo da página rola para o lado e corta o usuário | só vista vazia: dica da busca cortada | sem linhas de dados | não capturado | só vista vazia | só vista vazia | indicadores → pedidos atrasados | reprovada · **NÃO VERIFICADO VISUALMENTE** | E002 +1 no backlog |

### Home, painel, pedidos, clientes e conta (17 telas)

| Tela | Título px | 1º dado útil (px do topo, 1366) | Linhas à vista | Quebra 375 | Quebra 1366 | Quebra 1920 | Dados extremos | Tema escuro | Vazio 1366 | Vazio 1920 | Salta primeiro → deveria | Veredito | Etapas |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `/` | 60 | 1748 | 0 | botão do produto cortado; texto sobre a foto | 5 colunas de 132px, botão e estoque cortados | etiqueta de estoque em 2 linhas desalinha botões | preço alto encosta no estoque | títulos quase invisíveis e cartões brancos (E009, B253) | coluna de categorias acaba e fica vazia abaixo | idem; botões da fileira 17px desalinhados | título de 60px e foto → os produtos e a busca | reprovada | E002, E003, E004, E005, E006, E007, E009, E030, E031, E104 +5 no backlog |
| `/clientes` | 30 | 356 | — | 2 de 5 indicadores cortados | — | — | indicadores cortados em 375 | — | — | miolo dos indicadores vazio | cinco ícones coloridos → a busca e a lista de clientes | reprovada | E002, E003, E004, E005, E006, E007, E042 +3 no backlog |
| `/clientes/:id` | — | 370 | — | botão do Flow com 22px; número cortado | número e produto cortados; botão do Flow sobre valores | — | nomes cortados | — | 514px no fim dos produtos | 426px no fim dos produtos | botão do Flow sozinho na linha → nome do cliente e seus números | reprovada | E002, E003, E004, E005, E006, E007 +5 no backlog |
| `/dashboard` | 24 | 379 | — | cartão 256px fora da tela | "Relatórios Agendados" 69px fora do cartão | mesmo corredor estreito | valores saem dos quadrinhos em 375 | — | 2 cartões de 3023px para um número | idem | a caixa de ações rápidas → os números do mês e as pendências | reprovada | E002, E003, E004, E005, E006, E007, E040, E041, E105 +4 no backlog |
| `/pedidos` | 24 | 597 | 1 | "Exportação em Lote" fora; situação em 3 linhas | cabeçalho 58px além; botão flutuante sobre valor | — | valor cortado em 375 | — | ≈50px à direita de cada cartão | miolo do cartão vazio entre nome e valor | quatro cartões de número → a lista de pedidos | reprovada | E002, E003, E004, E005, E006, E007, E037, E038, E106 +3 no backlog |
| `/pedidos/:id` | 24 | 262 | — | nome dos itens some | cabeçalho 58px além da tela | foto do piloto de 991×556 | e-mail sai do cartão; nome some em 375 | — | coluna direita 77% vazia | coluna direita vazia de 1398 a 4790 | linha de etapas → situação, total e próxima ação | reprovada | E002, E003, E004, E005, E006, E007, E039, E107 +3 no backlog |
| `/403` | 36 | — | — | — | — | — | não capturado | — | — | — | título centralizado → a explicação e o botão de voltar | aprovada | — |
| `/ajuda` | 30 | 482 | — | perguntas longas centralizadas | cabeçalho 42px além da tela | — | não capturado | — | ≈130px no cartão de suporte | 32% de largura sem uso | bloco de abertura → as perguntas frequentes | reprovada | E002, E003, E004, E005, E006, E007 +4 no backlog |
| `/configuracoes` | 24 | 598 | — | "Não editável" em 2 linhas | "Não editável" em 2 linhas; cabeçalho 55px além | "Não editável" em 2 linhas | não capturado | — | 32% de largura sem uso | 55% de largura sem uso | cartão da foto → dados do usuário | reprovada | E002, E003, E004, E005, E006, E007 +3 no backlog |
| `/instalar` | 24 | 414 | — | frases partidas em 3 colunas | cabeçalho 42px além da tela | — | não capturado | — | 62% de largura sem uso | 75% de largura sem uso | ícone e título no centro → o botão ou o passo de instalar | reprovada | E002, E003, E004, E005, E006, E007 +4 no backlog |
| `/minhas-skins` | 20 | 467 | — | botão "Sistema" sai do cartão | — | — | não capturado | — | — | — | amostras de cor → o tema em uso | reprovada | E002, E003, E004, E005, E006, E007 +3 no backlog |
| `/notificacoes` | 24 | 197 | 4 | "Marcar todas como lidas" 144px fora | — | — | — | — | 16% de largura sem uso | 45% de largura sem uso | ícones coloridos → os avisos não lidos | reprovada | E002, E003, E004, E005, E006, E007, E043 +3 no backlog |
| `/pedidos/:id/auditoria` | 24 | 423 | — | autor e data espremidos | cabeçalho 14px além da tela | — | não capturado | — | — | miolo do cartão vazio | faixa colorida lateral → o que mudou e quem mudou | reprovada | E002, E003, E004, E005, E006, E007 +3 no backlog |
| `/perfil` | 24 | 598 | — | "Não editável" em 2 linhas | "Não editável" em 2 linhas; cabeçalho 42px além | "Não editável" em 2 linhas | — | — | 32% de largura sem uso | 55% de largura sem uso | cartão da foto → dados do usuário | reprovada | E002, E003, E004, E005, E006, E007 +3 no backlog |
| `/rota-inexistente` | 72 | — | — | — | — | — | não capturado | — | — | — | número 404 → a explicação e o botão de voltar | aprovada | — |
| `/seguranca` | — | 480 | — | seletor 193px fora; contadores sobrepostos | cabeçalho 75px além da tela | — | não capturado | — | cartões de proteção ≈50% vazios | idem; 39% de largura sem uso | seletor de usuário → o nível de proteção da conta | reprovada | E002, E003, E004, E005, E006, E007 +5 no backlog |
| `/status` | 30 | 273 | — | "Re-verificar" sai do cartão (368 de 351) | cabeçalho 42px além da tela | — | não capturado | — | 28% de largura sem uso; 2302px de altura | 53% de largura sem uso | título de 30px → a situação geral dos serviços | reprovada | E002, E003, E004, E005, E006, E007 +4 no backlog |

### Loja, catálogo e produto (18 telas)

| Tela | Título px | 1º dado útil (px do topo, 1366) | Linhas à vista | Quebra 375 | Quebra 1366 | Quebra 1920 | Dados extremos | Tema escuro | Vazio 1366 | Vazio 1920 | Salta primeiro → deveria | Veredito | Etapas |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `/filtros` | 30 | 445 | — | 3 colunas de 82 px; Filtros e Ordenar fora da tela | mesma tela de Produtos: cartões de 108 px e barra cortada | selo de estoque em 2 linhas | preço e nome cortados no cartão | mesmos cortes do tema claro; ícones em destaque quase invisíveis (E065) | cartões espremidos ao lado do painel de 320 px | — | título de 30 px e botões cortados → foto, nome e preço do produto | reprovada | E022, E024, E025, E065, E101 |
| `/loja` | 30 | 724 | — | 1 produto por vez (cerca de 607 px cada) | o topo da Loja some ao rolar | — | nome longo deixa cartões com altura desigual | busca e "Ver carrinho" ilegíveis; página fica clara | primeiro preço só em y=835 | 4 colunas em 1500 px; laterais livres | título de 30 px e fotos → produto com preço | reprovada | E026, E029, E100 |
| `/produto/:id` | 30 | 553 | — | WhatsApp fora da tela; Comparar e barra fixa cortados; título de técnicas em 3 linhas | abas sobre as etiquetas; Orçamento, Comparar e WhatsApp cortados; medidas vazando; cabeçalho geral corta o nome (núcleo) | foto 80 px abaixo da coluna ao lado | nome longo empurra o preço para baixo | mesmos cortes do tema claro; ícones em destaque quase invisíveis (E065) | metade do cartão de descrição e área sob as variações | cartão de descrição | preço de 36 px e 7 botões cheios → nome, preço e Carrinho/Orçamento | reprovada | E026, E027, E028, E065, E102 +3 no backlog |
| `/produtos` | 30 | 445 | — | 3 colunas de 82 px; Filtros e Ordenar fora da tela | 5 colunas de 108 px; botão e preço cortados; Selecionar e layout fora da tela; cabeçalho geral corta o nome (núcleo) | selo de estoque em 2 linhas | preço e nome cortados no cartão | mesmos cortes do tema claro; ícones em destaque quase invisíveis (E065) | cartões espremidos ao lado do painel de 320 px | — | título de 30 px e botões cortados → foto, nome e preço do produto | reprovada | E022, E024, E025, E065, E101 |
| `/busca-avancada` | 24 | — | — | — | botão da câmera 4 px mais alto que o campo | — | não capturado | textos de apoio apagados (E008) | — | 47% da largura sem uso | título e campo de busca → campo de busca | reprovada | E008 +1 no backlog |
| `/busca-preco` | 24 | — | — | 96 px vazios dentro do formulário, duas vezes | campos recuados; Buscar em y=1.188, fora da tela | — | não capturado | rótulos dos campos apagados (E008) | área de resultados antes da busca | área de resultados antes da busca | cartão de filtros alto → filtros e o botão Buscar | reprovada | E008 +2 no backlog |
| `/colecoes` | 18 | 480 | — | página de 17.808 px, 1 coleção por tela | data e "1 item" quebrados em pé no rodapé | — | nome longo ocupa 2 linhas, sem corte | textos do rodapé apagados (E008) | — | — | capas em pé enormes → nome da coleção e quantidade | reprovada | E008 +2 no backlog |
| `/colecoes/:id` | 30 | 750 | — | título em coluna de 92 px; botões fora da tela | botão do cartão cortado; preço encosta no estoque | — | nome longo em várias linhas ao lado dos botões | textos de apoio apagados (E008) | grade com poucos itens | grade com poucos itens | título de 30 px e quadro do ícone → nome da coleção e Criar Orçamento | reprovada | E008, E023, E025 +1 no backlog |
| `/comparar` | 24 | 449 | — | — | botões das sugestões em degraus | — | nomes longos aumentam o desnível dos botões | textos de apoio apagados (E008) | — | bloco usa 1.024 de 1.616 px | ícone e título centralizados → as sugestões para comparar | reprovada | E008 +1 no backlog |
| `/dropbox` | 20 | — | — | — | — | — | não capturado | textos de apoio apagados (E008) | só o aviso de não conectado | só o aviso de não conectado | ícone de 64 px → título e o que fazer para conectar | reprovada | E008 +1 no backlog |
| `/estoque` | 18 | 638 | 1 | Atualizar cortado; apoio dos indicadores com reticências; 5º indicador sozinho | — | — | valores grandes cabem | cabeçalho da tabela e ícones quase invisíveis (E065) | cerca de 220 px sob a tabela com 1 linha | tabela de altura fixa vazia | indicadores de 24 px → a tabela de estoque | reprovada | E065 +3 no backlog |
| `/favoritos` | 30 | 289 | — | — | nome da lista cortado e "1 item" em 2 linhas | — | nomes de lista cortados | textos de apoio apagados (E008) | abaixo dos produtos, ao lado da lista de 1.524 px | abaixo dos produtos | título de 30 px e coração → os produtos favoritos | reprovada | E008, E023 +1 no backlog |
| `/ferramentas/bi` | 20 | — | — | ícone do título achatado | — | — | não capturado | textos de apoio apagados (E008) | cartão "Selecione um cliente" com cerca de 390 px | cartão de aviso largo | cartão tracejado de aviso → campo de busca do cliente | reprovada | E008 +2 no backlog |
| `/ferramentas/bi/comparar` | 18 | — | — | ícone do título achatado | — | — | não capturado | textos de apoio apagados (E008) | — | — | botão Voltar e título com o mesmo peso → título e escolha dos clientes | reprovada | E008 +2 no backlog |
| `/inteligencia-comercial` | 20 | 378 | — | título em 2 linhas e apoio em 5; receita do ranking cortada | — | — | não capturado | período ativo, faturamento e conversão ilegíveis (1,2 a 1,4:1; E065) | — | 45% vazio entre o nome e a quantidade no ranking | botões de período cheios → indicadores e ranking de produtos | reprovada | E065 +4 no backlog |
| `/novidades` | 24 | 562 | — | 5º indicador sozinho; ícone achatado | preço e estoque cortados nos cartões de 115 px; painel sob o cabeçalho ao rolar | — | preço de 8 dígitos cortado | textos de apoio apagados (E008) | — | — | o título repetido e os indicadores → os produtos novos | reprovada | E008, E023, E025 +4 no backlog |
| `/reposicao` | 18 | — | — | 5º indicador sozinho | painel sob o cabeçalho ao rolar | — | sem produtos na amostra; mesma grade de Novidades | textos de apoio apagados (E008) | área da lista vazia (sem dados) | área da lista vazia (sem dados) | indicadores e painel "+ Recentes" → os produtos repostos | reprovada | E008, E023 +2 no backlog |
| `/tendencias` | 30 | 392 | — | "Top 10 Produtos" e "Detalhamento" cortados em 176 px; aba cortada | guia fixo cobre os botões "Verificar" | — | não capturado | ícones e números em destaque quase invisíveis (E065); guia cobre os botões | 263 px sob o funil e 189 px sob o mapa de calor | vazio sob o funil | títulos de 30 e 24 px → os indicadores do período | reprovada | E065 +3 no backlog |

### Carrinhos, kits, simulador e mockup (12 telas)

| Tela | Título px | 1º dado útil (px do topo, 1366) | Linhas à vista | Quebra 375 | Quebra 1366 | Quebra 1920 | Dados extremos | Tema escuro | Vazio 1366 | Vazio 1920 | Salta primeiro → deveria | Veredito | Etapas |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `/carrinhos` | 24 | 489 | 1 | Gerar Orçamento atrás do menu inferior; cidade cortada | quantidade encosta no total; selo da aba cortado; bolinha dupla | bolinha dupla; selo da aba cortado | nome longo joga total e botão para fora da tela a 1366 | preço e subtotal quase ilegíveis (E065) | 68% da linha do item vazia com 1 item | item com 383 px e foto do mesmo tamanho; resto da linha vazio | foto do produto → subtotal e Gerar Orçamento | reprovada | E032, E033, E065, E103 +5 no backlog |
| `/carrinhos/:cartId` | 24 | 489 | 1 | Gerar Orçamento atrás do menu inferior; cidade cortada | quantidade encosta no total; selo da aba cortado; bolinha dupla | bolinha dupla; selo da aba cortado | nome longo joga total e botão para fora da tela a 1366 | preço e subtotal quase ilegíveis (E065) | 68% da linha do item vazia com 1 item | item com 383 px e foto do mesmo tamanho; resto da linha vazio | foto do produto → subtotal e Gerar Orçamento | reprovada | E032, E033, E065, E103 +5 no backlog |
| `/carrinhos/novo` | 24 | 489 | 1 | Gerar Orçamento atrás do menu inferior; cidade cortada | quantidade encosta no total; selo da aba cortado; bolinha dupla | bolinha dupla; selo da aba cortado | nome longo joga total e botão para fora da tela a 1366 | preço e subtotal quase ilegíveis (E065) | 68% da linha do item vazia com 1 item | item com 383 px e foto do mesmo tamanho; resto da linha vazio | foto do produto → subtotal e Gerar Orçamento | reprovada | E032, E033, E065, E103 +5 no backlog |
| `/magic-up` | 30 | 397 | — | ícone oval 28x56; etapas sem nome; selo em 2 linhas | página 25 px mais larga que a janela; última etapa maior | última etapa maior | não capturado | etapa ativa apagada (E065); formulário não carregou na foto escura: NÃO VERIFICADO VISUALMENTE | coluna direita vazia depois de y≈890 | coluna direita vazia depois de y≈900 | faixa colorida do topo → produto, logo e Gerar Imagem | reprovada | E002, E065 +3 no backlog |
| `/match` | 20 | 281 | 6 | Produto selecionado e Matches uma tela abaixo | texto do campo cortado em "códi" | texto do campo cortado | — | ícones e textos primários apagados (E065) | duas caixas vazias (165 e 235 px) e o resto em branco | coluna de ~975 px vazia | ícone do raio e caixas vazias → campo de busca | reprovada | E065 +2 no backlog |
| `/meus-kits` | 30 | 506 | 0 | 3 linhas de etiquetas antes do 1º kit | nome vira "K…"; Excluir cortado | nome com 180 px, cortado | valor de 9 dígitos corta Duplicar e Excluir | valores apagados (E065) | destaque deixa 75% da linha vazia | destaque deixa 75% da linha vazia | título de 30 px e Montar novo kit → nome dos kits | reprovada | E034, E065 +1 no backlog |
| `/mockup-generator` | — | 705 | — | Templates, Desfazer e Refazer fora da tela; área "F" | página 22 px mais larga que a janela; passos desiguais | passos desiguais | não capturado | nomes das etapas e preços apagados (E065) | coluna da prévia vazia ao rolar (painel é fixo no uso) | prévia vazia em metade da largura | Configuração (24 px); falta título da tela → escolha de empresa e produto | reprovada | E002, E065 +5 no backlog |
| `/mockups/historico` | 24 | 580 | 1 | data e ações só arrastando a tabela de lado | etiqueta da técnica em 2 linhas | — | não capturado | total quase ilegível (E065) | 66% da faixa do total vazia | 66% da faixa do total vazia; 6 linhas visíveis | número 18 com 30 px → lista de mockups | reprovada | E065 +1 no backlog |
| `/montar-kit` | — | 1126 | 0 | Salvar fora da tela; etapas "C. I. P. R."; "Simples" cortado | campo do nome do kit com 0 px; cabeçalho sob o do portal ao rolar | — | igual ao cheio (tela não usa os dados extremos) | rótulos de rádio e etapas apagados (E065) | ~290 px brancos na lista; lateral vazia | lateral e metade de baixo vazias | Selecione a Embalagem (30 px) → lista de embalagens | reprovada | E033, E035, E065 +4 no backlog |
| `/simulador` | 18 | 470 | — | campo de quantidade fora da tela; grade de 3 colunas; "Produ/Espec/Compa" | passos encostam na quantidade (0 px); atalhos sem efeito; página 31 px mais larga | passos com 1552 px sobre conteúdo de 1152 | quantidade cortada igual ao cheio | Passo 1 e ícones apagados (E065) | caixa fixa de 520 px quase vazia | 30% da largura vazia dos lados; caixa de 520 px | botão 100 verde da quantidade → busca de produto | reprovada | E002, E033, E036, E065 +6 no backlog |
| `/simulador-personalizacao` | 24 | 266 | — | Custo unitário em 2 linhas desalinha o campo vizinho | — | — | não capturado | total quase ilegível (E065) | 32% da largura vazia; resultado em y=904 | 55% da largura vazia | Parâmetros (24 px, igual ao título) → total estimado | reprovada | E002, E065 +1 no backlog |
| `/simulador-precos` | 30 | 585 | — | — | página 88 px mais larga; ícone da aba com 8 px | ícone da aba com 8 px | não capturado | ícones primários apagados (E065) | metade de baixo vazia até escolher produto | 60% da altura vazia até escolher produto | Simulador de Preços e 1. Selecione o Produto, ambos com 30 px → campo de produto | reprovada | E002, E065 +2 no backlog |

### Login e páginas públicas (21 telas)

| Tela | Título px | 1º dado útil (px do topo, 1366) | Linhas à vista | Quebra 375 | Quebra 1366 | Quebra 1920 | Dados extremos | Tema escuro | Vazio 1366 | Vazio 1920 | Salta primeiro → deveria | Veredito | Etapas |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `/login` | 24 | 313 | — | 2 títulos de 24 px e letra diferente do computador | rola 57 px; rodapé do painel cai na dobra | — | não capturado | "Esqueci minha senha" some no fundo (E065) | — | — | frase de 48 px do painel (no celular, "Portal de brindes") → campos de e-mail e senha | reprovada | E065, E114 |
| `/proposta/:token` | 24 | 153 | 3 | número quebra no hífen; botão de assinar cortado | Aprovar e Recusar abaixo da dobra (y=858); assinatura abre fora da tela | — | e-mail longo alarga a página para 664 px em 375 | total e assinatura ilegíveis | cartão usa 46% | cartão usa 33% | valor total de 30 px → total e os botões Aprovar/Recusar (estado cheio visto com dados simulados) | reprovada | E051, E052, E053, E054, E113, E124 +1 no backlog |
| `/approve/:token` | 24 | 153 | 3 | número quebra no hífen; botão de assinar cortado | Aprovar e Recusar abaixo da dobra (y=858); assinatura abre fora da tela | — | e-mail longo alarga a página para 664 px em 375 | total e assinatura ilegíveis | cartão usa 46% | cartão usa 33% | valor total de 30 px → total e os botões Aprovar/Recusar (estado cheio visto com dados simulados) | reprovada | E051, E052, E053, E054, E113, E124 +1 no backlog |
| `/colecao-publica/:token` | 24 | 457 | 1 | reações com 31 px de altura | cartões com nome de 1 ou 2 linhas desalinham o preço (código) | — | título cortado sem dica | preços ilegíveis (E065) | vaga de 2 colunas na última fileira | usa 51% da largura | foto do produto → foto, nome e preço (estado cheio visto com dados simulados) | reprovada | E065, E124 +3 no backlog |
| `/comparar-publica/:token` | 24 | 386 | 1 | reações com 31 px de altura | 2 produtos espremidos à esquerda | igual a 1366 | — | preços ilegíveis (E065) | metade direita vazia (49% usado) | metade direita vazia | fotos dos produtos → os produtos lado a lado e o preço (estado cheio visto com dados simulados) | reprovada | E065, E124 +3 no backlog |
| `/convite/:token` | 24 | 320 | — | e-mail encosta na borda do quadro | e-mail sai 33 px da coluna; ícones em só 2 de 4 dados | igual a 1366 | não capturado | texto secundário apagado (E008) | cartão usa 42% | cartão usa 30% | fundo verde em degradê e escudo → quem convida, papel e prazo | reprovada | E008 +2 no backlog |
| `/demonstracao` | 30 | — | — | não vista; pelo código, selo sem versão curta no topo | não vista; colunas dos pedidos calculadas uma a uma | não vista | não capturado | não vista | não medido | não medido | título de boas-vindas → pedidos e verba | reprovada · **NÃO VERIFICADO VISUALMENTE** | — +2 no backlog |
| `/dossie/:token` | 18 | 328 | — | calendário rola dentro do cartão | contorno de dezembro cortado | contorno de dezembro cortado | — | textos secundários apagados (E008) | — | usa 58% da largura | símbolo roxo e avisos de indisponível → compras do cliente (total, ticket, última) (estado cheio visto com dados simulados) | reprovada | E008, E124 +2 no backlog |
| `/kit/:token` | 48 | 145 | 5 | 5 de 5 nomes cortados; cor cobre a etiqueta "Opcional" | nome da cooperativa com 48 px | igual a 1366 | contato sai do cartão (x=722 em 375); cor e etiquetas sobrepostas | quantidade e datas apagadas (E008) | — | usa 45% da largura | nome da cooperativa → nome e itens do kit (estado cheio visto com dados simulados) | reprovada | E008, E055, E124 +3 no backlog |
| `/lista-publica/:token` | 24 | 434 | 1 | reações com 32 px de altura | reações do cartão com observação 25 px abaixo | igual a 1366 | título cortado sem dica em 375 | preços ilegíveis (E065) | — | usa 58% da largura | foto do produto → foto, nome e preço (hoje 12 px) (estado cheio visto com dados simulados) | reprovada | E065, E124 +2 no backlog |
| `/loja-demo` | 60 | — | — | não vista (publicado dá 404) | não vista; pelo código, capa de 550 px antes dos produtos | não vista | não capturado | não vista | capa ocupa 72% da 1ª tela (código) | não medido | título de 60 px da capa → os produtos | reprovada · **NÃO VERIFICADO VISUALMENTE** | — +2 no backlog |
| `/magic-up-publico/:token` | 20 | 24 | — | — | imagem de 744 px empurra baixar e comentar para fora | igual a 1366 | — | textos secundários apagados (E008) | aviso de link inválido termina em y=269 de 768 | aviso de link inválido termina em y=363 de 1080 | a imagem → a imagem com o botão de baixar junto (estado cheio visto com dados simulados) | reprovada | E008, E124 +1 no backlog |
| `/public/colecao/:token` | 24 | 457 | 1 | reações com 31 px de altura | cartões com nome de 1 ou 2 linhas desalinham o preço (código) | — | título cortado sem dica | preços ilegíveis (E065) | vaga de 2 colunas na última fileira | usa 51% da largura | foto do produto → foto, nome e preço (estado cheio visto com dados simulados) | reprovada | E065, E124 +3 no backlog |
| `/public/comparativo/:token` | 24 | 386 | 1 | reações com 31 px de altura | 2 produtos espremidos à esquerda | igual a 1366 | — | preços ilegíveis (E065) | metade direita vazia (49% usado) | metade direita vazia | fotos dos produtos → os produtos lado a lado e o preço (estado cheio visto com dados simulados) | reprovada | E065, E124 +3 no backlog |
| `/public/dossie/:token` | 18 | 328 | — | calendário rola dentro do cartão | contorno de dezembro cortado | contorno de dezembro cortado | — | textos secundários apagados (E008) | — | usa 58% da largura | símbolo roxo e avisos de indisponível → compras do cliente (total, ticket, última) (estado cheio visto com dados simulados) | reprovada | E008, E124 +2 no backlog |
| `/public/favoritos/:token` | 24 | 434 | 1 | reações com 32 px de altura | reações do cartão com observação 25 px abaixo | igual a 1366 | título cortado sem dica em 375 | preços ilegíveis (E065) | — | usa 58% da largura | foto do produto → foto, nome e preço (hoje 12 px) (estado cheio visto com dados simulados) | reprovada | E065, E124 +2 no backlog |
| `/public/kit/:token` | 48 | 145 | 5 | 5 de 5 nomes cortados; cor cobre a etiqueta "Opcional" | nome da cooperativa com 48 px | igual a 1366 | contato sai do cartão (x=722 em 375); cor e etiquetas sobrepostas | quantidade e datas apagadas (E008) | — | usa 45% da largura | nome da cooperativa → nome e itens do kit (estado cheio visto com dados simulados) | reprovada | E008, E055, E124 +3 no backlog |
| `/public/orcamento/:token/aprovacao` | 24 | 153 | 3 | número quebra no hífen; botão de assinar cortado | Aprovar e Recusar abaixo da dobra (y=858); assinatura abre fora da tela | — | e-mail longo alarga a página para 664 px em 375 | total e assinatura ilegíveis | cartão usa 46% | cartão usa 33% | valor total de 30 px → total e os botões Aprovar/Recusar (estado cheio visto com dados simulados) | reprovada | E051, E052, E053, E054, E113, E124 +1 no backlog |
| `/reset-password` | 24 | 414 | — | botão de ver senha com 16 px de toque | campos de 40 px e botão de 44, menores que no login | — | não capturado | — | cartão usa 33% da largura | cartão usa 23% da largura | botão amarelo → campo da nova senha e o logo | reprovada | E124 +1 no backlog |
| `/sso/callback` | 24 | — | — | aviso sem borda; 2 títulos de 24 px | aviso sem borda; 2 botões cheios; rola 57 px | aviso sem borda | não capturado | link de senha some (E065) | — | — | botão "Entrar com e-mail e senha" do aviso → o motivo da falha e o campo de e-mail | reprovada | E065, E114 +1 no backlog |
| `/verificacao/:id` | 24 | 320 | — | — | rola 54 px; colunas 3 x 2 | — | não capturado | valor total ilegível (E065) | cartão usa 49% | cartão usa 35% | escudo e "Documento Localizado" → número da proposta, cliente e valor | reprovada | E065, E124 +1 no backlog |

### Administração: cadastros e acesso (31 telas)

| Tela | Título px | 1º dado útil (px do topo, 1366) | Linhas à vista | Quebra 375 | Quebra 1366 | Quebra 1920 | Dados extremos | Tema escuro | Vazio 1366 | Vazio 1920 | Salta primeiro → deveria | Veredito | Etapas |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `/admin/usuarios` | 30 | 738 | 0 | Botões até x=545 e abas até x=1630; 5 indicadores empilhados (~640px) | 3 de 9 abas fora da tela; nome em 3 linhas; colunas de data e ações cortadas | — | não capturado | Título, cabeçalho da tabela e texto secundário quase somem no fundo escuro (cores do tema: E008, E065) | — | — | Aviso verde e indicadores → Lista de usuários | reprovada | E008, E057, E058, E065, E084 +5 no backlog |
| `/admin/auditoria` | 30 | 832 | 0 | "Exportar Relatório" cortado (x=397) | Seletor mostra "10 por…"; busca da tabela não filtra | Seletor mostra "10 por…"; busca da tabela não filtra | não capturado | Título, cabeçalho da tabela e texto secundário quase somem no fundo escuro (cores do tema: E008, E065) | — | — | Cartão de disponibilidade do portal → Registros da auditoria | reprovada | E008, E057, E065, E084 +4 no backlog |
| `/admin/business` | 24 | 270 | — | — | — | — | não capturado | Título, cabeçalho da tabela e texto secundário quase somem no fundo escuro (cores do tema: E008, E065) | Coluna direita vazia por ~650px | Coluna direita vazia por ~680px | Funil de conversão → Indicadores | reprovada | E008, E065 +2 no backlog |
| `/admin/cadastros` | 30 | 728 | 0 | Abas vão até x=649 (só o carregamento foi capturado) | Cabeçalho cai em 2 linhas | — | não capturado | Título, cabeçalho da tabela e texto secundário quase somem no fundo escuro (cores do tema: E008, E065) | — | Só o carregamento foi capturado | Dois títulos seguidos e indicadores → Lista de produtos | reprovada | E008, E065, E084 +3 no backlog |
| `/admin/cadastros/produtos/:id` | — | 505 | — | Nome em coluna de 6 linhas; botões até x=592; botão cobre "Passo 1 de 9" | — | — | não capturado | Título, cabeçalho da tabela e texto secundário quase somem no fundo escuro (cores do tema: E008, E065) | — | — | Etapas e pilha de fornecedores → Nome do produto e informações básicas | reprovada | E008, E065 +6 no backlog |
| `/admin/cadastros/produtos/novo` | 24 | 431 | — | Abas vão até x=543; botão de salvar cobre o passo na aba Catálogo completo | — | — | não capturado | Título, cabeçalho da tabela e texto secundário quase somem no fundo escuro (cores do tema: E008, E065) | — | Formulário de 976px no centro; 320px vazios de cada lado | Aviso de catálogo somente leitura → Primeiro grupo do formulário | reprovada | E008, E065 +3 no backlog |
| `/admin/campanhas` | 30 | 451 | 4 | — | — | — | não capturado | Título, cabeçalho da tabela e texto secundário quase somem no fundo escuro (cores do tema: E008, E065) | — | — | Dois títulos seguidos → Lista de campanhas | reprovada | E008, E065, E084 +2 no backlog |
| `/admin/categories` | 30 | 610 | 2 | Botão "Nova Categoria" cortado (x=427) | Seletor mostra "10 por…" | Seletor mostra "10 por…" | não capturado | Título, cabeçalho da tabela e texto secundário quase somem no fundo escuro (cores do tema: E008, E065) | Faixa de botões usa 399 de 1030px | Faixa de botões quase vazia | Indicadores → Lista de categorias | reprovada | E008, E057, E065, E084 +4 no backlog |
| `/admin/centrais` | 30 | 455 | 4 | Título do cartão em coluna de ~90px | — | — | não capturado | Título, cabeçalho da tabela e texto secundário quase somem no fundo escuro (cores do tema: E008, E065) | — | — | Dois títulos seguidos → Lista de centrais | reprovada | E008, E057, E065, E084, E093 +2 no backlog |
| `/admin/cms` | 30 | 507 | 3 | Abas até x=639; título espremido pelo botão | Seletor mostra "10 por…" | Seletor mostra "10 por…" | não capturado | Título, cabeçalho da tabela e texto secundário quase somem no fundo escuro (cores do tema: E008, E065) | — | — | Título que repete a aba → Lista de banners | reprovada | E008, E057, E065, E084 +5 no backlog |
| `/admin/cooperativas` | 30 | 451 | 3 | Botão "Nova Cooperativa" sai do cartão (x=373) | — | — | não capturado | Título, cabeçalho da tabela e texto secundário quase somem no fundo escuro (cores do tema: E008, E065) | — | — | Dois títulos seguidos → Lista de cooperativas | reprovada | E008, E057, E065, E084 +3 no backlog |
| `/admin/estrutura-legada` | 24 | — | — | — | — | — | não capturado | não capturado (só o carregamento) | Só o carregamento foi capturado | Só o carregamento foi capturado | Não visto (conteúdo não carregou) → Tabelas legadas e divergências | reprovada · **NÃO VERIFICADO VISUALMENTE** | — +1 no backlog |
| `/admin/evidencia-aceite` | 24 | 356 | — | — | — | — | não capturado | Título, cabeçalho da tabela e texto secundário quase somem no fundo escuro (cores do tema: E008, E065) | Aviso vermelho 59% vazio | Campo de ~1500px para um nome curto | Dois avisos vermelhos → Situação da chave | reprovada | E008, E065 +2 no backlog |
| `/admin/kit-templates` | 30 | 316 | — | "Novo template" fora da tela (x=496) | Nome de todos os kits cortado (228 de 280px) | — | não capturado | Título, cabeçalho da tabela e texto secundário quase somem no fundo escuro (cores do tema: E008, E065) | — | 3 cartões de ~500px por linha, quase vazios | Nome do kit em 30px, cortado → Nome inteiro e preço do kit | reprovada | E008, E057, E065, E077 +2 no backlog |
| `/admin/kit-templates/metricas` | 24 | 464 | 5 | Nome em 3 a 4 linhas; tabela rola para o lado | — | — | não capturado | Título, cabeçalho da tabela e texto secundário quase somem no fundo escuro (cores do tema: E008, E065) | — | Conteúdo 216px mais estreito que as telas vizinhas | Indicadores → Ranking de modelos | reprovada | E008, E065, E084 +1 no backlog |
| `/admin/limites-desconto` | 30 | 627 | — | Descrição em 6 linhas, espremida pelo botão Voltar | — | — | não capturado | Título, cabeçalho da tabela e texto secundário quase somem no fundo escuro (cores do tema: E008, E065) | Coluna direita com ~4300px, 96% vazia | Não medido (só o carregamento foi capturado) | Aviso explicativo → Limite de cada vendedor | reprovada | E008, E057, E065 +4 no backlog |
| `/admin/newsletter` | 30 | 352 | 5 | "Enviar campanha" cortado; Importar e Exportar fora da tela (x=657) | Seletor mostra "10 por…" | Seletor mostra "10 por…" | não capturado | Título, cabeçalho da tabela e texto secundário quase somem no fundo escuro (cores do tema: E008, E065) | — | — | Título e botão de envio → Lista de assinantes | reprovada | E008, E057, E065, E084 +3 no backlog |
| `/admin/notificacoes` | 24 | 372 | — | — | — | — | não capturado | Título, cabeçalho da tabela e texto secundário quase somem no fundo escuro (cores do tema: E008, E065) | — | Conteúdo de 960px no centro; ~328px vazios de cada lado | Cartões de configuração → Cartões de configuração | reprovada | E008, E065 +1 no backlog |
| `/admin/pas` | 30 | 455 | 4 | Título do cartão espremido pelo botão | — | — | não capturado | Título, cabeçalho da tabela e texto secundário quase somem no fundo escuro (cores do tema: E008, E065) | — | — | Dois títulos seguidos → Lista de PAs | reprovada | E008, E057, E065, E084, E093 +2 no backlog |
| `/admin/permissoes` | 18 | 408 | 3 | Conteúdo com 503px; botão "Nova Permissão" cortado | Barra lateral vazia sobre o menu; código quebra em 2 linhas | Barra lateral vazia sobre o menu | não capturado | Título, cabeçalho da tabela e texto secundário quase somem no fundo escuro (cores do tema: E008, E065) | — | Tabela presa em 896px (42% vazio) | Nome do grupo em 30px, maior que o título → Lista de permissões | reprovada | E001, E008, E057, E065, E077, E084 +1 no backlog |
| `/admin/qualidade-catalogo` | 24 | 326 | — | — | — | — | não capturado | Título, cabeçalho da tabela e texto secundário quase somem no fundo escuro (cores do tema: E008, E065) | Metade da 2ª linha de indicadores vazia | Metade da 2ª linha vazia e 256px vazios de cada lado | Indicadores → Saúde do catálogo | reprovada | E008, E065 +2 no backlog |
| `/admin/qualidade/suites` | 24 | 458 | 4 | — | — | — | não capturado | Título, cabeçalho da tabela e texto secundário quase somem no fundo escuro (cores do tema: E008, E065) | Cartão só para 2 filtros (45% usado) | Cartão só para 2 filtros | Cartão de filtro → Histórico de execuções | reprovada | E008, E065, E084 +1 no backlog |
| `/admin/role-permissoes` | 18 | 1004 | 0 | Conteúdo com 559px; tudo cortado à direita | Barra lateral vazia sobre o menu | Barra lateral vazia sobre o menu | não capturado | Título, cabeçalho da tabela e texto secundário quase somem no fundo escuro (cores do tema: E008, E065) | — | Conteúdo preso em 1152px | Cartões de papel → Permissões do papel escolhido | reprovada | E001, E008, E057, E065, E079 +1 no backlog |
| `/admin/roles` | 18 | 442 | 4 | Conteúdo passa 10px da borda | Barra lateral vazia sobre o menu | Barra lateral vazia sobre o menu | não capturado | Título, cabeçalho da tabela e texto secundário quase somem no fundo escuro (cores do tema: E008, E065) | — | Tabela presa em 896px (42% vazio) | Título do cartão → Lista de perfis | reprovada | E001, E008, E065, E084 +1 no backlog |
| `/admin/sicoob` | 30 | 423 | 4 | Busca corta o texto de exemplo ("Buscar Singu"); tabela rola para o lado | Barra de abas passa 87px; aba Políticas cortada na borda | — | não capturado | Título, cabeçalho da tabela e texto secundário quase somem no fundo escuro (cores do tema: E008, E065) | — | — | Barra de abas → Lista de Singulares | reprovada | E008, E065, E084 +4 no backlog |
| `/admin/sicoob/notificacoes` | — | — | — | não capturado (tela de erro) | não capturado (tela de erro) | não capturado (tela de erro) | não capturado | não capturado (tela de erro) | — | Pelo código: conteúdo preso em max-w-5xl centralizado | Não visto (tela de erro do ambiente de teste) → Entregas a reconciliar | reprovada · **NÃO VERIFICADO VISUALMENTE** | — +2 no backlog |
| `/admin/singulares` | 30 | 451 | 4 | Título do cartão em 3 linhas | — | — | não capturado | Título, cabeçalho da tabela e texto secundário quase somem no fundo escuro (cores do tema: E008, E065) | — | — | Dois títulos seguidos → Lista de singulares | reprovada | E008, E057, E065, E084, E093 +2 no backlog |
| `/admin/usuarios/promover` | 30 | 256 | — | Quadro explicativo empurra a lista para y≈900 | — | — | não capturado | Título, cabeçalho da tabela e texto secundário quase somem no fundo escuro (cores do tema: E008, E065) | — | Conteúdo 216px mais estreito que as telas vizinhas | Quadro "O que muda" → Lista de agentes | reprovada | E008, E065 +3 no backlog |
| `/admin/validade-precos` | 24 | 370 | 5 | — | — | — | não capturado | Título, cabeçalho da tabela e texto secundário quase somem no fundo escuro (cores do tema: E008, E065) | — | Conteúdo de 976px no centro; 320px vazios de cada lado | Tabela → Tabela | reprovada | E008, E065, E084 +1 no backlog |
| `/admin/verbas` | 30 | 645 | 1 | "Nova Verba" cortado (x=389); abas até x=551; descrição em 5 linhas | — | — | não capturado | Título, cabeçalho da tabela e texto secundário quase somem no fundo escuro (cores do tema: E008, E065) | — | — | Indicadores → Verba por PA | reprovada | E008, E057, E065, E084 +3 no backlog |
| `/admin/video-variantes` | 24 | 458 | 3 | Título e descrição espremidos pelo botão | Código do produto em 2 linhas (linha de 105px) | — | não capturado | Título, cabeçalho da tabela e texto secundário quase somem no fundo escuro (cores do tema: E008, E065) | Cartão só para 1 filtro (45% usado) | Cartão só para 1 filtro | Cartão de filtro → Lista de vínculos | reprovada | E008, E057, E065, E084 +1 no backlog |

### Administração: técnica e qualidade (31 telas)

| Tela | Título px | 1º dado útil (px do topo, 1366) | Linhas à vista | Quebra 375 | Quebra 1366 | Quebra 1920 | Dados extremos | Tema escuro | Vazio 1366 | Vazio 1920 | Salta primeiro → deveria | Veredito | Etapas |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `/admin/temas` | 20 | — | — | botão Sistema 24px fora do cartão | — | — | não capturado | sem quebra própria; textos de apoio e ícones apagados (E008, E065) | — | — | amostras de cor → skin em uso | reprovada | E008, E065 +1 no backlog |
| `/admin/auditoria-propriedade` | 24 | 1038 | 0 | 4 de 5 botões fora (948px) | título em 3 linhas; cabeçalho global passa da borda direita (E002) | — | não capturado | cabeçalho da tabela ilegível (E065) | 2 cartões para 1 frase cada | idem | 5 botões do cabeçalho → problemas encontrados | reprovada | E002, E065 +4 no backlog |
| `/admin/auditoria/enterprise` | 36 | 302 | — | — | cabeçalho global passa da borda direita (E002) | — | não capturado | sem quebra própria; textos de apoio e ícones apagados (E008, E065) | cartão de 500px com 1 linha | idem, metade da tela | título de 36px → indicadores e pendências | reprovada | E002, E008, E065 +2 no backlog |
| `/admin/auditoria/evidencias` | 30 | 542 | 4 | abas cortadas em 484px (B174) | cabeçalho global passa da borda direita (E002) | — | não capturado | 4 quadros pastel claros acesos e cabeçalho da tabela ilegível (B534, E065) | faixa da busca com ~720px vazios | igual, faixa da busca maior | quadros coloridos e aba vermelha → lista de evidências | reprovada | E002, E065 +2 no backlog |
| `/admin/conexoes` | 24 | 983 | 0 | botões até 573px, fora da tela | título em ~100px, subtítulo em 5 linhas; cabeçalho global passa da borda direita (E002) | — | não capturado | sem quebra própria; textos de apoio e ícones apagados (E008, E065) | — | 336px livres (1.280 de 1.616) | 3 faixas de incidente → título e saúde das integrações | reprovada | E002, E008, E065 +3 no backlog |
| `/admin/conexoes/status` | 24 | 983 | 0 | botões até 573px, fora da tela | título em ~100px, subtítulo em 5 linhas; cabeçalho global passa da borda direita (E002) | — | não capturado | sem quebra própria; textos de apoio e ícones apagados (E008, E065) | — | 336px livres (1.280 de 1.616) | 3 faixas de incidente → título e saúde das integrações | reprovada | E002, E008, E065 +3 no backlog |
| `/admin/consumo-ia` | 24 | 711 | 1 | custo invade o cartão vizinho; pizza sem nomes | nomes da pizza cortados e sobrepostos; cabeçalho global passa da borda direita (E002) | pizza sem nomes nem legenda | não capturado | sem quebra própria; textos de apoio e ícones apagados (E008, E065) | — | 4 colunas curtas espalhadas em 1.552px | pizza colorida → custo do período | reprovada | E002, E008, E065 +3 no backlog |
| `/admin/design-system/colors` | 36 | — | — | Exportar Tokens cortado (506px) | título em 2 linhas; código não bate com a cor; cabeçalho global passa da borda direita (E002) | código não bate com a cor | não capturado | sem quebra própria; textos de apoio e ícones apagados (E008, E065) | — | 528px livres (usa 67%) | título de 36px com ícone de 40 → quadros de cor | reprovada | E002, E008, E065 +3 no backlog |
| `/admin/external-db` | 24 | 670 | — | Comparar agora cortado; nomes até 569px | — | — | não capturado | sem quebra própria; textos de apoio e ícones apagados (E008, E065) | cartão de tabelas vazio no fim | metade de baixo vazia | botão Comparar agora → lista de tabelas | reprovada | E008, E065 +3 no backlog |
| `/admin/login-attempts` | 24 | 576 | 1 | — | cabeçalho global passa da borda direita (E002) | — | não capturado | cabeçalho da tabela ilegível (E065) | — | — | 4 indicadores com ícone de 32px → lista de tentativas | reprovada | E002, E065 +2 no backlog |
| `/admin/performance` | 30 | 272 | 0 | — | filtro cortado "Todos Di…"; cabeçalho global passa da borda direita (E002) | filtro cortado | não capturado | sem quebra própria; textos de apoio e ícones apagados (E008, E065) | gráfico de 300px sem dado | idem | título de 30px com ícone de 32 → LCP, CLS e INP | reprovada | E002, E008, E065 +3 no backlog |
| `/admin/prompts-ia` | 30 | — | — | variáveis sobrepostas (423px); título em 5 linhas | — | — | não capturado | sem quebra própria; textos de apoio e ícones apagados (E008, E065) | metade de baixo vazia sem prompts | mais de 50% da tela vazia | título repetido (30 e 24px) → prompt principal | reprovada | E008, E065 +3 no backlog |
| `/admin/qa/laboratorio` | 30 | — | — | — | — | — | não capturado | sem quebra própria; textos de apoio e ícones apagados (E008, E065) | — | — | amostra de título em 48px (proposital) → controles de largura | aprovada | E008, E065 |
| `/admin/qa/preflight` | 30 | 252 | — | botão Seed cortado (467px), título em 4 linhas | cabeçalho global passa da borda direita (E002) | — | não capturado | título em verde-escuro some no fundo (B029) | ~83px livres de cada lado | 720px livres (usa 55%) | selos vermelhos Pendente → situação da infraestrutura | reprovada | E002 +2 no backlog |
| `/admin/qa/release-evidences` | 24 | — | — | Nova Release cortado (487px) | cabeçalho global passa da borda direita (E002) | — | não capturado | título em verde-escuro some no fundo (B029) | detalhe com ~1.360px e 1 frase | idem, 3/4 da largura | Nova Release → lista de releases | reprovada | E002 +2 no backlog |
| `/admin/qa/run/:id` | 24 | 244 | — | BLOCKED e Add fora da tela (434px) | cabeçalho global passa da borda direita (E002) | — | não capturado | título em verde-escuro some no fundo (B029) | coluna de métricas com ~1.300px vazios | idem, 1/3 da largura | 0% em 36px → passos do checklist | reprovada | E002 +2 no backlog |
| `/admin/rate-limit` | 24 | 518 | 4 | — | cabeçalho global passa da borda direita (E002) | — | não capturado | cabeçalho da tabela ilegível (E065) | — | — | 3 indicadores → requisições bloqueadas | aprovada | E002, E065 |
| `/admin/rbac-rotas` | 24 | 770 | 0 | tabela rola por dentro | filtro cortado "Todos os…"; cabeçalho global passa da borda direita (E002) | filtro cortado | não capturado | cabeçalho da tabela ilegível (E065) | buraco de 2 quadros nos indicadores | idem | 8 quadros de contagem → matriz de rotas | reprovada | E002, E065 +2 no backlog |
| `/admin/recomendacoes-ramo` | 24 | — | — | Novo ramo cortado (400px); preço cortado | rótulo em 2 linhas desalinha o campo; motivo cortado; cabeçalho global passa da borda direita (E002) | — | não capturado | sem quebra própria; textos de apoio e ícones apagados (E008, E065) | — | — | 19 botões principais → nome dos ramos | reprovada | E002, E008, E065 +2 no backlog |
| `/admin/rls-denials` | 30 | 873 | 0 | Segurança cortado (467px), subtítulo em 7 linhas | tabela com texto em até 4 linhas; cabeçalho global passa da borda direita (E002) | — | não capturado | sem quebra própria; textos de apoio e ícones apagados (E008, E065) | 3 rankings de alturas diferentes | idem | ícone vermelho de 56px → último acesso negado | reprovada | E002, E008, E065 +3 no backlog |
| `/admin/saude-testes` | 30 | — | — | — | texto vaza do cartão Última medição | — | não capturado | sem quebra própria; textos de apoio e ícones apagados (E008, E065) | — | 35% de baixo vazio (último texto em 713 de 1.101px) | selo verde de cobertura → cobertura de linhas | reprovada | E008, E065 +1 no backlog |
| `/admin/seguranca` | 30 | 418 | — | textos da pontuação sobrepostos | cabeçalho global passa da borda direita (E002) | — | não capturado | sem quebra própria; textos de apoio e ícones apagados (E008, E065) | MFA e Alertas quase vazios | idem | 100% em 30px → alertas não lidos | reprovada | E002, E008, E065 +3 no backlog |
| `/admin/seguranca-acesso` | 24 | 1111 | — | Atualizar cortado (454px), título em 6 linhas | abas em 2 linhas; cabeçalho global passa da borda direita (E002) | — | não capturado | sem quebra própria; textos de apoio e ícones apagados (E008, E065) | buraco de 1 item em Saúde do Hardening | idem | Forçar logout global em vermelho → ataques e bloqueios das últimas 24h | reprovada | E002, E008, E065 +3 no backlog |
| `/admin/seguranca/chaves` | 30 | 560 | — | abas até 1.053px (B174); nome "Registr…" | filtros em 2 linhas; cabeçalho global passa da borda direita (E002) | — | não capturado | sem quebra própria; textos de apoio e ícones apagados (E008, E065) | — | — | título repetido (30 e 24px) → chaves perto de vencer | reprovada | E002, E008, E065 +3 no backlog |
| `/admin/seguranca/migracao-papeis` | 30 | — | — | Voltar e Limpar cortados (411px) | campo Operação com 2 linhas em 40px; cabeçalho global passa da borda direita (E002) | campo Operação com 2 linhas em 40px | não capturado | sem quebra própria; textos de apoio e ícones apagados (E008, E065) | — | — | título repetido (30 e 24px) → operação e usuários do lote | reprovada | E002, E008, E065 +2 no backlog |
| `/admin/seguranca/rls` | 24 | 469 | 6 | filtro fora da tela (539px) | nome da tabela cortado em 150px; cabeçalho global passa da borda direita (E002) | nome da tabela cortado em 150px | não capturado | título em verde-escuro some no fundo (B029) | — | — | selos vermelhos em todas as linhas → total de problemas | reprovada | E002 +1 no backlog |
| `/admin/telemetria` | 24 | 253 | 0 | 4 de 5 botões fora (844px); números sobre o nome do aparelho | subtítulo espremido em 2 linhas | — | não capturado | sem quebra própria; textos de apoio e ícones apagados (E008, E065) | vão de 2/3 ao lado de Top Queries Lentas | idem | cartão Ecossistema e verdes "good" → erros e falhas da última hora | reprovada | E008, E065 +4 no backlog |
| `/admin/workflows` | 30 | 366 | — | — | cabeçalho global passa da borda direita (E002) | — | não capturado | sem quebra própria; textos de apoio e ícones apagados (E008, E065) | — | — | 4 linhas de fluxos salvos → área de desenho | reprovada | E002, E008, E065 +2 no backlog |
| `/dev/challenge-examples` | 30 | 562 | — | cartões cortados (668px) | cabeçalho global passa da borda direita (E002) | — | não capturado | sem quebra própria; textos de apoio e ícones apagados (E008, E065) | sobra desigual dentro dos 3 cartões | 336px livres (1.280 de 1.616) | 3 botões principais iguais → nome de cada exemplo | reprovada | E002, E008, E065 +1 no backlog |
| `/external-db-test` | 24 | — | — | selo de conexão em 3 linhas | — | — | não capturado | sem quebra própria; textos de apoio e ícones apagados (E008, E065) | cartão de 400px com 1 linha | idem | ícone de 32px e título → situação das 2 conexões | reprovada | E008, E065 +1 no backlog |
| `/sicoob/qa/preflight` | 30 | 252 | — | botão Seed cortado (467px), título em 4 linhas | cabeçalho global passa da borda direita (E002) | — | não aberto (peso C) | título em verde-escuro some no fundo (B029) | ~83px livres de cada lado | 720px livres (usa 55%) | selos vermelhos Pendente → situação da infraestrutura | reprovada | E002 +2 no backlog |

---

# 5. Na cadeira do usuário

### Como foi visto

- Build local do mesmo código da `main` (ca36a58), servidor de dados falso, dados fictícios, papel indicado em cada linha. Neste percurso nenhuma tela do site publicado foi aberta; as três públicas vistas lá estão na seção 1.
- Larguras: 375×812 (toque) e 1366×768. As fotos não foram versionadas.
- "Rolagem" = quantas alturas de tela é preciso descer até o botão aparecer inteiro; 0 = já está à vista.
- Para ver estados que o servidor falso não devolve (aprovado, enviado, aguardando Singular, em trânsito), a resposta foi trocada só no navegador do teste.
- Quantidade de linhas, valores, números de pedido e combinações de situação são fictícios e não viraram achado. As rolagens que dependem da quantidade de itens estão marcadas com (d).
- Respostas: **S** sim, **P** em parte, **N** não. (1) sabe o que fazer; (2) enxerga onde clicar sem procurar; (3) entende que o controle faz o que quer; (4) vê que deu certo.
- A coluna "Causa visual" cita a etapa (E) ou o item do backlog (B) que cobre o problema.

### 1. Tarefas passo a passo

#### Agente e vendedor

| Tarefa | Passo | Cliques | Rolagem 375 / 1366 | 1 | 2 | 3 | 4 | Causa visual |
|---|---|---|---|---|---|---|---|---|
| Montar orçamento a partir do produto | Achar o produto em `/filtros` | 1 | 0 / 0 | S | P | N | S | Cartões estreitos cortam preço e o texto do botão ("onar ao orç") — E022, E031 |
| | Achar o produto pela lupa | 2 | 0 / 0 | S | S | N | N | No celular a lupa só acha telas e comandos: "caneta" dá "Nenhum resultado encontrado" — B021 |
| | "Orçamento" em `/produto/:id` | 1 | 0 / 0,2 | S | P | P | S | Dois botões cheios lado a lado, "Carrinho" verde e "Orçamento" petróleo, e o segundo cortado a 1366 — E027, B237 |
| | Escolher a cor | 1 | 0 / 0 | S | S | P | S | O toque na cor já conclui e troca de tela; o X cobre o selo "1 produto" — B219 |
| | Escolher cliente em `/orcamentos/novo` | 2 | 3,3 / 0,9 (d) | P | N | S | S | Os modelos salvos vêm antes do formulário — E098 |
| | "Produto" (acrescentar item) | 2 | 4,1 / 0,8 (d) | S | N | S | S | Mesma causa — E098 |
| | "Criar" | 1 | 4,9 / 1,2 (d) | P | N | P | P | Botão apagado com os nomes técnicos dos campos que faltam — E121, B251 |
| | Editar e salvar | 1 | 2,4 / 1,0 (d) | S | N | **N** | P | "Salvar" e "Salvar Alterações" empilhados, com efeitos diferentes — E123 |
| Juntar no carrinho e gerar orçamento | "Adicionar ao orçamento" na Loja | 1 | 0,4 / 0,2 | S | S | S | P | Só um aviso de 4,2 s; o botão não muda — B015 |
| | "Seguir para o orçamento" | 1 | **17,9 / 4,1** (d) | N | N | S | S | A barra nasce depois do fim da grade — B015 |
| | Marcar favorito na Loja | 1 | 0 / 0 | S | S | S | **N** | O coração acende e nada é gravado — B014 |
| | Carrinho do topo → "Gerar Orçamento" | 2 | — / 0 | S | S | S | S | No celular o caminho é o item Carrinhos do menu inferior |
| | "Gerar Orçamento" em `/carrinhos` | 2 | coberto / 0 | S | **N** (375) | S | P | A barra com o botão fica embaixo do menu inferior — E033. A confirmação diz que o carrinho será removido (bom) |
| Achar e retomar orçamento | Abrir a linha em `/meus-orcamentos` | 1 | 0,3 / 0,1 | S | P | S | S | Dois títulos e dois "Novo Orçamento" antes da lista — E097, B221 |
| Enviar a proposta | "Enviar ao cliente" | 1 | barra coberta / 0 | S | N (375) | S | **N** | Depois de enviar a linha do tempo mostra "Pendente" — E020; o selo diz "Em análise" — E122; barra do celular coberta — E016 |
| | "Compartilhar Link" na faixa | 1 | 0,1 / 0 | S | S | S | S | — |
| Pedir aprovação de desconto | Desconto acima do limite → "Solicitar Aprovação" | 2 | 2,4 / 1,0 (d) | P | N | S | não visto | O mesmo botão troca de nome sem outro sinal; fica fora da dobra — B251 |
| Converter aprovado em pedido | Botão do topo | 2 | **não existe** / 0 | S | N (375) | S | S | O bloco some abaixo de 768 px — E019 |
| | Botão da faixa "Orçamento Aprovado" | 1 | 0,2 / 0 | S | S | S | **N** | Botão sem efeito nas duas larguras — E019 |
| Ver meus pedidos (`/sicoob/vendas`) | Abrir pedido recente | 1 | 0,2 / 0 | S | S | S | S | — |
| | "Novo Pedido" | 1 | 0 / 0 | S | S | P | **N** | Cai no catálogo sem nenhuma menção a pedido — ver Propostas |
| Acompanhar pedido comum | `/pedidos` → abrir | 1 | 0,5 / 0,4 | S | P | S | S | Indicadores e filtros antes da lista — E106. O botão "Filtros" abre um só campo |
| Consultar cliente / carteira | `/clientes` → cliente → pedido | 2 | 0,6 / 0,3 | S | S | S | S | Indicadores cortados a 375 — E042. Não há botão nem janela de "novo cliente" em nenhuma tela |

#### Comprador PAC e gerente de PA

| Tarefa | Passo | Cliques | Rolagem 375 / 1366 | 1 | 2 | 3 | 4 | Causa visual |
|---|---|---|---|---|---|---|---|---|
| Ver saldo do PA | `/dashboard-pa` | 0 | 0 / 0 | S | S | S | S | — |
| Fazer pedido do PA | "Novo Pedido" → catálogo → orçamento | 6 ou mais | igual ao agente | S | S | P | N | Vai para o catálogo sem dizer que o pedido nasce de um orçamento — ver Propostas |
| Pedir aprovação da Singular | "Solicitar aprovação da Singular" | 1 | 0,2 / 0 | **N** | P | S | P | Faixa manda "Continuar Editando"; envio travado só explica no passar do mouse; botão da tarefa em contorno — B020. Dois avisos para um clique — B352 |
| Pedir aumento de verba | "Aumento de Limite" | 1 | 0,2 / 0 | S | P | S | — | Botão verde-limão claro — E093 |
| | Preencher e enviar | 1 | 0 / 0 | S | S | S | P | O pedido aparece na outra aba — B356 |
| Acompanhar pedidos | `/sicoob/pedidos` → buscar | 1 | 1,1 / 0 | P | N | S | S | Título e busca depois dos indicadores — E109 |
| Conferir entrega | Aba Logística do pedido | 1 | 3,0 / 2,4 (d) | P | N | S | S | A aba fica abaixo de todos os itens e a tira de abas esconde "Logística" a 375 — E108 |
| | "Enviar comprovante" | 1 | 4,2 / 3,4 (d) | S | N | S | não visto | Cartões de rastreio antes do comprovante |
| Registrar recebimento | `/gestor/agregados` → "Receber" | 2 | não visto | — | — | — | — | O servidor falso não devolve lote com saldo a receber |
| Converter aprovado em pedido | igual ao vendedor | 2 | igual | S | N (375) | S | N | E019 |

#### Comprador da Singular e gestor de compras

| Tarefa | Passo | Cliques | Rolagem 375 / 1366 | 1 | 2 | 3 | 4 | Causa visual |
|---|---|---|---|---|---|---|---|---|
| Aprovar orçamento do PA | `/gestor/orcamentos` → linha | 1 | 0,3 / 0 | S | P | S | S | Lista abaixo da dobra — E097 |
| | "Aprovar" na faixa da Singular | 1 | 0,3 / 0 | S | **N** (375) | S | P | "Aprovar" sai da tela e cobre o texto — E021; grava no 1º clique — E132; dois avisos — B352 |
| | "Ver Histórico" | 1 | 0,1 / 0 | S | S | S | **N** | Botão sem efeito — B077 |
| | "Reprovar" / "Ajustar" | 2 | 0,3 / 0 | S | S | P | P | Botão diz Reprovar, janela diz Rejeitar — B448; motivo vazio só gera aviso no rodapé |
| Decidir a fila de pedidos | Aprovar na linha | 2 | 0 lateral escondida / 0 | S | N (375) | P | S | Ações fora da vista a 375 — E047; ícones sem texto; confirmação não cita o pedido — B048; apagado sem motivo — B355 |
| | Rejeitar na linha | 2 | idem | S | N (375) | P | P | Caixa de texto do navegador — E129 |
| | Aprovar em lote | 3 | 0 / 0 | S | S | S | P | Sem confirmação — E135 |
| | Decidir dentro do pedido | 2 a 4 | 0 lateral (x 609 a 1092) / 0 | S | **N** (375) | P | P | Botões fora da tela — E044; confirmar apagado sem dizer por quê — B354; resposta pronta "Aprovado" ao rejeitar — B218 |
| Mover no quadro | Abrir cartão | 1 | 0 / 0 | S | S | S | S | — |
| Consolidar PAs | "Nova consolidação" → marcar → consolidar | 4 | 0 / 0 | S | S | S | — | Botão mostra a contagem ("Consolidar 0 pedido(s)"): bom |
| Ver indicadores | "Relatórios" → Exportar | 2 | 1,2 / 0 | S | P | S | — | Exportar cortado a 375 — B144 |
| Convidar | Preencher e "Emitir convite" | 2 | 0 / 0 | S | S | S | S | O link aparece logo abaixo com "Copiar link": bom |
| Distribuir verba | "Alocar Verba" → confirmar | 2 | 0 / 0 | S | S | S | — | — |

#### Supervisor e dev

| Tarefa | Passo | Cliques | Rolagem 375 / 1366 | 1 | 2 | 3 | 4 | Causa visual |
|---|---|---|---|---|---|---|---|---|
| Responder desconto | Selo do topo → pendentes | **3** | 0,6 / 0 | **N** | N | S | S | O painel abre em Limites e no filtro Todos — B217 |
| | Aprovar / Rejeitar | 2 | 0,6 / 0 | S | S | S | — | A janela mostra orçamento, vendedor, pedido e limite: bom. "Rejeitar" fica sob o botão "+" — B116 |
| Cadastrar usuário | "Novo Usuário" | 1 | 0,3 / 0 | S | P | S | — | Botão sai da tela a 375 — E057 |
| Ajustar verba | "Nova Verba" | 1 | 0,1 / 0 | S | S | S | — | — |
| Manter Singulares e PAs | "Nova Singular" / "Novo PA" | 1 | 0 / 0 | S | S | P | — | "Salvar Alterações" ao criar — B498 |
| Consultar cadastro de produto | `/admin/cadastros` | 1 | 0 / 0 | S | S | S | S | Lista abaixo da dobra — B264 |
| Testar integrações | "Testar todas" | 1 | **4,9 / 2,9** | P | N | S | **N** | Botão muito abaixo — B320; aviso de sucesso para 18 falhas — B353 |
| Acesso negado, tentativas de login | Filtrar por e-mail | 1 | 0,2 / 0 e 0 / 0 | S | S | S | S | Listas depois dos rankings — B323, B512 |
| Pré-flight de QA | Verificar / "Executar Seed QA" | 1 | 0,8 / 0,1 e 0 / 0 | S | P | S | — | — |
| Lentidão e erros | `/admin/telemetria` | — | não visto | — | — | — | — | Abre a tela de erro com o servidor falso |

#### Cliente (página pública `/proposta/:token`)

| Passo | Cliques | Rolagem 375 / 1366 | 1 | 2 | 3 | 4 | Causa visual |
|---|---|---|---|---|---|---|---|
| "Aprovar" | 1 | 0,1 / 0,04 | S | P | S | N | O 1º clique abre a assinatura abaixo, fora da vista — E053, E113 |

### 2. Janelas e painéis medidos

Largura × altura em px. "Botão à vista" = o principal aparece sem rolar. "Foco" = volta para quem abriu, depois do Esc.

| Janela | 375×812 | 1366×768 | Cabe | Esc | Foco | Botão à vista |
|---|---|---|---|---|---|---|
| Enviar para Orçamento (cor) | 375×594 | 448×594 | sim | sim | **não** | não tem: tocar na cor conclui |
| Escolha a cor (carrinho) | 320×304 | 320×304 | sim | sim | **não** | idem |
| Gerar orçamento? (carrinho) | não abriu: botão coberto | 448×186 | sim | sim | **não** | sim |
| Carrinho do topo | — | 420×688 | sim | sim | sim | sim |
| Adicionar Produto (orçamento) | 375×603 | 672×581 | sim | sim | **não** | lista com rolagem própria |
| Converter Orçamento em Pedido? | **não abre** | 512×226 | sim | sim | sim | sim |
| Solicitar Ajustes (Singular) | 375×514 | 512×450 | sim | sim | **não** | sim |
| Rejeitar Solicitação (Singular) | 375×386 | 512×342 | sim | sim | **não** | sim |
| Rejeitar Pedido | 375×707 | 500×655 | sim | sim | **não** | sim, apagado |
| Escalar para Diretoria | 375×707 | 500×655 | sim | sim | **não** | sim, apagado |
| Aprovar pedido? (fila) | 375×218 | 448×166 | sim | sim | sim | sim |
| Rejeitar (fila) | caixa do navegador | caixa do navegador | — | — | — | — |
| Solicitar Aumento de Verba | 375×490 | 512×446 | sim | sim | sim | sim |
| Alocar Verba para PA | 375×534 | 512×514 | sim | sim | sim | sim |
| Nova Verba | 375×428 | 500×384 | sim | sim | **não** | sim |
| Nova consolidação | 375×612 | 672×548 | sim | sim | **não** | sim |
| Aprovar / Rejeitar Desconto | 375×545 | 512×481 | sim | sim | **não** | sim |
| Novo Usuário | não abriu: botão fora da tela | 448×546 | sim | sim | **não** | sim |
| Nova Singular | 375×763 | 600×673 | sim, no limite | sim | **não** | sim (y 659 e 636) |
| Novo PA | 375×752 | 550×668 | sim, no limite | sim | **não** | sim (y 653 e 633) |
| Filtros de `/pedidos` | 320×184 | 320×184 | sim | sim | **não** | sim |
| Filtros de `/filtros` | painel lateral, altura toda | coluna fixa | sim | não medido | não medido | sim |
| Menu do celular | gaveta 256 px, altura toda | — | sim | **não** | não entra na gaveta | sem botão de fechar (B419) |
| "…" do cabeçalho | 192×115 | — | sim | sim | sim | — |
| Ações rápidas ("+" do celular) | janela no centro | — | sim | B434 | B434 | sim |
| Busca | 373×506 | 558×608 | sim | sim | **não** (375) | — |
| Novo cliente | não existe no produto | não existe | — | — | — | — |

Resumo: toda janela medida cabe nas duas larguras e fecha no Esc; só o menu do celular não fecha (B419). O que mais falha é a volta do foco (B418) e, em três casos a 375 px, chegar até o botão que abre.

### 3. As 10 heurísticas de Nielsen

Gravidade: 0 sem problema · 1 cosmético · 2 menor · 3 maior · 4 impede a tarefa.

| # | Heurística | Nota | Evidência |
|---|---|---|---|
| 1 | Visibilidade da situação | **4** | "Converter em Pedido" não responde e, no celular, é o único caminho (E019); a linha do tempo do orçamento mostra a etapa errada nos 4 estados testados (E020); selo "Em análise" depois de enviar (E122); 18 falhas com aviso de sucesso (B353) |
| 2 | Linguagem do usuário | **3** | "Justificativa Operacional (BPMN)", "prazo_pagamento", "Roles", "Reset"; "Novo Pedido" que abre o catálogo (E121, B304) |
| 3 | Controle e liberdade | **2** | As janelas fecham no Esc, mas o foco se perde (B418); o menu do celular não fecha (B419); aprovar orçamento não tem volta nem confirmação (E132) |
| 4 | Consistência e padrões | **3** | Reprovar/Rejeitar/Recusar (B448); a mesma decisão confirma na fila e não confirma no orçamento (E132); a lupa busca coisas diferentes por largura (B021) |
| 5 | Prevenção de erro | **3** | Aprovar a 8 px de Reprovar no 1º clique (E132); "Aprovado" como motivo de rejeição (B218); "Salvar" e "Salvar Alterações" (E123) |
| 6 | Reconhecer em vez de lembrar | **2** | Ícones sem texto na fila; motivo do envio travado só ao passar o mouse (B020) |
| 7 | Flexibilidade e eficiência | **2** | Há atalhos, lote e respostas prontas; mas são 3 cliques até o desconto pendente (B217) e 4,9 telas até "Testar todas" |
| 8 | Estética e foco no essencial | **3** | Modelos antes do formulário, indicadores antes das listas, 2 a 3 botões cheios por área (E098, E099, E109) |
| 9 | Reconhecer e corrigir erros | **3** | Sucesso e erro com o mesmo visual (B351); confirmar apagado sem dizer o que falta (B354); "Erro ao atualizar status" sem saída (E134) |
| 10 | Ajuda | **1** | Textos de apoio nas janelas são bons; falta explicação só nos botões apagados (B355) |

---

# 6. Cobertura

## Toda rota (166 de 166)

Peso: A tarefa frequente · B eventual · C administração. "Auditada" = código lido e linha na seção 4.

| # | Rota | Arquivo | Tipo | Classe | Peso | Perfis | Auditada | Vista | Veredito |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `/` | `Index.tsx` | catálogo | vitrine | A | todos | sim | sim | reprovada |
| 2 | `/admin/usuarios` | `admin/AdminUsuariosPage.tsx` | lista/tabela | trabalho | A | supervisor, dev | sim | sim | reprovada |
| 3 | `/carrinhos` | `SellerCartsPage.tsx` | lista/tabela | trabalho | A | todos | sim | sim | reprovada |
| 4 | `/carrinhos/:cartId` | `SellerCartsPage.tsx` | lista/tabela | trabalho | A | todos | sim | sim | reprovada |
| 5 | `/carrinhos/novo` | `SellerCartsPage.tsx` | lista/tabela | trabalho | A | todos | sim | sim | reprovada |
| 6 | `/clientes` | `ClientsPage.tsx` | lista/tabela | trabalho | A | todos | sim | sim | reprovada |
| 7 | `/clientes/:id` | `ClientDetailPage.tsx` | detalhe | trabalho | A | todos | sim | sim | reprovada |
| 8 | `/dashboard` | `CustomizableDashboard.tsx` | painel | trabalho | A | todos | sim | sim | reprovada |
| 9 | `/dashboard-pa` | `sicoob/PADashboardPage.tsx` | painel | trabalho | A | comprador_pac, gerente_pa, comprador_singular, gestor_compras, supervisor, dev | sim | sim | reprovada |
| 10 | `/filtros` | `FiltersPage.tsx` | catálogo | trabalho | A | todos | sim | sim | reprovada |
| 11 | `/gestor` | `sicoob/GestorDashboardPage.tsx` | painel | trabalho | A | comprador_singular, gestor_compras, supervisor, dev | sim | sim | reprovada |
| 12 | `/gestor/agregados` | `sicoob/GestorConsolidatedOrdersPage.tsx` | lista/tabela | trabalho | A | comprador_pac, gerente_pa, comprador_singular, gestor_compras, supervisor, dev | sim | sim | reprovada |
| 13 | `/gestor/aprovacoes` | `sicoob/GestorApprovalsPage.tsx` | lista/tabela | trabalho | A | comprador_pac, gerente_pa, comprador_singular, gestor_compras, supervisor, dev | sim | sim | reprovada |
| 14 | `/gestor/compras` | `GestorCompras.tsx` | painel | trabalho | A | comprador_singular, gestor_compras, supervisor, dev | sim | sim | reprovada |
| 15 | `/gestor/orcamentos` | `GestorOrcamentos.tsx` | painel | trabalho | A | comprador_singular, gestor_compras, supervisor, dev | sim | sim | reprovada |
| 16 | `/gestor/verbas` | `sicoob/GestorBudgetsPage.tsx` | lista/tabela | trabalho | A | gestor_compras, supervisor, dev | sim | sim | reprovada |
| 17 | `/login` | `Auth.tsx` | formulário | vitrine | A | público | sim | sim | reprovada |
| 18 | `/loja` | `sicoob/StorePage.tsx` | catálogo | trabalho | A | todos | sim | sim | reprovada |
| 19 | `/meus-orcamentos` | `MeusOrcamentos.tsx` | lista/tabela | trabalho | A | todos | sim | sim | reprovada |
| 20 | `/orcamentos` | `QuotesListPage.tsx` | lista/tabela | trabalho | A | todos | sim | sim | reprovada |
| 21 | `/orcamentos/:id` | `QuoteViewPage.tsx` | detalhe | trabalho | A | todos | sim | sim | reprovada |
| 22 | `/orcamentos/:id/editar` | `QuoteBuilderPage.tsx` | formulário | trabalho | A | todos | sim | sim | reprovada |
| 23 | `/orcamentos/:id/visualizar` | `QuoteViewPage.tsx` | detalhe | trabalho | A | todos | sim | sim | reprovada |
| 24 | `/orcamentos/kanban` | `QuotesKanbanPage.tsx` | lista/tabela | trabalho | A | todos | sim | sim | reprovada |
| 25 | `/orcamentos/lista` | `QuotesListPage.tsx` | lista/tabela | trabalho | A | todos | sim | sim | reprovada |
| 26 | `/orcamentos/novo` | `QuoteBuilderPage.tsx` | formulário | trabalho | A | todos | sim | sim | reprovada |
| 27 | `/pa/verba` | `sicoob/PAWalletPage.tsx` | painel | trabalho | A | comprador_pac, gerente_pa, comprador_singular, gestor_compras, supervisor, dev | sim | sim | reprovada |
| 28 | `/pedidos` | `OrdersPage.tsx` | lista/tabela | trabalho | A | todos | sim | sim | reprovada |
| 29 | `/pedidos/:id` | `OrderDetailPage.tsx` | detalhe | trabalho | A | todos | sim | sim | reprovada |
| 30 | `/produto/:id` | `ProductDetail.tsx` | detalhe | trabalho | A | todos | sim | sim | reprovada |
| 31 | `/produtos` | `FiltersPage.tsx` | catálogo | trabalho | A | todos | sim | sim | reprovada |
| 32 | `/proposta/:token` | `QuoteApprovalPage.tsx` | formulário | vitrine | A | público | sim | sim | reprovada |
| 33 | `/sicoob/pedidos` | `sicoob/orders/OrdersPage.tsx` | lista/tabela | trabalho | A | comprador_pac, gerente_pa, comprador_singular, gestor_compras, vendedor, supervisor, dev | sim | sim | reprovada |
| 34 | `/sicoob/pedidos/:id` | `sicoob/orders/OrderDetailPage.tsx` | detalhe | trabalho | A | comprador_pac, gerente_pa, comprador_singular, gestor_compras, vendedor, supervisor, dev | sim | sim | reprovada |
| 35 | `/sicoob/pedidos/kanban` | `sicoob/orders/OrdersKanbanPage.tsx` | lista/tabela | trabalho | A | comprador_pac, gerente_pa, comprador_singular, gestor_compras, vendedor, supervisor, dev | sim | sim | reprovada |
| 36 | `/sicoob/vendas` | `sicoob/orders/SellerPanelPage.tsx` | painel | trabalho | A | vendedor, supervisor, dev | sim | sim | reprovada |
| 37 | `/vendedor/dashboard` | `sicoob/vendedor/SellerDashboardPage.tsx` | painel | trabalho | A | vendedor, supervisor, dev | sim | sim | reprovada |
| 38 | `/403` | `ForbiddenPage.tsx` | redirecionamento | trabalho | B | público | sim | sim | aprovada |
| 39 | `/admin/temas` | `admin/AdminTemasPage.tsx` | configuração | trabalho | B | todos | sim | sim | reprovada |
| 40 | `/ajuda` | `HelpCenterPage.tsx` | vitrine | trabalho | B | todos | sim | sim | reprovada |
| 41 | `/approve/:token` | `QuoteApprovalPage.tsx` | formulário | vitrine | B | público | sim | sim | reprovada |
| 42 | `/busca-avancada` | `AdvancedSearchPage.tsx` | lista/tabela | trabalho | B | todos | sim | sim | reprovada |
| 43 | `/busca-preco` | `AdvancedPriceSearchPage.tsx` | lista/tabela | trabalho | B | todos | sim | sim | reprovada |
| 44 | `/colecao-publica/:token` | `PublicCollectionPage.tsx` | detalhe | vitrine | B | público | sim | sim | reprovada |
| 45 | `/colecoes` | `CollectionsPage.tsx` | lista/tabela | trabalho | B | todos | sim | sim | reprovada |
| 46 | `/colecoes/:id` | `CollectionDetailPage.tsx` | detalhe | trabalho | B | todos | sim | sim | reprovada |
| 47 | `/comparar` | `ComparePage.tsx` | lista/tabela | trabalho | B | todos | sim | sim | reprovada |
| 48 | `/comparar-publica/:token` | `PublicComparisonPage.tsx` | detalhe | vitrine | B | público | sim | sim | reprovada |
| 49 | `/configuracoes` | `MeuPerfilPage.tsx` | configuração | trabalho | B | todos | sim | sim | reprovada |
| 50 | `/convite/:token` | `sicoob/SicoobInvitationAcceptPage.tsx` | formulário | vitrine | B | público | sim | sim | reprovada |
| 51 | `/demonstracao` | `sicoob/DemoPortalPage.tsx` | vitrine | vitrine | B | público | sim | NÃO VERIFICADO VISUALMENTE | reprovada |
| 52 | `/dossie/:token` | `PublicDossierPage.tsx` | detalhe | vitrine | B | público | sim | sim | reprovada |
| 53 | `/dropbox` | `DropboxBrowserPage.tsx` | lista/tabela | trabalho | B | todos | sim | sim | reprovada |
| 54 | `/estoque` | `StockDashboardPage.tsx` | painel | trabalho | B | todos | sim | sim | reprovada |
| 55 | `/favoritos` | `FavoritesPage.tsx` | lista/tabela | trabalho | B | todos | sim | sim | reprovada |
| 56 | `/ferramentas/bi` | `BusinessIntelligencePage.tsx` | painel | trabalho | B | todos | sim | sim | reprovada |
| 57 | `/ferramentas/bi/comparar` | `ClientComparatorPage.tsx` | painel | trabalho | B | todos | sim | sim | reprovada |
| 58 | `/gestor/alertas` | `sicoob/GestorAlertsPage.tsx` | lista/tabela | trabalho | B | comprador_singular, gestor_compras, supervisor, dev | sim | sim | reprovada |
| 59 | `/gestor/auditoria` | `sicoob/GestorAuditPage.tsx` | lista/tabela | trabalho | B | comprador_singular, gestor_compras, supervisor, dev | sim | sim | reprovada |
| 60 | `/gestor/campanhas` | `sicoob/admin/CampaignsPage.tsx` | lista/tabela | trabalho | B | comprador_singular, gestor_compras, supervisor, dev | sim | NÃO VERIFICADO VISUALMENTE | reprovada |
| 61 | `/gestor/centros-custo` | `sicoob/admin/CostCentersPage.tsx` | lista/tabela | trabalho | B | comprador_singular, gestor_compras, supervisor, dev | sim | sim | reprovada |
| 62 | `/gestor/convites` | `sicoob/SicoobInvitationsPage.tsx` | lista/tabela | trabalho | B | comprador_singular, gestor_compras, supervisor, dev | sim | sim | reprovada |
| 63 | `/gestor/delegacoes` | `sicoob/GestorDelegationsPage.tsx` | lista/tabela | trabalho | B | comprador_singular, gestor_compras, supervisor, dev | sim | sim | reprovada |
| 64 | `/gestor/marketing/artes` | `sicoob/marketing/BrandArtworkQueuePage.tsx` | lista/tabela | trabalho | B | comprador_singular, gestor_compras, supervisor, dev | sim | sim | reprovada |
| 65 | `/gestor/marketing/competencias` | `sicoob/admin/BrandCompetencesPage.tsx` | lista/tabela | trabalho | B | comprador_singular, gestor_compras, supervisor, dev | sim | sim | reprovada |
| 66 | `/gestor/metas` | `sicoob/GestorMetasPage.tsx` | lista/tabela | trabalho | B | comprador_singular, gestor_compras, supervisor, dev | sim | sim | reprovada |
| 67 | `/instalar` | `PWAInstallPage.tsx` | vitrine | trabalho | B | todos | sim | sim | reprovada |
| 68 | `/inteligencia-comercial` | `CommercialIntelligencePage.tsx` | painel | trabalho | B | todos | sim | sim | reprovada |
| 69 | `/kit/:token` | `PublicKitViewPage.tsx` | detalhe | vitrine | B | público | sim | sim | reprovada |
| 70 | `/kpis/sicoob` | `sicoob/reports/SicoobKpiPage.tsx` | painel | trabalho | B | comprador_singular, gestor_compras, supervisor, dev | sim | sim | reprovada |
| 71 | `/lista-publica/:token` | `PublicFavoriteListPage.tsx` | detalhe | vitrine | B | público | sim | sim | reprovada |
| 72 | `/loja-demo` | `sicoob/StorefrontDemoPage.tsx` | vitrine | vitrine | B | público | sim | NÃO VERIFICADO VISUALMENTE | reprovada |
| 73 | `/magic-up` | `MagicUp.tsx` | formulário | trabalho | B | todos | sim | sim | reprovada |
| 74 | `/magic-up-publico/:token` | `MagicUpPublicSharePage.tsx` | detalhe | vitrine | B | público | sim | sim | reprovada |
| 75 | `/match` | `ProductMatchPage.tsx` | formulário | trabalho | B | todos | sim | sim | reprovada |
| 76 | `/meus-kits` | `KitLibraryPage.tsx` | lista/tabela | trabalho | B | todos | sim | sim | reprovada |
| 77 | `/minhas-skins` | `admin/AdminTemasPage.tsx` | configuração | trabalho | B | todos | sim | sim | reprovada |
| 78 | `/mockup-generator` | `MockupGenerator.tsx` | formulário | trabalho | B | todos | sim | sim | reprovada |
| 79 | `/mockups/historico` | `MockupHistoryPage.tsx` | lista/tabela | trabalho | B | todos | sim | sim | reprovada |
| 80 | `/montar-kit` | `KitBuilderPage.tsx` | formulário | trabalho | B | todos | sim | sim | reprovada |
| 81 | `/notificacoes` | `NotificationsPage.tsx` | lista/tabela | trabalho | B | todos | sim | sim | reprovada |
| 82 | `/novidades` | `NoveltiesPage.tsx` | catálogo | trabalho | B | todos | sim | sim | reprovada |
| 83 | `/orcamentos/dashboard` | `QuotesDashboardPage.tsx` | painel | trabalho | B | todos | sim | NÃO VERIFICADO VISUALMENTE | reprovada |
| 84 | `/orcamentos/historico-aprovacoes` | `quotes/QuoteApprovalHistoryPage.tsx` | lista/tabela | trabalho | B | todos | sim | sim | reprovada |
| 85 | `/orcamentos/templates` | `QuoteTemplatesPage.tsx` | lista/tabela | trabalho | B | todos | sim | sim | reprovada |
| 86 | `/pedidos/:id/auditoria` | `OrderAuditPage.tsx` | detalhe | trabalho | B | todos | sim | sim | reprovada |
| 87 | `/perfil` | `MeuPerfilPage.tsx` | configuração | trabalho | B | todos | sim | sim | reprovada |
| 88 | `/public/colecao/:token` | `PublicCollectionPage.tsx` | detalhe | vitrine | B | público | sim | sim | reprovada |
| 89 | `/public/comparativo/:token` | `PublicComparisonPage.tsx` | detalhe | vitrine | B | público | sim | sim | reprovada |
| 90 | `/public/dossie/:token` | `PublicDossierPage.tsx` | detalhe | vitrine | B | público | sim | sim | reprovada |
| 91 | `/public/favoritos/:token` | `PublicFavoriteListPage.tsx` | detalhe | vitrine | B | público | sim | sim | reprovada |
| 92 | `/public/kit/:token` | `PublicKitViewPage.tsx` | detalhe | vitrine | B | público | sim | sim | reprovada |
| 93 | `/public/orcamento/:token/aprovacao` | `QuoteApprovalPage.tsx` | formulário | vitrine | B | público | sim | sim | reprovada |
| 94 | `/relatorios/sicoob` | `sicoob/reports/SicoobReportsPage.tsx` | painel | trabalho | B | comprador_singular, gestor_compras, supervisor, dev | sim | sim | reprovada |
| 95 | `/reposicao` | `ReplenishmentsPage.tsx` | catálogo | trabalho | B | todos | sim | sim | reprovada |
| 96 | `/reset-password` | `ResetPassword.tsx` | formulário | vitrine | B | público | sim | sim | reprovada |
| 97 | `/rota-inexistente` | `NotFound.tsx` | redirecionamento | trabalho | B | público | sim | sim | aprovada |
| 98 | `/seguranca` | `MinhaSegurancaPage.tsx` | configuração | trabalho | B | todos | sim | sim | reprovada |
| 99 | `/sicoob/logistica` | `sicoob/LogisticsReportPage.tsx` | lista/tabela | trabalho | B | comprador_singular, gestor_compras, supervisor, dev | sim | NÃO VERIFICADO VISUALMENTE | reprovada |
| 100 | `/simulador` | `SimuladorWizard.tsx` | formulário | trabalho | B | todos | sim | sim | reprovada |
| 101 | `/simulador-personalizacao` | `PersonalizationSimulator.tsx` | formulário | trabalho | B | todos | sim | sim | reprovada |
| 102 | `/simulador-precos` | `PriceSimulatorPage.tsx` | formulário | trabalho | B | todos | sim | sim | reprovada |
| 103 | `/sso/callback` | `SSOCallbackPage.tsx` | redirecionamento | vitrine | B | público | sim | sim | reprovada |
| 104 | `/tendencias` | `TrendsPage.tsx` | painel | trabalho | B | todos | sim | sim | reprovada |
| 105 | `/verificacao/:id` | `VerificationPage.tsx` | detalhe | vitrine | B | público | sim | sim | reprovada |
| 106 | `/admin/auditoria` | `admin/AdminAuditPage.tsx` | lista/tabela | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 107 | `/admin/auditoria-propriedade` | `admin/OwnershipAuditAdminPage.tsx` | lista/tabela | trabalho | C | dev | sim | sim | reprovada |
| 108 | `/admin/auditoria/enterprise` | `admin/AuditEnterprisePage.tsx` | painel | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 109 | `/admin/auditoria/evidencias` | `admin/AuditEvidenceDashboard.tsx` | lista/tabela | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 110 | `/admin/business` | `admin/AdminBusinessDashboardPage.tsx` | painel | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 111 | `/admin/cadastros` | `admin/AdminCadastrosPage.tsx` | lista/tabela | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 112 | `/admin/cadastros/produtos/:id` | `admin/AdminProductFormPage.tsx` | formulário | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 113 | `/admin/cadastros/produtos/novo` | `ProductRegistrationPage.tsx` | formulário | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 114 | `/admin/campanhas` | `admin/AdminCampanhasPage.tsx` | lista/tabela | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 115 | `/admin/categories` | `admin/AdminCategoriesPage.tsx` | lista/tabela | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 116 | `/admin/centrais` | `admin/AdminCentraisPage.tsx` | lista/tabela | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 117 | `/admin/cms` | `admin/AdminCMSPage.tsx` | configuração | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 118 | `/admin/conexoes` | `admin/AdminConexoesPage.tsx` | configuração | trabalho | C | dev | sim | sim | reprovada |
| 119 | `/admin/conexoes/status` | `admin/AdminConexoesPage.tsx` | configuração | trabalho | C | dev | sim | sim | reprovada |
| 120 | `/admin/consumo-ia` | `admin/AdminAiUsagePage.tsx` | painel | trabalho | C | dev | sim | sim | reprovada |
| 121 | `/admin/cooperativas` | `admin/AdminCooperativasPage.tsx` | lista/tabela | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 122 | `/admin/design-system/colors` | `admin/ColorDocumentationPage.tsx` | vitrine | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 123 | `/admin/estrutura-legada` | `admin/AdminEstruturaLegadaPage.tsx` | lista/tabela | trabalho | C | supervisor, dev | sim | NÃO VERIFICADO VISUALMENTE | reprovada |
| 124 | `/admin/evidencia-aceite` | `admin/AdminEvidenciaAprovacaoPage.tsx` | formulário | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 125 | `/admin/external-db` | `admin/AdminExternalDbPage.tsx` | lista/tabela | trabalho | C | dev | sim | sim | reprovada |
| 126 | `/admin/kit-templates` | `admin/KitTemplatesAdminPage.tsx` | lista/tabela | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 127 | `/admin/kit-templates/metricas` | `admin/KitTemplatesMetricsPage.tsx` | painel | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 128 | `/admin/limites-desconto` | `admin/SellerDiscountLimitsAdminPage.tsx` | configuração | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 129 | `/admin/login-attempts` | `admin/AdminLoginAttemptsPage.tsx` | lista/tabela | trabalho | C | dev | sim | sim | reprovada |
| 130 | `/admin/newsletter` | `admin/AdminNewsletterPage.tsx` | lista/tabela | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 131 | `/admin/notificacoes` | `admin/AdminNotificacoesPage.tsx` | painel | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 132 | `/admin/pas` | `admin/AdminPAsPage.tsx` | lista/tabela | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 133 | `/admin/performance` | `admin/AdminPerformancePage.tsx` | painel | trabalho | C | dev | sim | sim | reprovada |
| 134 | `/admin/permissoes` | `PermissionsPage.tsx` | lista/tabela | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 135 | `/admin/prompts-ia` | `admin/AdminPromptsIAPage.tsx` | configuração | trabalho | C | dev | sim | sim | reprovada |
| 136 | `/admin/qa/laboratorio` | `QAPage.tsx` | painel | trabalho | C | dev | sim | sim | aprovada |
| 137 | `/admin/qa/preflight` | `admin/qa/PreflightPage.tsx` | painel | trabalho | C | dev | sim | sim | reprovada |
| 138 | `/admin/qa/release-evidences` | `admin/qa/ReleaseEvidencesPage.tsx` | lista/tabela | trabalho | C | dev | sim | sim | reprovada |
| 139 | `/admin/qa/run/:id` | `admin/qa/QARunDetailPage.tsx` | detalhe | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 140 | `/admin/qualidade-catalogo` | `admin/AdminQualidadeCatalogoPage.tsx` | painel | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 141 | `/admin/qualidade/suites` | `admin/AdminTestSuitesPage.tsx` | lista/tabela | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 142 | `/admin/rate-limit` | `RateLimitDashboardPage.tsx` | painel | trabalho | C | dev | sim | sim | aprovada |
| 143 | `/admin/rbac-rotas` | `admin/AdminRbacRoutesPage.tsx` | lista/tabela | trabalho | C | dev | sim | sim | reprovada |
| 144 | `/admin/recomendacoes-ramo` | `admin/AdminRecomendacoesRamoPage.tsx` | configuração | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 145 | `/admin/rls-denials` | `admin/RlsDenialsAdminPage.tsx` | lista/tabela | trabalho | C | dev | sim | sim | reprovada |
| 146 | `/admin/role-permissoes` | `RolePermissionsPage.tsx` | configuração | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 147 | `/admin/roles` | `RolesPage.tsx` | lista/tabela | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 148 | `/admin/saude-testes` | `TestDashboard.tsx` | painel | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 149 | `/admin/seguranca` | `admin/AdminSegurancaPage.tsx` | painel | trabalho | C | dev | sim | sim | reprovada |
| 150 | `/admin/seguranca-acesso` | `admin/AdminSegurancaAcessoPage.tsx` | painel | trabalho | C | dev | sim | sim | reprovada |
| 151 | `/admin/seguranca/chaves` | `admin/AdminSegurancaChavesPage.tsx` | configuração | trabalho | C | dev | sim | sim | reprovada |
| 152 | `/admin/seguranca/migracao-papeis` | `admin/AdminMigracaoPapeisPage.tsx` | configuração | trabalho | C | dev | sim | sim | reprovada |
| 153 | `/admin/seguranca/rls` | `admin/RLSAuditPage.tsx` | painel | trabalho | C | dev | sim | sim | reprovada |
| 154 | `/admin/sicoob` | `admin/sicoob/SicoobManagementPage.tsx` | configuração | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 155 | `/admin/sicoob/notificacoes` | `admin/sicoob/SicoobApprovalReconciliationPage.tsx` | lista/tabela | trabalho | C | supervisor, dev | sim | NÃO VERIFICADO VISUALMENTE | reprovada |
| 156 | `/admin/singulares` | `admin/AdminSingularesPage.tsx` | lista/tabela | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 157 | `/admin/telemetria` | `admin/AdminTelemetriaPage.tsx` | painel | trabalho | C | dev | sim | sim | reprovada |
| 158 | `/admin/usuarios/promover` | `admin/AdminPromoverUsuarioPage.tsx` | formulário | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 159 | `/admin/validade-precos` | `admin/PriceFreshnessSettings.tsx` | configuração | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 160 | `/admin/verbas` | `admin/AdminVerbasPage.tsx` | lista/tabela | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 161 | `/admin/video-variantes` | `admin/AdminVideoVariantsPage.tsx` | lista/tabela | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 162 | `/admin/workflows` | `admin/AdminWorkflowsPage.tsx` | configuração | trabalho | C | dev | sim | sim | reprovada |
| 163 | `/dev/challenge-examples` | `admin/DevChallengeExamplesPage.tsx` | vitrine | trabalho | C | supervisor, dev | sim | sim | reprovada |
| 164 | `/external-db-test` | `ExternalDatabaseTest.tsx` | painel | trabalho | C | dev | sim | sim | reprovada |
| 165 | `/sicoob/qa/preflight` | `admin/qa/PreflightPage.tsx` | painel | trabalho | C | dev | sim | sim | reprovada |
| 166 | `/status` | `SystemStatusPage.tsx` | painel | trabalho | C | dev | sim | sim | reprovada |

## Todo componente compartilhado

src/components/shared não existe. "Importadores" conta arquivos de src/ fora de testes, resolvendo reexportações. A pasta tests/ não entra na conta.

| Arquivo | Linhas | Importadores | Situação |
|---|---|---|---|
| ui/DataCard.tsx | 208 | 0 | sem uso · B197 |
| ui/EmptyState.tsx | 248 | 8 | B190, B176, B413 |
| ui/FocusTrap.tsx | 289 | 0 | sem uso · B481 |
| ui/FormSection.tsx | 138 | 4 | — |
| ui/KpiCard.tsx | 113 | 5 | B197 |
| ui/LoadingButton.tsx | 134 | 0 | sem uso · E094 |
| ui/LoadingOverlay.tsx | 141 | 0 | sem uso · B414 |
| ui/LoadingScreen.tsx | 32 | 0 | sem uso · B177 |
| ui/LoadingState.tsx | 186 | 0 | sem uso · B414 |
| ui/RoleBadge.tsx | 34 | 4 | — |
| ui/Sparkline.tsx | 35 | 0 | sem uso · B481 |
| ui/StatCard.tsx | 167 | 1 | B197 |
| ui/StatusBadge.tsx | 164 | 0 | sem uso · E087 |
| ui/UrgencyBadge.tsx | 98 | 0 | sem uso · B481 |
| ui/accordion.tsx | 53 | 11 | — |
| ui/alert-dialog.tsx | 105 | 37 | E089, B170, B173 |
| ui/alert.tsx | 44 | 54 | — |
| ui/aspect-ratio.tsx | 6 | 1 | — |
| ui/avatar.tsx | 39 | 8 | — |
| ui/badge.tsx | 42 | 560 | B168, E086 |
| ui/breadcrumb.tsx | 91 | 1 | — |
| ui/button.tsx | 71 | 705 | E082, B189, B166, E094 |
| ui/calendar.tsx | 59 | 10 | — |
| ui/card.tsx | 52 | 439 | E079, B191, B205 |
| ui/carousel.tsx | 225 | 0 | sem uso · B481 |
| ui/chart.tsx | 295 | 1 | — |
| ui/checkbox.tsx | 27 | 30 | — |
| ui/collapsible.tsx | 10 | 26 | — |
| ui/command.tsx | 136 | 9 | — |
| ui/dialog.tsx | 142 | 157 | E089, B170, B171, B196, B173 |
| ui/drawer.tsx | 88 | 1 | — |
| ui/dropdown-menu.tsx | 180 | 39 | — |
| ui/form.tsx | 130 | 3 | — |
| ui/hover-card.tsx | 28 | 3 | — |
| ui/index.ts | 65 | 0 | sem uso · B481 |
| ui/input-otp.tsx | 67 | 0 | sem uso · B481 |
| ui/input.tsx | 32 | 301 | E082, B167, E146 |
| ui/label.tsx | 18 | 176 | — |
| ui/pagination.tsx | 82 | 0 | sem uso · B198 |
| ui/popover.tsx | 43 | 42 | — |
| ui/progress.tsx | 28 | 27 | B479 |
| ui/radio-group.tsx | 37 | 5 | — |
| ui/scroll-area.tsx | 47 | 94 | — |
| ui/select.tsx | 166 | 158 | B167 |
| ui/separator.tsx | 21 | 42 | — |
| ui/sheet.tsx | 108 | 21 | B170, B171, B172, B173 |
| ui/sidebar.tsx | 649 | 3 | — |
| ui/skeleton.tsx | 24 | 187 | B175 |
| ui/slider.tsx | 24 | 15 | — |
| ui/sonner.tsx | 32 | 2 | — |
| ui/switch.tsx | 28 | 66 | B478 |
| ui/table.tsx | 73 | 89 | E084, E085 |
| ui/tabs.tsx | 63 | 55 | B174 |
| ui/textarea.tsx | 31 | 77 | B167, E146 |
| ui/toast.tsx | 115 | 2 | E090 |
| ui/toaster.tsx | 43 | 2 | E090 |
| ui/toggle-group.tsx | 50 | 2 | — |
| ui/toggle.tsx | 38 | 2 | — |
| ui/tooltip.tsx | 33 | 149 | — |
| common/BackButton.tsx | 144 | 8 | B424, E141 |
| common/BulkActionsBar.tsx | 94 | 1 | B208 |
| common/BulkSelectionBar.tsx | 92 | 1 | B208 |
| common/ConfirmDialog.tsx | 268 | 8 | B209, B480 |
| common/ContextualSkeleton.tsx | 252 | 1 | — |
| common/EnhancedSpotlight.tsx | 396 | 1 | — |
| common/ErrorBoundary.tsx | 157 | 1 | — |
| common/FeatureDisabledPage.tsx | 33 | 1 | — |
| common/FloatingBackButton.tsx | 51 | 1 | E091 |
| common/GlassElements.tsx | 216 | 0 | sem uso · B481 |
| common/GlobalConfirmDialog.tsx | 76 | 1 | — |
| common/GlobalMotionOverlay.tsx | 18 | 1 | — |
| common/ImageWithFallback.tsx | 120 | 0 | sem uso · B481 |
| common/IntelligenceBadges.tsx | 191 | 1 | — |
| common/MicroInteractions.tsx | 255 | 1 | — |
| common/NavigationHistoryMenu.tsx | 64 | 1 | — |
| common/OptimizedImage.tsx | 166 | 1 | — |
| common/PersistentBreadcrumbs.tsx | 220 | 2 | E091, E141 |
| common/PrivateStorageImage.tsx | 57 | 8 | — |
| common/RouteLoadingBar.tsx | 48 | 1 | — |
| common/RouteScrollReset.tsx | 63 | 1 | — |
| common/ScopeBadge.tsx | 26 | 2 | — |
| common/ScrollProgress.tsx | 161 | 1 | — |
| common/SelectionCheckbox.tsx | 103 | 12 | — |
| common/SkipToContent.tsx | 68 | 1 | — |
| common/SocialProof.tsx | 468 | 1 | — |
| common/StatusTimeline.tsx | 280 | 0 | sem uso · B481 |
| common/UnsavedChangesDialog.tsx | 45 | 3 | B480 |
| common/WeeklyActivityHeatmap.tsx | 72 | 2 | — |
| common/spotlight/SpotlightItems.ts | 70 | 1 | — |
| layout/AdminRoute.tsx | 109 | 1 | B177 |
| layout/AuthenticatedShell.tsx | 44 | 1 | — |
| layout/CooperativeIdentityBadge.tsx | 48 | 1 | — |
| layout/DevRoute.tsx | 204 | 1 | B177 |
| layout/Header.tsx | 152 | 1 | E090, E091 |
| layout/LayoutComponents.tsx | 283 | 0 | sem uso · B481 |
| layout/MainLayout.tsx | 330 | 1 | E091 |
| layout/MfaGate.tsx | 58 | 2 | B177 |
| layout/PageHeader.tsx | 78 | 0 | sem uso · E081 |
| layout/PanelComponents.tsx | 267 | 0 | sem uso · B481 |
| layout/PermissionsError.tsx | 19 | 3 | — |
| layout/ProtectedRoute.tsx | 76 | 1 | B177 |
| layout/SicoobRoute.tsx | 47 | 1 | — |
| layout/SidebarReorganized.tsx | 881 | 1 | — |
| layout/SkeletonLoaders.tsx | 341 | 1 | B175 |
| layout/index.ts | 30 | 0 | sem uso · B481 |
| layout/sidebar/RestrictedRouteNotice.tsx | 111 | 1 | — |
| layout/sidebar/SidebarBrandHeader.tsx | 49 | 1 | — |
| layout/sidebar/SidebarFooterHealth.tsx | 155 | 1 | — |
| layout/sidebar/SidebarNavGroup.tsx | 371 | 1 | — |

Fora dessas pastas, mas compartilhados: navigation/Breadcrumbs (1, só pelo PageHeader sem uso), navigation/DynamicBreadcrumbs (0), loading/LoadingOverlay (0), loading/SkeletonShimmer (0), components/LoadingScreen (0), errors/EnhancedErrorBoundary (1, main.tsx; papel diferente do common/ErrorBoundary usado em App.tsx, por isso não é duplicata).

---

# 7. Fora de escopo

Encontrado no caminho, sem virar etapa: é regra de negócio, dado, acesso ou infraestrutura.

**Defeitos de função que o dono deve conhecer**

- Marcar favorito na Loja acende o coração e **nada é gravado** (`src/pages/sicoob/StorePage.tsx`). Registrado como B014.
- A busca do celular não acha produto, só telas e comandos. Registrado como B021.
- O painel de desempenho do dev mostra números fixos no código (`src/components/admin/telemetry/WebVitalsPanel.tsx`).

**Regra de acesso e fluxo**

1. **Botão que leva a "acesso negado" para o PA.** "Extrato Detalhado de Verba" (`src/pages/sicoob/PADashboardPage.tsx:250`) abre `/relatorios/sicoob`, que não aceita `gerente_pa` nem `comprador_pac` (`src/lib/access/role-policy.ts:51`).
2. **O mesmo para o comprador da Singular.** "Gestão de Verbas" (`src/pages/sicoob/GestorDashboardPage.tsx:280`) abre `/gestor/verbas`, liberada só para dev, supervisor e gestor_compras (`src/lib/access/role-policy.ts:44`).
3. **Agente que converte orçamento cai em tela proibida.** A conversão leva a `/sicoob/pedidos/:id` (`src/components/quotes/QuoteConvertToOrder.tsx:31`), rota que não inclui o agente (`src/lib/access/role-policy.ts:55`). O botão não confere papel; se o servidor barra a conversão antes, não foi verificado.
4. **Dois módulos de pedido.** Converter leva a `/sicoob/pedidos/:id`, mas o aviso do orçamento convertido leva a `/pedidos/:id` (`src/components/quotes/ConvertedQuoteNotice.tsx:40`).

Os itens 1 a 3 foram deduzidos do código; não entrei com cada papel para confirmar.

**Percurso**

- A assinatura da janela de rejeição é só um clique que acende a caixa; não confere credencial. É regra de segurança, não visual.
- O que a pessoa sem alçada pode ou não decidir vem do banco; aqui só se pede que a tela explique.

**Componentes**

- src/hooks/useQuoteHistory.ts:153 e src/utils/excelExport.ts:231 têm nomes de situação próprios, mas gravam histórico no banco e geram planilha: mudar altera dado gravado e arquivo exportado.
- Nomes e transições de situação do pedido (fluxo) e textos legais das telas públicas.
- Folha de aprovação para impressão (MockupApprovalTemplate) e PDF de proposta: tabelas e estilos inline são exigência da geração do documento.
- Botões flutuantes "Diagnóstico" e "API Inspector": só aparecem para o perfil dev.

**Cor**

- Cor da central vinda do banco (`primary_color`) e seletores de cor do CMS: dado de negócio.
- Tabela Pantone, cores de produto e de fornecedor: representam cor física.
- Os outros presets de tema: só o `corporate` foi medido. As mudanças em `buildPreset` (muted-foreground e input) também os afetam e pedem conferência.
- Simulação do resultado do Google no CMS e ícones de WhatsApp e Slack: cores de terceiros.

**Fontes e forma**

- Endereços /loja-demo e /demonstracao respondem 404 no perfil capturado: é configuração de acesso, não aparência; aqui só entra o tamanho do "404".
- Regras de negócio, banco, permissões e funções do servidor: nada foi avaliado.
- Cor em si (tokens, contraste de selos): só entram as duas regras globais que afetam texto e foco; o resto é do tema de cores.

**Estados**

- `src/hooks/useRBAC.tsx:99`: falha ao ler permissões devolve lista vazia; quem não é dev perde acesso a itens sem aviso. É regra de acesso, não design.
- `src/hooks/useCommercialIntelligence.ts:541`: ignora erro e pode mostrar número errado; muda dado, não aparência.
- `src/hooks/useSellerCarts.ts:162`: adicionar item lê e depois grava; dois cliques podem perder quantidade.

**Acessibilidade**

- Código sem uso com problemas de acessibilidade: `search/GlobalSearch.tsx`, `navigation/DynamicBreadcrumbs.tsx`, o painel lateral de `PanelComponents`, `ui/carousel.tsx`, `ui/pagination.tsx` e o segundo `SkipToContent` em AccessibilityProvider. Decidir sobre apagar é outra tarefa.
- `/pedidos` e `/sicoob/pedidos` são duas listas de pedido diferentes. Unir as duas é decisão de produto.
- Selos "Diagnóstico" e "API Inspector": só existem no perfil dev.
- `/clientes/:id` mostrou "undefined" no nome. Provável dado falso incompleto; não confirmado com dado real.

**Textos**

- Textos que vêm do banco (nome de categoria, motivo, observação) e das edge functions, inclusive a mensagem de erro que elas devolvem.
- E-mails e notificações montados no servidor.
- Códigos internos (rejected, comprador_singular) e nomes de rota: só o rótulo muda.
- Conteúdo jurídico da proposta: aqui só a acentuação.

---

# 8. Não verificado

- **7 telas NÃO VERIFICADAS VISUALMENTE:** `/admin/sicoob/notificacoes`, `/admin/estrutura-legada`, `/orcamentos/dashboard`, `/loja-demo`, `/demonstracao`, `/gestor/campanhas`, `/sicoob/logistica`.
- Tela de erro real das buscas: conferida no código, não em foto.
- Comportamento com dados reais de produção e com cada papel em todas as telas.
- Celular físico, zoom de 200% e leitor de tela real.
- **Etapas ensaiadas:** 73 das 150 foram aplicadas em cópias descartáveis do código, uma a uma, com o aceite rodado depois. Typecheck, testes ligados aos arquivos e build passaram; a suíte inteira e os testes de navegador não rodaram. As outras 77 tiveram evidência e critério de aceite conferidos, mas não foram aplicadas. No aplicativo de verdade nada foi alterado.

**Percurso**

- `/admin/telemetria` (tela de erro com o servidor falso); "Receber" e "Confirmar despacho" em `/gestor/agregados`; janela de aprovação de desconto do editor; "Alterar Role" na linha do usuário; envio real do comprovante; assinatura final da proposta pública; resultado da busca digitada a 1366 px (a tela caiu com o servidor falso: não confirmado se acontece com dados reais); arrastar cartão no quadro.

**Cor**

- Medida de contraste no escuro em 375 e 1920 px (as fotos do escuro são de 1366 px).
- `/loja-demo` e `/demonstracao`: a rota só existe com `__ENABLE_DEMO_PAGES__`; neste build deu 404. Os achados vêm do código.
- Os valores propostos foram calculados e aplicados só em cópia descartável do código (ensaio das etapas E059 a E079, 44 telas); não foram vistos no site publicado.
- Hover, foco e menus abertos: só cálculo.

**Fontes e forma**

- Peso e tempo das fontes em rede real: a sonda rodou em build local.
- Zoom automático no iPhone: conhecido abaixo de 16 px, não reproduzido em aparelho.
- 6 das 48 telas da medição de recuo não carregaram a tempo.

**Acessibilidade**

- Leitor de tela de verdade (NVDA, VoiceOver, TalkBack): só a árvore de acessibilidade do Chromium.
- Navegação por teclado no tema escuro: só em /pedidos.
- Acessibilidade em 1920 px.
- Perfis diferentes de `dev`: o menu de PA, gestor e vendedor tem menos itens e a contagem de ativos pode mudar.
- 9 telas sem conteúdo real por causa do dado falso (marcadas "artefato do ambiente" na tabela).
- Volta com filtro em /favoritos e /orcamentos/kanban: o teste não encontrou o campo a tempo; o achado se apoia no código.
- Volta à posição de rolagem: existe no código (useScrollRestoration), não medida.
- Sobreposição das áreas de toque maiores (B182) em listas densas: conferir na hora da mudança.

**Textos**

- Fotos de Novo Orçamento, análise de cliente e consolidação: a foto a 1366 px saiu no carregamento ou vazia; os achados dessas telas se apoiam no código.
- 28 dos 112 itens de menu abrem página sem h1 na foto (ou sem foto) e não entraram na comparação de nomes.
- Abertura dos CSV no Excel em português.
- Leitura por leitor de tela real.

**Pesquisa**

- Telas reais logadas de SAP, Shopify Admin e Amazon Business: só documentação e código público.
- Coupa: não consultado.
- Medidas dos componentes atuais do Shopify (Web Components).
- Altura renderizada da linha do Polaris: 32 é soma de respiro e altura de texto; cabeçalho não foi somado.
- Página "Page Header" da SAP abriu sem o conteúdo; a regra de cabeçalho veio da página de objeto.
- Raio, sombra, movimento e largura máxima: fora desta pesquisa.
