# Frontend núcleo — funcionalidades planejadas e não executadas (fatia FE)

> Repositório `Brindes_Sicoob_V2`, HEAD `dc08200` (main, 08/10/2026). Levantamento feito em 11/10/2026, somente leitura.
> Escopo: `src/App.tsx`, `src/main.tsx`, `src/AuthEntry.tsx`, `src/routes/**`, `src/pages/**` (exceto `admin/` e `sicoob/`), `src/components/**` (exceto admin, sicoob, bi, intelligence, magic-up, mockup, expert, voice, dashboard, security, settings, notifications, dev, product-registration, replenishments, inventory), `src/hooks/**` (exceto bi, voice, sicoob), `src/lib/**` (exceto bi), `src/services/**` (exceto sicoob), `src/stores`, `src/contexts`, `src/utils`, `src/types`, `src/integrations`, `src/constants`, `src/data`, `index.html`, `public/manifest.json` (e `public/sw.js`, por ser parte do PWA).
> Quando um achado toca arquivo de outra fatia (ex.: página admin, edge function), ele aparece aqui só pelo lado do roteamento, da navegação ou do consumo no frontend núcleo.

> **Status canônico: `indice-lacunas.csv`.** Este anexo preserva o texto do levantamento de 11/10/2026 (HEAD `dc08200`).
> Os `- Status:` abaixo são históricos e a contagem por status deste Resumo está congelada naquela data. Divergência
> entre o texto daqui e o CSV é esperada e não indica pendência nova. A reconciliação item a item, com data e
> evidência de cada divergência, está em [RECONCILIACAO-STATUS.md](./RECONCILIACAO-STATUS.md).

## Resumo

**Total: 80 itens.**

| Status | Qtde |
|---|---:|
| PARCIAL | 23 |
| STUB/MOCK | 20 |
| ORFA | 30 |
| NAO_INICIADA | 4 |
| BLOQUEADA_EXTERNA | 3 |

Números de apoio:
- 126 rotas declaradas em `src/App.tsx` + `src/routes/config/*.ts`.
- 1.900 arquivos TS/TSX em `src/`. 365 deles não são alcançáveis a partir de `src/main.tsx` (grafo de imports com granularidade por nome em barrels e em `import()` dinâmico). **205 desses estão nesta fatia** (lista no apêndice).
- 18 links internos apontam para rotas inexistentes. 11 estão nesta fatia.
- 35 rotas não têm nenhum ponto de entrada na navegação: sidebar, header, palette, mobile nav ou links de página.

### Os 10 achados mais graves

1. **FE-001 (P0)**: `/orcamentos/:id` abre uma página reduzida, sem itens, PDF, link de aprovação, WhatsApp ou edição. A página completa (`QuoteViewPage`) só existe em `/orcamentos/:id/visualizar`, e nenhum link leva até ela. O Kanban e a lista mandam o usuário "gerar e assinar o PDF no detalhe", onde essa função não existe.
2. **FE-020 (P1)**: os filtros Técnica de gravação, Destaques, Novidades, Com personalização, Tags e Tamanhos aparecem e são contados como ativos, mas não filtram nada em `/filtros`. Em `/` também são ignorados Público-alvo, Datas, Endomarketing, Ramo/Segmento e Kit.
3. **FE-086 (P1)**: os e-mails transacionais não existem. A Edge Function responde 501 ("ainda não está implementado"). O aviso de mudança de status de pedido falha em silêncio, e os eventos de orçamento enviado/aprovado/recusado nunca são disparados.
4. **FE-140 (P1)**: a página Tendências abre em "MODO DEMO" para todos os usuários, com dados fictícios. O modo só desliga com `?demo=0`.
5. **FE-030 (P1)**: a página de produto mostra selos como "Best-Seller", "Emergente" e "Últimas Unidades" gerados por dados mock sempre que as materialized views não têm dados.
6. **FE-130 (P1)**: o "assistente IA" do Gerador de Mockup ("Matheus") devolve frases aleatórias com `setTimeout`. O componente de chat real (`AIChat`, ligado ao `expert-chat`) está órfão.
7. **FE-002 / FE-003 (P1)**: links visíveis caem em 404. O selo "Monte seu Kit", que aparece em todo card de produto, leva a `/kit-builder`. O botão "Explorar Catálogo" e a palette levam a `/catalogo`.
8. **FE-060 / FE-087 (P1)**: os fluxos Coleção → Orçamento, Simulador de Preços → Orçamento e Tendências → Orçamento abrem o construtor vazio, porque o `state` e o `?produto=` enviados não são lidos.
9. **FE-012 / FE-010 (P1)**: depois do login, admin/supervisor vai para `/admin/telemetria`, que é rota exclusiva de dev, e cai em "acesso negado". A sidebar mostra itens Sicoob que levam a 403 conforme o papel e esconde o "Painel Gestor" do gestor de compras.
10. **FE-110 (P1)**: salvar um kit completo grava `status: 'complete'`, valor que o trigger do banco rejeita (aceita só `draft`, `ready`, `shared`, `archived`). O ciclo pronto/compartilhado/arquivado nunca é produzido.

Merecem atenção logo em seguida: FE-095 e FE-100 (KPIs inventados nas telas Gestão de Compras e Clientes) e FE-015 (o link de compartilhamento de carrinho gera 404).

---

## Itens

### 1. Rotas e navegação

#### FE-001  Detalhe do orçamento reduzido; página completa sem acesso
- Status: PARCIAL
- Origem: `src/routes/config/quotes.ts:37-48` (`/orcamentos/:id` → `QuoteDetailPage`; `/orcamentos/:id/visualizar` → `QuoteViewPage`). `docs/ROUTES.md` documenta `/orcamentos/:id` → `QuoteViewPage`. README.md:198-202 descreve aprovação por link público e PDF profissional.
- Evidência no código:
  - `src/pages/QuoteDetailPage.tsx:118-140` renderiza só cabeçalho, banners de aprovação e abas Histórico/Comentários/Versões. Não há lista de itens, PDF, link de aprovação, WhatsApp, edição, duplicação nem modo apresentação. O total aparece como `toFixed(2)` cru (`:52`).
  - `src/pages/QuoteViewPage.tsx:91` (`PdfGenerationDialog`) e `:147` (`QuoteApprovalLinkCard`) são o único lugar onde PDF e link de aprovação existem.
  - Nenhum `navigate`/`Link` para `/visualizar` em `src/`. 14 navegações vão para `/orcamentos/${id}` (ex.: `src/components/quotes/QuotesConfigurableList.tsx:230,243`, `QuoteKanbanBoard.tsx:126`).
  - `src/components/quotes/QuoteKanbanBoard.tsx:190` mostra o toast "A aprovação final exige o PDF assinado no detalhe do orçamento". `src/pages/QuotesListPage.tsx:143` mostra "Gere e assine o PDF no detalhe do orçamento" e navega para a página que não tem PDF.
- O que falta: decidir uma página canônica. Ou `/orcamentos/:id` passa a montar `QuoteViewPage`, ou os recursos são incorporados à `QuoteDetailPage`. Também é preciso mostrar os itens no detalhe e corrigir as mensagens.
- Impacto no negócio: o vendedor não consegue gerar, enviar nem assinar a proposta pelo caminho normal da tela, e o fluxo de venda trava.
- Esforço: P (apontar rota/link) a M (unificar páginas)
- Prioridade: P0

#### FE-002  "Monte seu Kit" leva a rota inexistente `/kit-builder`
- Status: PARCIAL
- Origem: `src/components/products/ProductCategoryBadges.tsx:77`
- Evidência no código: `navigate(\`/kit-builder?product=${productId}\`)`. A rota real é `/montar-kit` (`src/routes/config/tools.ts:21-24`), e o construtor já lê `?product=` (`src/pages/KitBuilderPage.tsx:146`). O componente aparece em `ProductCard.tsx:16`, `ProductQuickView.tsx:14` e `product-detail/ProductDetailHeroSections.tsx:4`. Qualquer outro caminho cai no `NotFound` (`src/App.tsx:95`).
- O que falta: trocar para `/montar-kit?product=`.
- Impacto no negócio: o atalho de venda cruzada mais visível do catálogo leva a uma página de erro.
- Esforço: P
- Prioridade: P1

#### FE-003  Links para `/catalogo` (rota inexistente)
- Status: PARCIAL
- Origem: `src/pages/OrdersPage.tsx:256` (botão "Explorar Catálogo" no estado vazio de `/pedidos`) e `src/components/command/commandActions.tsx:100` (item "Catálogo de Produtos" da palette ⌘K).
- Evidência no código: não há rota `/catalogo` (o catálogo está em `/`, `/produtos` e `/filtros`). Há mais 7 ocorrências fora da fatia: `components/intelligence/HotSearchesCard.tsx:138`, `UnmetDemandCard.tsx:122`, `components/sicoob/orders/AIOrderPredictor.tsx:82`, `pages/sicoob/PADashboardPage.tsx:48`, `pages/sicoob/orders/OrdersKanbanPage.tsx:408`, `pages/sicoob/orders/OrdersPage.tsx:256`, `SellerPanelPage.tsx:66`. Algumas usam `?busca=`, que também não é lido.
- O que falta: criar um redirect `/catalogo` → `/filtros` (mapeando `busca` → `search`) ou corrigir os links.
- Impacto no negócio: o usuário que quer voltar a comprar cai em página de erro.
- Esforço: P
- Prioridade: P1

#### FE-004  Itens da sidebar sem rota
- Status: ORFA
- Origem: `src/components/layout/SidebarReorganized.tsx:227` (Newsletter `/admin/newsletter`), `:228` (Campanhas `/admin/campanhas`), `:250` (Evidências QA `/admin/qa/release-evidences`), `:253` (Auditoria RLS `/admin/seguranca/rls`).
- Evidência no código: as páginas existem, mas não estão roteadas: `src/pages/admin/AdminNewsletterPage.tsx`, `AdminCampanhasPage.tsx`, `qa/ReleaseEvidencesPage.tsx`, `RLSAuditPage.tsx`. Nenhuma aparece em `src/routes/config/*.ts` nem em `App.tsx`.
- O que falta: registrar as rotas (com o guard correto) ou remover os itens do menu.
- Impacto no negócio: Marketing (newsletter/campanhas) e as evidências de QA aparecem no menu e dão 404.
- Esforço: P
- Prioridade: P2

#### FE-005  `/admin/cadastros` aponta para a página errada; submenu e "novo produto" quebrados
- Status: ORFA
- Origem: `src/routes/config/admin.ts:21-24` (`/admin/cadastros` → `ProductRegistrationPage`); sidebar `SidebarReorganized.tsx:200-208` (submenus `?tab=products`, `?tab=suppliers`, `?tab=personalizacao`).
- Evidência no código:
  - `src/pages/ProductRegistrationPage.tsx:20-36` tem só as abas "Individual" e "Importação em massa" e ignora `?tab=`.
  - A página com as abas que a sidebar pede (`src/pages/admin/AdminCadastrosPage.tsx:56-84`: produtos, fornecedores, personalização via `EngravingRegistrationContent` de `src/pages/EngravingRegistrationPage.tsx`) não tem rota.
  - `components/admin/products/useProductsManager.ts:316-317` navega para `/admin/cadastros/produto/novo` e `/admin/cadastros/produto/:id`, rotas que não existem (`AdminProductFormPage` também não está roteada). `docs/ROUTES.md` documenta essas rotas.
- O que falta: rotear `AdminCadastrosPage` e `AdminProductFormPage`, ou ajustar o menu.
- Impacto no negócio: a gestão de fornecedores, de técnicas de gravação e a edição de produto ficam fora de alcance para o admin.
- Esforço: P
- Prioridade: P1

#### FE-006  "Estrutura SICOOB" sem páginas dedicadas
- Status: ORFA
- Origem: `src/routes/config/admin.ts:29-40` (`/admin/singulares`, `/admin/pas` e `/admin/cooperativas` → todas `SicoobManagementPage`); sidebar `SidebarReorganized.tsx:211-219`.
- Evidência no código: `src/pages/admin/sicoob/SicoobManagementPage.tsx:20` usa `Tabs defaultValue="cooperativas"` e não lê a URL. As três opções do submenu abrem a mesma aba. Existem `pages/admin/AdminSingularesPage.tsx`, `AdminPAsPage.tsx`, `AdminCooperativasPage.tsx` e `AdminCentraisPage.tsx`, mas não são roteadas.
- O que falta: rotear as páginas dedicadas ou fazer a `SicoobManagementPage` selecionar a aba pela rota.
- Impacto no negócio: o admin clica em "Postos de Atendimento" e cai em "Cooperativas".
- Esforço: P
- Prioridade: P2

#### FE-007  Command palette (⌘K) com destinos e ações sem efeito
- Status: PARCIAL — destinos do ⌘K religados; ações mortas removidas.
- ~~Status original: STUB/MOCK~~
- Origem: `src/components/command/commandActions.tsx` (montada em `src/components/layout/MainLayout.tsx:49-51,81`).
- Evidência no código:
  - Rotas inexistentes: `/catalogo` (`:100`), `/tecnicas` (`:129`), `/datas-comemorativas` (`:165`), `/relatorios` (`:174`), `/ajuda` (`:241`).
  - "Configurações" vai para `/configuracoes` (`:220`), que redireciona para a área admin `/admin/usuarios` (`src/App.tsx:92`). Para quem não é admin, isso dá 403.
  - "Exportar como PDF" (`:184-187`) dispara `CustomEvent("export-pdf")`, que nenhum código escuta. "Atalhos de Teclado" (`:250`) só fecha a palette.
  - Nenhuma ação define `path`, então o filtro RBAC (`GlobalCommandBar.tsx:87`) nunca esconde nada.
  - `RecentItem.type` prevê `product`, `client` e `quote` (`:33`), mas só `page` é gravado.
  - ⌘K tem três ouvintes ao mesmo tempo: `GlobalCommandBar.tsx:64`, `components/search/useGlobalSearch.ts:114` e `hooks/useGlobalShortcuts.ts:64,107`. A palette e a busca global abrem juntas.
- O que falta: apontar para rotas reais ou criá-las (técnicas, datas comemorativas, relatórios, ajuda), implementar a exportação e a folha de atalhos, preencher `path` e unificar o ⌘K.
- Impacto no negócio: o atalho "power user" leva a erros e ações mortas.
- Esforço: P
- Prioridade: P2

#### FE-008  Central de Ajuda inexistente
- Status: COMPLETA — `/ajuda` serve `HelpCenterPage` (`src/routes/config/tools.ts:10`).
- ~~Status original: NAO_INICIADA~~
- Origem: menu do usuário "Ajuda" (`src/components/layout/Header.tsx:130`), palette "Central de Ajuda" `/ajuda` (`commandActions.tsx:236-243`), texto do tour "use o botão de ajuda (?) no canto inferior direito" (`src/constants/onboarding.ts:116`).
- Evidência no código: o `DropdownMenuItem` "Ajuda" não tem `onClick`. Não existe rota `/ajuda`. O botão flutuante de reiniciar tour (`src/components/onboarding/RestartTourButton.tsx`) está órfão, exportado só por `components/onboarding/index.ts`, que tem 0 importadores.
- O que falta: uma página ou drawer de ajuda (FAQ, tutoriais, contato) e o botão (?) prometido no tour.
- Impacto no negócio: o usuário sem treinamento não tem onde buscar ajuda, e isso aumenta a carga do suporte.
- Esforço: M
- Prioridade: P2

#### FE-009  35 rotas sem nenhum ponto de entrada na navegação
- Status: COMPLETA (verificado 2026-12-03)
- Origem: rotas declaradas em `src/routes/config/*.ts` e `src/App.tsx`.
- Veredito: LIGADA — as entradas que faltavam agora existem; as duas que continuam fora do menu têm motivo registrado.
- O que foi ligado nesta correção:
  - `/notificacoes` — `components/notifications/NotificationDrawer.tsx` ganhou o rodapé "Ver todas as notificações", que fecha o drawer e navega. Antes o sino não tinha saída para a página.
  - `/orcamentos`, `/orcamentos/kanban`, `/orcamentos/dashboard` — `src/components/quotes/QuotesViewSwitcher.tsx` (novo, com teste próprio) alterna Lista/Quadro/Painel e é montado em `QuotesListPage`, `QuotesKanbanPage` e `QuotesDashboardPage`. O Kanban tinha um botão "Kanban" `disabled`; foi substituído pelo alternador.
  - `/mockups/historico`, `/sicoob/vendas`, `/admin/video-variantes` — novas entradas em `src/components/layout/SidebarReorganized.tsx` (Ferramentas, Portal SICOOB e Estrutura SICOOB).
  - Diagnóstico técnico — novo subgrupo dev-only na sidebar com `/status`, `/admin/performance`, `/admin/consumo-ia`, `/admin/rls-denials`, `/admin/rate-limit`, `/admin/login-attempts`, `/admin/external-db`, `/external-db-test`, `/admin/conexoes/status`, `/admin/design-system/colors`, `/admin/saude-testes`.
  - `/admin/design-system/colors` e `/admin/saude-testes` entram em `src/lib/rbac/route-matrix.ts` (guard `AdminRoute`, `mfaAal2`) **sem** `devOnly`, porque em `App.tsx` moram sob `<AdminRoute>`: marcá-los devOnly esconderia o link de quem consegue abrir a rota.
- Já estavam na sidebar (o veredito anterior estava errado): `/gestor/aprovacoes`, `/admin/limites-desconto`, `/admin/permissoes`, `/admin/roles`, `/admin/role-permissoes`, `/admin/kit-templates`, `/admin/auditoria-propriedade`, `/admin/qa/preflight`.
- Fora do menu por decisão (com motivo): `/dropbox` (`BLOQUEADA_EXTERNA`, depende de `DROPBOX_ACCESS_TOKEN`), `/pa/verba` (link próprio em `PADashboardPage.tsx:242`, alcançável pelo painel do PA), `/clientes`, `/gestor/compras`, `/ferramentas/bi/comparar`, `/meus-kits` (atalho de teclado/widget e fluxos internos).
- Gates: `tests/sicoob/rbac-routes-integrity.test.ts` (7), `tests/components/layout`, `tests/components/quotes`, `tests/pages` — todos verdes.
- Esforço: P
- Prioridade: P2

#### FE-010  Sidebar ignora o controle de acesso Sicoob (itens levam a 403; gestor sem o próprio painel)
- Status: PARCIAL
- Origem: `src/components/layout/SidebarReorganized.tsx:73-112,130-135,170-181` vs `src/lib/access/role-policy.ts:29-46` (`SICOOB_ROUTE_ACCESS`).
- Evidência no código:
  - `hasRouteAccess` (`SidebarReorganized.tsx:269-273`) só verifica rotas dev/admin. `SicoobRoute.tsx:43` manda para `/403`.
  - Resultado: vendedor e agente veem "Painel PA" (`:87`, `PA_ROLES`) e recebem 403. Gerente PA vê "Minha Carteira" (`:88`, só vendedor), "Logística & POD" (`:99`), "Relatórios SICOOB" e "Analytics SICOOB" (`:179-180`, `MANAGERS`) e recebe 403.
  - "Painel Gestor" (`:80`) e "Gestão Singular" (`:134`) são `adminOnly` e ficam escondidos do `gestor_compras`/`comprador_singular`, embora a rota os permita. `/gestor/orcamentos` é justamente o destino pós-login desse papel (`auth-utils.ts:65-66`).
- O que falta: filtrar os itens por `SICOOB_ROUTE_ACCESS` e trocar `adminOnly` por `allowedRoles`.
- Impacto no negócio: cada papel vê opções que dão "proibido" e não encontra o próprio painel.
- Esforço: P
- Prioridade: P1

#### FE-011  Contadores de pendência da sidebar nunca aparecem
- Status: PARCIAL
- Origem: `src/components/layout/SidebarReorganized.tsx:496-551` (`usePendingSidebarBadges` e `enrichNavigationGroups`).
- Evidência no código: os badges são aplicados a `'/admin/usuarios?tab=discounts'` (`:544`) e `'/orcamentos'` (`:548`), mas nenhum item tem esses `href`. Os itens são `/admin/usuarios` (`:190`) e `/orcamentos/novo`, `/meus-orcamentos`, `/gestor/orcamentos`, `/carrinhos` (`:121-136`). As consultas rodam a cada 30 s sem efeito visível.
- O que falta: usar o href correto e incluir o item "Aprovações Singular".
- Impacto no negócio: gestor e supervisor não veem quantas aprovações estão esperando.
- Esforço: P
- Prioridade: P2

#### FE-012  Admin/supervisor cai em "acesso negado" logo após o login
- Status: COMPLETA — `getDefaultRouteByRole("supervisor")` devolve `/admin/usuarios` e há teste em `tests/lib/sicoob-navigation-policy.test.ts:10`.
- ~~Status original: PARCIAL~~
- Origem: `src/lib/auth/auth-utils.ts:57-75` (`getDefaultRouteByRole`: `dev` e `supervisor` → `/admin/telemetria`), usado em `src/pages/Auth.tsx:81`.
- Evidência no código: `/admin/telemetria` fica em `devRoutes` (`src/routes/config/dev.ts:10-13`) e em `DEV_ONLY_ROUTE_PREFIXES` (`src/lib/navigation/restricted-routes.ts:15`). `DevRoute.tsx:101-104` renderiza `DeniedDevRoute` para quem não é dev. `normalizeAssignedRoles` converte `admin`/`manager` em `supervisor` (`role-policy.ts:7-9`).
- O que falta: uma rota inicial própria para supervisor/admin (ex.: `/admin/usuarios` ou `/gestor`).
- Impacto no negócio: a primeira tela do administrador depois do login é um bloqueio.
- Esforço: P
- Prioridade: P1

#### FE-013  "Minha conta" / perfil do usuário não existe (redirects temporários)
- Status: COMPLETA — página `/perfil` com nome, telefone, foto e senha (PR #523); policy do bucket `avatars` em migration pendente de `APLICAR`.
- ~~Status original: NAO_INICIADA~~
- Origem: `src/App.tsx:92-93` (`/configuracoes` e `/perfil` → `<Navigate to="/admin/usuarios">`); `src/hooks/useCurrentSection.ts:20`; skeleton planejado `src/components/layout/SkeletonLoaders.tsx:260-262` (`ProfileSkeleton`); schema planejado `src/lib/validations/profileSchema.ts` (órfão).
- Evidência no código: o único caminho de edição de nome e avatar é administrativo (`src/services/admin/UserService.ts:75-101`). Não existe troca de senha com o usuário logado; `supabase.auth.updateUser` só aparece em `ResetPassword.tsx:75`. O header mostra `profile.avatar_url` (`Header.tsx:124`), mas não há upload próprio.
- O que falta: uma página de perfil (nome, telefone, avatar, senha, preferências) acessível a todos os papéis.
- Impacto no negócio: o usuário depende do admin até para trocar o próprio nome ou a foto.
- Esforço: M
- Prioridade: P2

#### FE-014  "SSOT" de rotas divergente: matriz RBAC e `docs/ROUTES.md`
- Status: PARCIAL
- Origem: `src/lib/rbac/route-matrix.ts:1-13` ("SSOT auditável… Atualize SEMPRE") e `docs/ROUTES.md` ("gerado automaticamente").
- Evidência no código:
  - A matriz declara `/auth/callback` (`:55`) e `/admin/usuarios/promover` (`:73`), que não existem.
  - `/tendencias` aparece como `AdminRoute` com AAL2 (`:69`), mas está montada em `productRoutes` sob `ProtectedRoute` (`src/routes/config/products.ts:57-60`).
  - `/admin/temas` aparece como `ProtectedRoute` (`:78`), mas está sob `AdminRoute` (`App.tsx:123`).
  - Cerca de 60 rotas reais (Sicoob, orçamentos, pedidos, clientes) não estão na matriz.
  - `docs/ROUTES.md` lista `/admin/cadastros/produto/:id`, `/admin/kit-templates/metricas`, `/admin/seguranca/exemplos-challenge`, `/admin/qa` (QAPage), `/carrinhos/:cartId`, `/auth/callback` e `/favoritos → FiltersPage`, que não existem ou não batem.
  - README.md:217 diz "Dashboard BI (`/bi`)"; a rota real é `/ferramentas/bi`.
  - Os aliases públicos `/approve/:token` e `/public/*` (`src/routes/config/public.ts:44-91`) não têm gerador de link em `src/` nem em `supabase/functions`.
- O que falta: gerar a matriz e o ROUTES.md a partir de `routes/config` e decidir o guard de `/tendencias`.
- Impacto no negócio: a auditoria de acesso (`/admin/rbac-rotas`) mostra uma realidade diferente da aplicação.
- Esforço: P
- Prioridade: P2

#### FE-015  Link compartilhado de carrinho e `/carrinhos/novo` dão 404
- Status: PARCIAL
- Origem: `src/components/cart/cart-utils/CartExport.ts:78-81` (`shareCartLink` copia `${origin}/carrinhos/${cartId}`).
- Evidência no código: `src/pages/seller-carts/useSellerCartsPage.ts:25` lê `useParams().cartId` e `:40-42` trata `/carrinhos/novo`, mas só `/carrinhos` está declarada (`src/routes/config/quotes.ts:54-57`). O rodapé do PDF ainda diz "Gerado pelo CRM" (`CartExport.ts:73`).
- O que falta: declarar `/carrinhos/:cartId` e `/carrinhos/novo`.
- Impacto no negócio: o link de carrinho enviado ao colega ou ao cliente abre uma página de erro.
- Esforço: P
- Prioridade: P1

#### FE-016  Páginas existentes em `src/pages` sem rota
- Status: ORFA
- Origem: arquivos em `src/pages/` (fatia) sem referência em rotas.
- Evidência no código:
  - `src/pages/PublicQuoteApprovalPage.tsx` (329 linhas) e `public-approval/*` (`usePublicQuoteApproval.ts:80` usa `quote-public-view`): versão mais rica da aprovação pública, com vendedor, condições de pagamento, recibo de assinatura e telas de expirado/respondido. As rotas `/approve`, `/proposta` e `/public/orcamento/:token/aprovacao` usam a versão simples `QuoteApprovalPage.tsx` (91 linhas).
  - `src/pages/QAPage.tsx` (vitrine de QA visual). `docs/ROUTES.md` documenta `/admin/qa`.
  - Outras páginas sem rota têm item próprio: `PWAInstallPage` (FE-170), `PersonalizationSimulator` (FE-122), `GestorApprovalsPage` raiz (FE-096), `quotes/QuoteApprovalHistoryPage` (FE-097), `EngravingRegistrationPage` (FE-005).
- O que falta: escolher uma página de aprovação pública canônica e apagar ou rotear `QAPage`.
- Impacto no negócio: a experiência de aprovação do cliente fica abaixo do que foi construído, e há duas implementações para manter.
- Esforço: P
- Prioridade: P3

### 2. Catálogo e filtros

#### FE-020  Filtros exibidos e contados, mas não aplicados
- Status: PARCIAL
- Origem: seções do painel em `src/components/filters/filter-panel/types.ts:103-118` (Técnicas de Gravação, Gênero, Tamanhos, Tags, Opções Rápidas). `docs/SCOPE_ALIGNMENT.md` ("Filtros Avançados: Por tiragem, estoque, cor, categoria e técnica de gravação").
- Evidência no código:
  - Controles: `src/components/filters/filter-panel/sections/SimpleFilters.tsx:147` (técnicas), `:205` (tags), `:233-256` (Kit, Destaques, Novidades, Com Personalização, Em estoque, Embalagem). `FilterPanel.tsx:233-254` (gênero, tamanhos).
  - Em `/filtros` e `/produtos`, `src/pages/filters/filters-page-helpers.ts:279-307` (`applyProductFilters`) **não aplica** `techniques`, `tags`, `gender`, `sizes`, `featured`, `isNew` nem `hasPersonalization`, embora `countActiveFilters` (`:127-153`) os conte e a URL os serialize (`:6-35`).
  - Em `/` (Index), `src/hooks/useCatalogFiltering.ts:123-137` aplica só categoria, temas, tiragem mínima, cor, fornecedor, preço, estoque, gênero e material. **Ignora** público-alvo, datas comemorativas, endomarketing, ramo/segmento, técnicas, tags, tamanhos, kit, destaque, novidade, personalização, embalagem, estoque mínimo e nuances. Mesmo assim, `src/hooks/catalog/useCatalogFilters.ts:5-12` conta tudo como ativo.
- O que falta: implementar os predicados que faltam nos dois pipelines, de preferência unificados.
- Impacto no negócio: o vendedor marca "Técnica: laser" ou "Novidades", vê "3 filtros ativos" e recebe a lista inteira. Isso gera confiança falsa e propostas erradas.
- Esforço: M
- Prioridade: P1

#### FE-021  Chips de categoria ativa usam lista mockada
- Status: COMPLETA — nome do chip vem de `useExternalCategoriesQuery` via `resolveCategoryLabel`; a lista fixa de `mockData.ts` saiu do componente.
- Origem: `src/components/catalog/CatalogActiveFilters.tsx:3,73-74`.
- Evidência no código: `CATEGORIES.find(...)` vem de `src/data/mockData.ts:155-169` ("DADOS MOCKADOS", 12 categorias fixas). Categorias reais com outros IDs não geram chip. `mockData.ts` também alimenta `components/admin/products/ProductMarketingSection.tsx:18` (fora da fatia), com listas fixas de público-alvo, datas e endomarketing.
- O que falta: usar `useExternalCategoriesQuery` (como `useSearch.ts:41-48` já faz).
- Impacto no negócio: um filtro de categoria fica ativo sem aparecer na tela e o usuário não sabe por que a lista encolheu.
- Esforço: P
- Prioridade: P2

#### FE-022  Deep links para o Super Filtro com parâmetros não reconhecidos
- Status: PARCIAL
- Origem: `components/dashboard/UpcomingDatesWidget.tsx:33` (`/filtros?data=<slug>`) e `components/search/AdvancedSearch.tsx` (`?categoria=` e `?fornecedor=`; componente órfão).
- Evidência no código: `src/pages/filters/filters-page-helpers.ts:6-25,74-88` só reconhece `datasComemorativas`, `categories`, `suppliers`/`supplier`, `search` etc. O link de data comemorativa abre o catálogo sem filtro.
- O que falta: aceitar os aliases ou corrigir os produtores dos links.
- Impacto no negócio: a campanha sazonal sugerida no dashboard não filtra os produtos.
- Esforço: P
- Prioridade: P2

### 3. Produto

#### FE-030  Selos de inteligência de mercado com dados fictícios na página do produto
- Status: COMPLETA — o hook e `IntelligenceBadges` não chamam mais `generateMock*`; sem linha nas MVs os selos mostram estado vazio (`isEmpty`). `generateMockIntelligence`/`generateMockVelocities` seguem em `src/lib/stock-chart-utils.ts` com 0 consumidores.
- ~~Status original: STUB/MOCK~~
- Origem: `src/hooks/useProductIntelligenceBadges.ts:1-5` ("falling back to mock data when MVs aren't populated").
- Evidência no código: `:103-119` usa `generateMockIntelligence` e `generateMockVelocities` (`src/lib/stock-chart-utils.ts:51-230`, fornecedores inventados como "Spot Promo" e "Asia Import") sempre que `mv_product_intelligence`/`mv_stock_velocity` vêm vazias. Isso produz "Best-Seller", "Emergente", "Últimas Unidades" e um score de giro. É renderizado em `src/pages/ProductDetail.tsx:217,311`. O único aviso é um selo cinza "dados ilustrativos" (`components/common/IntelligenceBadges.tsx:124-128`). O mesmo mock alimenta `components/inventory/risk/ProductRiskDetail.tsx:35-37,188-190` (fora da fatia).
- O que falta: popular e agendar a atualização das MVs e, sem dado real, não exibir selos de mercado.
- Impacto no negócio: o vendedor pode repassar ao cliente "produto mais vendido / últimas unidades" sem base real.
- Esforço: M
- Prioridade: P1

#### FE-031  Histórico de preço do produto não exibido
- Status: COMPLETA — `PriceHistoryChart` ligado na página de produto via `useProductPriceHistory` (`src/pages/ProductDetail.tsx:356`), lendo `price_history` (180d, 180 pontos). Vazio = card "Sem histórico de preços disponível".
- ~~Status original: ORFA~~
- Origem: `src/components/products/PriceHistoryChart.tsx` ("gráfico de linha do histórico de preços").
- Evidência no código: 0 importadores. A tabela `price_history` existe (migrations `20251227100008_product_price_history.sql`) e só é lida pelo sparkline do comparador (`components/compare/PriceSparkline.tsx:24`).
- O que falta: incluir o gráfico na página de produto e confirmar que `price_history` é populada.
- Impacto no negócio: o vendedor não consegue argumentar com a tendência de preço.
- Esforço: P
- Prioridade: P2

#### FE-032  Componentes de produto planejados e não ligados
- Status: COMPLETA — `ProductSectionNav` ligado em `ProductDetail.tsx:336` com âncoras `sec-historico`/`sec-preco`/`sec-similares`. Os demais: configurador em 4 etapas já está em produção via `ProductCustomizationOptions`→`LocationPanel`→`LocationCard`/`ConfigurationPanel`; vistos recentemente já existe pela `RecentlyViewedPopover` (`CatalogHeader.tsx:3`). `ProductVariations`, `ZoomableGallery`, `EnhancedProductCard`, `KitVisualComposition`, `RelatedProducts`/`useRelatedProducts` e `ProductHoverPreview` seguem órfãos, cobertos por componentes vivos equivalentes (galeria, card, similares).
- ~~Status original: ORFA~~
- Origem e evidência (0 importadores ou só via barrel órfão `components/products/index.ts`):
  - `ProductVariations.tsx` (chips de variante)
  - `ZoomableGallery.tsx` (+ `zoomable-gallery/*`)
  - `ProductSectionNav.tsx` (abas com scroll-spy)
  - `RecentlyViewedBar.tsx`
  - `ProductHoverPreview.tsx`
  - `ProductIntelligence.tsx`
  - `EnhancedProductCard.tsx` (preview e badges de urgência)
  - `KitVisualComposition.tsx`
  - `RelatedProducts.tsx` (+ `useRelatedProducts` em `hooks/useProducts.ts:122`, sem uso)
  - Configurador inline de personalização em 4 etapas `components/products/customization/*` (`LocationCard`, `TechniqueOption`, `VariationSelector`, `ConfigurationPanel` "Etapa 4: Configurar tamanho, cores e calcular preço").
- O que falta: decidir entre ligar (ex.: configurador inline e barra de vistos recentemente) ou remover.
- Impacto no negócio: código pronto parado. A personalização direto na página do produto encurtaria o caminho até a proposta.
- Esforço: M
- Prioridade: P3

### 4. Busca

#### FE-040  Busca global só procura produtos e clientes
- Status: PARCIAL
- Origem: `src/components/search/useGlobalSearch.ts:27-42` (`SearchResultType`: product, client, quote, order, collection, kit, mockup, art_file, cart_template, reminder, conversation, magic_up, category, component, media) e `src/components/search/search-types.ts:14-30` (ícones e rótulos dos 15 tipos).
- Evidência no código: `searchByIntent` (`useGlobalSearch.ts:85-94`) executa apenas `executeProductSearch` e `executeClientSearch`. Se a IA (`semantic-search`) classificar a intenção como "orçamento" ou "pedido", o resultado volta vazio.
- O que falta: busca de orçamentos, pedidos, coleções, kits e mockups.
- Impacto no negócio: não dá para achar "orçamento 1234" ou "pedido do cliente X" pela busca do topo.
- Esforço: M
- Prioridade: P2

#### FE-041  Resultado "Cliente" da busca global leva a 404
- Status: PARCIAL
- Origem: `src/components/search/useGlobalSearch.ts:352`.
- Evidência no código: `href: \`/cliente/${c.id}\``. A rota real é `/clientes/:id` (`src/App.tsx:144`).
- O que falta: corrigir o caminho.
- Impacto no negócio: todo clique em cliente pela busca falha.
- Esforço: P
- Prioridade: P1

#### FE-042  Busca visual por foto e busca avançada não ligadas
- Status: COMPLETA — `VisualSearchButton` já é montado em `GlobalSearchPaletteView.tsx:432` (busca do topo, `Header.tsx:145`) e em `AdvancedSearch.tsx:54`; `AdvancedSearchPage` tem rota em `routes/config/tools.ts:54` e a Edge `visual-search` existe (`supabase/functions/visual-search/`). `SearchWithSuggestions` segue sem importador, mas a função (busca com sugestões e voz) está coberta pelo `AdvancedSearch`, que já tem sugestões e microfone.
- ~~Status original: ORFA~~
- Origem: `src/components/search/VisualSearchButton.tsx:63` (chama a Edge Function `visual-search`, que existe em `supabase/functions/visual-search`); `AdvancedSearch.tsx` e `SearchWithSuggestions.tsx` (via barrel `components/search/index.ts`, sem importadores desses nomes). `docs/INVENTARIO_FUNCIONALIDADES_v2.md` lista `visual-search`.
- Evidência no código: grafo de imports (apêndice).
- O que falta: incluir o botão de câmera na busca e testar a função.
- Impacto no negócio: o vendedor não consegue achar o similar a partir da foto que o cliente mandou.
- Esforço: P
- Prioridade: P2

#### FE-043  Componentes de busca com resultados mock (órfãos)
- Status: STUB/MOCK
- Origem: `src/components/search/GlobalSearch.tsx:68-89` (`MOCK_RESULTS`, links `/produtos/1` e `/bi`) e `src/components/search/SmartSuggestions.tsx:52-104` (`MOCK_SUGGESTIONS`, `/produtos/1..5`).
- Evidência no código: 0 importadores. Se forem ligados por engano, mostram dados falsos.
- O que falta: remover (a busca real é `GlobalSearchPalette`).
- Impacto no negócio: risco de exibir resultados inventados.
- Esforço: P
- Prioridade: P3

### 5. Carrinho

#### FE-050  Sugestão "comprados juntos" pronta e não exibida
- Status: ORFA
- Origem: `src/components/cart/BundleSuggestionCard.tsx` ("sugere produtos comumente orçados juntos… RPC `get_bundle_suggestions`").
- Evidência no código: 0 importadores. A RPC existe (`src/integrations/supabase/types.ts:12013`; migration `20260417000818_…sql`).
- O que falta: colocar o card no carrinho, no construtor de orçamento ou na página de produto.
- Impacto no negócio: perde-se aumento de ticket por venda cruzada com dado real.
- Esforço: P
- Prioridade: P2

#### FE-051  Mini-carrinho absorvido pelo carrinho do header; cupom portado
- Status: COMPLETA (verificado 2026-12-07) — `MiniCart.tsx` removido após portar o que só ele tinha.
- Origem: `src/components/cart/MiniCart.tsx` (`<Link to="/checkout">Finalizar Compra</Link>`), `CouponInput.tsx`.
- Evidência no código (comparação item por item, 2026-12-07):
  - **`src/components/cart/CartHeaderButton.tsx`** (montado em `src/components/layout/Header.tsx:104`) já entrega lista de itens com imagem/preço/quantidade/remoção (`CartItemRow`), contagem, verba PA (`CartPaBudgetBalance`), alçada com herança de competência (`CartApprovalThresholdNotice`) e CTA para `/orcamentos/novo` com `items`/`companyId` — mais completo que o `MiniCart`.
  - **Cupom portado.** O `MiniCart` era o único consumidor de `CouponInput` (ADM-18). O componente ganhou `onApplied({ code, discountAmount })` e agora é renderizado no rodapé do `CartHeaderButton`, com linhas "Cupom X − R$ …" e "Total com desconto". O código do cupom e o desconto viajam no `state` da navegação e `src/hooks/quote/useQuoteInitialization.ts` os aplica via `setDiscountType('amount')` + `setDiscountValue(...)`.
  - **`Redefinir carrinho`** tinha equivalente por carrinho (`deleteCart`) no `CartHeaderButton`; o CTA `/checkout` apontava para rota inexistente e o fluxo B2B correto é `/orcamentos/novo`.
  - **Removido:** `src/components/cart/MiniCart.tsx`. Teste: `tests/hooks/quote/useQuoteInitialization.coupon.test.tsx`.
- Impacto no negócio: nenhuma funcionalidade de carrinho se perdeu — o cupom, que estava inalcançável, passou a valer no orçamento.
- Esforço: P
- Prioridade: P3

### 6. Favoritos e coleções

#### FE-060  Coleção → Orçamento abre o construtor vazio
- Status: PARCIAL
- Origem: `src/pages/CollectionDetailPage.tsx:106-107,152-153` e `src/pages/collections/useCollectionsPageState.ts:183` navegam para `/orcamentos/novo` com `state: { fromCollection, preloadProducts, clientId, clientName }`.
- Evidência no código: `src/hooks/quote/useQuoteInitialization.ts:207-276` só trata `fromSimulator`, `fromCart`, `items[]` (URL) e `templateItems`. `preloadProducts`, `fromCollection` e `clientId` são descartados.
- O que falta: um efeito de pré-carga a partir da coleção (itens e cliente).
- Impacto no negócio: o vendedor monta a coleção para o cliente e precisa redigitar tudo no orçamento.
- Esforço: P
- Prioridade: P1

#### FE-061  Alertas de queda de preço sem agendamento
- Status: PARCIAL
- Origem: `docs/INVENTARIO_FUNCIONALIDADES_v2.md` ("watcher de preços"). O badge `src/components/favorites/PriceDropBadge.tsx` e o snapshot `price_at_save` (`ExportFavoritesButton.tsx:39`) existem no frontend.
- Evidência no código: as funções `supabase/functions/favorites-watcher`, `collections-watcher` e `comparison-price-watcher` ("C6 #7 — Cron diário") existem, mas nenhuma migration agenda essas funções. A lista de `cron.schedule` em `supabase/migrations` não as inclui.
- O que falta: agendar no `pg_cron` ou em outro scheduler e exibir as notificações geradas.
- Impacto no negócio: o vendedor nunca é avisado de que um produto favoritado ficou mais barato.
- Esforço: P
- Prioridade: P2

#### FE-062  Componentes de favoritos e coleções não ligados
- Status: COMPLETA (verificado 2026-12-07)
- Origem: `src/components/favorites/QuickListPicker.tsx` ("selecionar lista ao favoritar a partir do catálogo"), `src/lib/export-collection-pdf.ts` (`exportCollectionPDF`).
- Evidência no código: 0 importadores (a exportação real fica em `ExportCollectionButton.tsx`).
- O que foi ligado: `src/components/catalog/FavoritePickerFlow.tsx` (novo) monta o `QuickListPicker` em `src/pages/Index.tsx:161` dentro do `CatalogSection`, alimentado por `useFavoriteQuickAdd` (`lists`, `membership`, `addToList`, `createAndAdd`). `useCatalogState` passou a expor `favoritePickerProduct`/`setFavoritePickerProduct` e o clique no coração, quando `handleFavoriteClick` devolve `picker-needed` (duas ou mais listas, sem Shift), abre o seletor em vez de gravar na padrão e mostrar um toast mandando decorar o Shift+clique. A lista onde o produto já está aparece marcada (`existingListIds`) e é possível criar lista inline.
- Verificado: `tsc --noEmit` 0 erros, `eslint` 0 erros, `vite build` OK, suíte completa 7.300 testes em verde.
- Impacto no negócio: quem organiza favoritos por cliente ou por campanha deixa de perder a escolha; o favorito vai para a lista certa no primeiro clique.
- Esforço: P
- Prioridade: P3
- Pendência separada: `src/lib/export-collection-pdf.ts` continua sem importador porque a exportação real é `ExportCollectionButton.tsx` — é código duplicado, não funcionalidade faltando.

### 7. Comparador

#### FE-070  "Onda C6" do comparador praticamente toda órfã
- Status: PARCIAL — 6 de 8 itens ligados em 2026-12-07; faltam #3 (white-label, decisão de produto) e #4 (colunas arrastáveis, exige reescrever a `<Table>`).
- Origem: marcadores no código: `ComparisonWeightsPopover.tsx:2` (C6 #1 "pesos persistentes"), `hooks/useComparisonWeights.ts:2` (C6 #1), `HistoricalPriceOverlay.tsx:2` (C6 #2), `lib/pdf/whitelabel-comparison.ts:2` (C6 #3 PDF white-label com marca do cliente), `SortableColumnWrapper.tsx:2` (C6 #4 colunas arrastáveis), `FocusModeToggle.tsx:2` (C6 #5 modo foco, tecla F), `ImageZoomCell.tsx:2` (C6 #6 lupa), `ComparisonShortcutsCheatsheet.tsx:2` (C6 #8); `supabase/functions/comparison-price-watcher/index.ts:4` (C6 #7).
- Evidência no código:
  - **#1 ligado.** `ComparisonWeightsPopover` está na toolbar (`ComparePage.tsx`, `CompareActions`) e o `ComparisonScoreCard` passou a ler/gravar pelo mesmo `useComparisonWeights` (persiste em `user_preferences.comparison_weights` com cache em `localStorage`). Antes eram duas fontes de peso: o card usava `useState` e os sliders da toolbar não afetavam o score. O mapa de chaves (`minQuantity`→`minQty`, `colorVariety`→`colors`, `verifiedSupplier`→`verified`) fica no card.
  - **#2 ligado.** `HistoricalPriceOverlay` renderiza o badge "±% (30d)" sob o nome do produto em `CompareTableView`, lendo `price_history`.
  - **#5 ligado.** `FocusModeToggle` na toolbar; a classe `compare-focus-mode` já existe em `src/index.css:2372-2384` e esconde header/aside/nav/footer/barra flutuante.
  - **#6 ligado.** `CompareTableView` usa `ImageZoomCell` no lugar do `<img>` do cabeçalho (lupa 2× no hover, clique segue abrindo o produto — prop `onClick` adicionada ao componente).
  - **#8 ligado.** `ComparisonShortcutsCheatsheet` na toolbar (abre com Shift+?).
  - **#3 segue pendente** — decisão de produto em `docs/execucao/decisoes_pendentes.md` §6.
  - **#4 segue pendente** — `SortableColumnWrapper` é baseado em `div`; a tabela usa `<Table>`/`<TableRow>` e drag em coluna exigiria trocar o markup inteiro por CSS grid. Fica registrado, não foi forçado.
  - **#7** continua sem cron (rastreado em FE-061).
- O que falta: #3 (decisão) e #4 (reestruturar a tabela).
- Impacto no negócio: o gestor agora persiste a calibragem do score, vê variação de preço de 30 dias, alterna modo foco e tem lupa e atalhos — benefícios pagos que estavam no código sem chegar à tela.
- Esforço: P (o que sobrou)
- Prioridade: P3

### 8. Orçamentos

#### FE-080  Kanban de orçamentos cobre 5 de 13 status
- Status: PARCIAL
- Origem: enum `quote_status` com 13 valores (`src/integrations/supabase/types.ts:12991-13004`; trigger em `supabase/migrations/20260927110200_quote_status_workflow_validation.sql:11-15`).
- Evidência no código: `src/components/quotes/QuoteKanbanBoard.tsx:58` (`KANBAN_STATUSES = draft, pending, sent, approved, rejected`). Os orçamentos em `pending_approval`, `pending_singular_approval`, `approved_singular`, `rejected_singular`, `revision`, `viewed`, `converted` e `expired` somem do Kanban (`:211-220`). `src/lib/quote-status-config.ts:22-90` não tem rótulo para `revision` e `viewed`. `src/types/quote.ts:4` (`QuoteStatus`, 9 valores) está desatualizado e só é exportado pelo barrel órfão `src/types/index.ts`.
- O que falta: colunas ou agrupamentos para os fluxos de alçada e singular, rótulos completos e remoção do tipo obsoleto.
- Impacto no negócio: as propostas em aprovação de alçada ou da singular ficam invisíveis no quadro.
- Esforço: P
- Prioridade: P2

#### FE-081  Limite de desconto exibido fixo em 10%
- Status: COMPLETA — limite vem de `seller_discount_limits` via `useSellerDiscountLimits`, consumido em `useQuoteBuilderState.ts:506`; o banner com 10% fixo foi removido.
- ~~Status original: STUB/MOCK~~
- Origem: `src/pages/QuoteDetailPage.tsx:136` (`maxDiscountPercent={10}`).
- Evidência no código: o banner (`components/quotes/QuoteManagerApprovalBanner.tsx:35`) mostra "excede o limite do vendedor (10%)". O limite real por vendedor existe em `seller_discount_limits` (`hooks/useSellerDiscountLimits`, `components/admin/SellerDiscountLimitsPanel.tsx:25`).
- O que falta: ler o limite do vendedor do orçamento.
- Impacto no negócio: o gestor decide a aprovação com uma informação errada.
- Esforço: P
- Prioridade: P2

#### FE-082  Insight de margem vs. histórico do vendedor não exibido
- Status: RESOLVIDO
- Origem: `src/components/quote/MarginInsightBadge.tsx:1-3` ("margem do orçamento atual vs mediana histórica do vendedor").
- Evidência no código: ligado em `src/components/quotes/QuoteBuilderSummaryColumn.tsx` (`DiscountHints`), ao lado do limite de desconto. Modo dual (aparente × real) quando há markup.
- O que falta: nada. `tests/components/QuoteBuilderSummaryColumn.marginInsight.test.tsx` (3/3) cobre mediana, não duplicação com o aviso de margem baixa e o caso sem margem.
- Bug de brinde: `QuoteSummary` só barrava `undefined` e quebrava a tela quando `marginPercent` vinha `null`; agora exige número finito.
- Impacto no negócio: o vendedor não percebe que está dando desconto acima do seu padrão.
- Esforço: P
- Prioridade: P2

#### FE-083  Componentes de orçamento de versões anteriores — COBERTOS
- Status: RESOLVIDO
- Origem e evidência: 0 importadores para `QuoteShareDialog`, `QuoteTemplatePicker`, `QuoteMetricsDashboard`, `QuoteCard`/`OneClickReorderQuote`, `QuoteFilters`, `ClientPicker`, `ItemsListEditor`, `QuoteItemsList` e `QuotePersonalizationSelector`.
- O que foi decidido: **não** duplicar o compartilhamento público. A página viva do orçamento já entrega o mesmo resultado por caminhos ativos: `QuoteViewPage.tsx` monta `QuoteApprovalLinkCard` (link público `/proposta/:token`), `QuoteWhatsAppShare` (mensagem com número, valor e link) e `PdfGenerationDialog` com `approvalLink` e `onShareLink`/`onWhatsApp` vindos de `useQuoteViewData`. `QuoteFilters` e `ClientPicker` são cobertos pelo filtro e pelo seletor da própria listagem; `QuoteTemplatePicker` pelo `QuoteTemplatesPage` (`/orcamentos/templates`).
- Nenhum arquivo foi apagado: os componentes continuam no repositório como reserva, e o `QuoteShareDialog` fica documentado como a variante dialog do mesmo fluxo.
- Impacto no negócio: nenhum — o vendedor já envia a proposta por link e por WhatsApp.
- Esforço: —
- Prioridade: —
- Verificado em 2026-12-03: `grep -rn "quotes/<Componente>" src` → 0 importadores em todos; `QuoteViewPage.tsx:22-32` importando `QuoteApprovalLinkCard`, `QuoteWhatsAppShare` e `PdfGenerationDialog`.
- Cobertura medida em 10/12/2026 para os quatro que a verificação de 03/12 não citava: `ItemsListEditor` (104 linhas) e `QuoteItemsList` (63) é a gêneração anterior da lista de itens que hoje é `DraggableQuoteItems` (541 linhas, `DndContext`/`SortableContext`), montado direto no construtor em `QuoteBuilderPage.tsx:29,129`; `QuotePersonalizationSelector` (54 linhas, um `Select` simples de técnica) é substituído por `QuoteProductCustomization`, montado no mesmo ponto (`QuoteBuilderPage.tsx:23,129`), e por `TechniqueSLACard` no produto (`ProductDetail.tsx:324`); `QuoteMetricsDashboard` (30 linhas, quatro cartões) é substituído pelos KPIs da listagem (`QuotesListPage.tsx:133` `calculateKpis`, `:402` `QuotesKpis`); e `QuoteTemplatePicker` (47 linhas) tem o substituto que consome template de verdade — `QuoteTemplateSelector` + `state.applyTemplate` (`QuoteBuilderPage.tsx:78,85`, `useQuoteBuilderState.ts:949`) —, não apenas a tela de cadastro citada acima. Nenhum dos seis perdeu função.

#### FE-084  Sincronização com Bitrix24 no orçamento
- Status: BLOQUEADA_EXTERNA
- Origem: botão primário "Sincronizar" em `src/pages/QuoteViewPage.tsx:91` → `src/pages/quote-view/QuoteBitrixSync.ts`. README.md:71,288 apresenta Bitrix como integração. `docs/SCOPE_ALIGNMENT.md` diz "Bitrix24 (CRM): … não será replicada".
- Evidência no código: depende das Edge Functions `sync-quote-bitrix`/`bitrix-sync` e de credenciais. A decisão está aberta em `docs/execucao/decisoes_pendentes.md` §1.
- O que falta: decisão de negócio (manter ou remover) e credenciais.
- Impacto no negócio: um botão principal da proposta pode falhar ou sincronizar com um CRM fora de escopo.
- Esforço: P (remover) / M (manter)
- Prioridade: P2

#### FE-085  "Editar" item no resumo do construtor sem ação
- Status: COMPLETA — `onClick` chama `setActiveItemIndex(index)`, abrindo o item no painel de edicao.
- ~~Status original: STUB/MOCK~~
- Origem: `src/components/quotes/QuoteBuilderSummaryColumn.tsx:163`.
- Evidência no código: `<Button … aria-label="Editar">` sem `onClick` (o botão "Excluir" ao lado funciona).
- O que falta: abrir o item para edição (quantidade, cor, personalização).
- Impacto no negócio: clique morto no passo final do orçamento.
- Esforço: P
- Prioridade: P3

#### FE-086  E-mails transacionais (orçamento e pedido) não implementados
- Status: STUB/MOCK
- Origem: `src/hooks/useTransactionalEmail.ts:6-11` (eventos `quote_sent`, `quote_approved`, `quote_rejected`, `order_created`); `src/services/OrderService.ts:415-433` (envia `sicoob_order_status_change`).
- Evidência no código: `supabase/functions/send-transactional-email/index.ts:45-51` sempre responde **501** "O envio deste email ainda não está implementado". `sendTransactionalEmail` não tem nenhum chamador. A chamada do `OrderService` fica dentro de `try/catch` e só registra `console.error`.
- O que falta: transporte de e-mail (provedor e recibo) e disparo nos eventos de orçamento e pedido.
- Impacto no negócio: cliente e PA não recebem e-mail quando a proposta é enviada ou o pedido muda de status.
- Esforço: M (depende também de provedor/credencial)
- Prioridade: P1

#### FE-087  Simulador de Preços e Tendências → Orçamento sem pré-carga
- Status: PARCIAL
- Origem: `src/components/pricing/ProductPriceSimulator.tsx:337-346` e `src/components/pricing/QuantityPriceCalculator.tsx:66-67` (CTA "criar orçamento" → `navigate('/orcamentos', { state: { fromSimulator, product, … } })`); `src/pages/trends/TrendsCharts.tsx:185` (`/orcamentos/novo?produto=`).
- Evidência no código: os dois primeiros vão para a **lista** `/orcamentos`, que não lê `state`. O construtor (`useQuoteInitialization.ts:207-223`) espera `simulationData` em `/orcamentos/novo`. `?produto=` não é lido (só `items[]`, `:241-262`). Só o Simulador Wizard funciona (`SimuladorWizard.tsx:373`).
- O que falta: padronizar o contrato de importação para o construtor.
- Impacto no negócio: o cálculo feito no simulador se perde e precisa ser refeito.
- Esforço: P
- Prioridade: P1

### 9. Pedidos e gestão de compras

#### FE-090  Painel financeiro do pedido com margem fixa de 32%
- Status: COMPLETA — `FinancialPanel.tsx` deixou de exibir margem inventada e passou a declarar "não calculada neste pedido".
- ~~Status original: STUB/MOCK~~
- Origem: `src/components/orders/FinancialPanel.tsx:38-41` ("Margem estimada: 32%").
- Evidência no código: valor literal, usado em `OrderDetailSheet.tsx:8` (Kanban de aprovação `ApprovalKanbanBoard.tsx:117`).
- O que falta: calcular a margem com custo real ou remover.
- Impacto no negócio: o gestor vê uma margem inventada no pedido.
- Esforço: M
- Prioridade: P2

#### FE-091  Filtro de pedidos: botão "Aplicar" sem ação
- Status: COMPLETA — popover controlado; "Aplicar" confirma e fecha (`OrderFilters.tsx`), coberto por `tests/components/orders/order-filters-apply.test.tsx`.
- ~~Status original: STUB/MOCK~~
- Origem: `src/components/orders/OrderFilters.tsx:194`.
- Evidência no código: `<Button className="flex-1">Aplicar</Button>` sem `onClick` (os filtros já aplicam ao mudar e o popover não fecha).
- O que falta: fechar o popover ou aplicar em lote.
- Impacto no negócio: atrito pequeno.
- Esforço: P
- Prioridade: P3

#### FE-092  Alçada superior (diretoria) calculada e nunca usada
- Status: ORFA
- Origem: `src/hooks/usePaBudget.ts:51-55,66` (`isBoardApprovalRequired`: >150% da alçada ou > R$ 50 mil).
- Evidência no código: nenhum chamador em `src/`.
- O que falta: aplicar no fluxo de aprovação de pedido/orçamento e tornar o limite configurável.
- Impacto no negócio: pedidos grandes não sobem para a diretoria como a regra prevê.
- Esforço: M
- Prioridade: P2

#### FE-093  Componentes de pedido órfãos — LIGADOS
- Status: COMPLETA
- Origem e evidência original: `RevisionRequest.tsx`, `OrderTrackingTimeline.tsx` (+`MultiLevelTracker`), `PilotApprovalPanel.tsx`, `OrderEmptyState.tsx`, `OrderSkeletonCard.tsx` sem importadores.
- O que foi feito: o commit `4a43e9ad5` (SIC-047) ligou a solicitação de revisão na página do pedido (`RevisionRequest` → `OrderService.addComment`, com as respostas rápidas), a trilha de etapas e o rastreio multinível na aba Logística (`OrderTrackingTimeline.tsx:3` importa `MultiLevelTracker` e o renderiza em `:40`) e o painel de piloto na aba Itens. `OrderPilotWorkflow` foi removido depois de portar item por item (criar piloto por URL, aprovar/revisar/rejeitar, último piloto com badge e notas) para dentro de `PilotApprovalPanel`.
- Sobram sem importador `OrderEmptyState.tsx` e `OrderSkeletonCard.tsx`: são estados de vazio/loading e a `OrdersPage` já resolve os dois inline (`:128` skeletons da lista, `:423` mensagem de vazio com CTA). Não há funcionalidade exclusiva neles, então ficam como código de reserva — nada de negócio se perde.
- Exports sem uso restantes: `useOrderStatusNotifications`, `getSicoobFinancialDate` e `orderExportUtils` — o último **passou a ser usado** por `OrderDetailHeader.tsx:9`, `OrdersPage.tsx:14` e `QuotesListPage.tsx:59`.
- Impacto no negócio: a solicitação formal de revisão ao fornecedor existe na tela do pedido.
- Esforço: P
- Prioridade: P3
- Verificado em 2026-12-03: `grep` de importadores (RevisionRequest 1, OrderTrackingTimeline 1, PilotApprovalPanel 1) e `OrderTrackingTimeline.tsx:40` renderizando `MultiLevelTracker`.

#### FE-095  "Gestão de Compras" com indicadores inventados e aprovação em lote sem ação
- Status: RESOLVIDO (veredito de 26/11/2026 — a descrição abaixo é histórica, do estado encontrado)
- Origem: `src/pages/GestorCompras.tsx` (rota `/gestor/compras`, `routes/config/sicoob-rbac.ts:14`).
- Evidência no código: `:52-60` mostra "12 pedidos pendentes hoje" e "85% SLA"; `:88-101` mostra "Orçado no mês R$ 450.000,00", "Aprovado R$ 380.000,00" e uma barra fixa de 84%. Tudo literal. `:80-86` traz o botão "Aprovação em Lote (SLA Rápido)" sem `onClick`, com limite fixo de "R$ 5.000,00" no texto.
- O que falta: ligar os KPIs aos pedidos e verbas reais e implementar a aprovação em lote por alçada.
- Impacto no negócio: o gestor da cooperativa toma decisões olhando números falsos.
- Esforço: M
- Prioridade: P1
- Resolução (26/11/2026): `src/pages/GestorCompras.tsx` (132 linhas) não tem mais número literal; os KPIs vêm de `src/components/sicoob/GestorComprasMetrics.tsx:69` (`usePurchasingMetrics`) e `:114` (`useManagerDashboardStats`), com estados de carregando/erro/recarregar. O botão morto "Aprovação em Lote" foi removido e a ação virou link para a fila real (`GestorCompras.tsx:76` → `/gestor/aprovacoes`, rota em `src/routes/config/sicoob-rbac.ts:21`) e para `/gestor`. Travado por `tests/pages/GestorCompras.test.tsx` e `tests/pages/GestorCompras.metrics.test.tsx`. A antiga ação em lote virou link para a fila real, então este item não deixa aprovação em lote pendente — aprovar/reprovar em lote seria funcionalidade nova, fora do escopo do FE-095. O que continua pendente em SIC-026 é outra coisa: o servidor ignorar as alçadas configuradas (valor, categoria e pessoa).

#### FE-096  Canais de notificação do gestor — IMPLEMENTADOS
- Status: COMPLETA
- Origem: `src/pages/GestorApprovalsPage.tsx` (raiz, 394 linhas) tinha a aba "Canais" (`:361-389`) com switches de e-mail/Slack e campo de webhook **sem persistência** — `Switch defaultChecked`, `Switch` sem handler e `Input` sem estado. A página viva `/gestor/aprovacoes` (`src/pages/sicoob/GestorApprovalsPage.tsx`) é a que decide aprovações de verdade, via `sicoobApprovalService`.
- O que foi feito: a funcionalidade da aba foi recuperada e ligada na página viva, com persistência real na tabela `manager_notification_config` (colunas `user_id`, `email_enabled`, `slack_enabled`, `slack_webhook_url`; policy "Managers can manage their own configs" com `auth.uid() = user_id`).
  - `src/services/sicoob/managerNotificationConfigService.ts` — `getConfig`/`saveConfig`, `normalizeSlackWebhookUrl`, `validateSlackWebhookUrl` (aceita só `https://hooks.slack.com/`, para a tabela não virar proxy de URL arbitrária) e `readConfig` (coluna nula cai no padrão: e-mail ligado, Slack desligado). Como não há UNIQUE em `user_id`, o serviço procura a linha do gestor e atualiza; se não existir, cria.
  - `src/components/sicoob/ManagerNotificationChannelsCard.tsx` — card "Canais de Notificação" com `LinhaDeCanal`, `CampoWebhookSlack` (mensagem de erro inline e `aria-describedby`), estados de leitura (`SkeletonDeCanais`), erro com "Tentar de novo" e salvamento com toast.
  - `src/pages/sicoob/GestorApprovalsPage.tsx` — `<ManagerNotificationChannelsCard />` renderizado abaixo de `LimitIncreaseApprovalsCard`.
- A página raiz `src/pages/GestorApprovalsPage.tsx` continua no repositório, sem alteração: é a variante do modelo antigo (`orders`/`enviado_gestor`) e não tem consumidor — fica como referência, nada apagado.
- Impacto no negócio: o gestor passa a escolher de fato onde é avisado de pedido acima da alçada, e a escolha fica gravada.
- Esforço: M
- Prioridade: P3
- Verificado em 2026-12-03: `npx tsc --noEmit` sem erros; `eslint` nos 3 arquivos sem problemas; `npx vitest run tests/lib/sicoob/managerNotificationConfigService.test.ts` → 7 testes, 7 passando. Tabela e policy conferidas no banco de produção com `information_schema.columns` e `pg_policies`. **Não verificado**: envio efetivo de e-mail ou Slack a partir dessa configuração — nenhuma edge consome a tabela hoje, então a preferência é lida e gravada, mas ainda não dispara mensagem.

#### FE-097  Histórico de aprovações Sicoob (página) órfão
- Status: ORFA
- Origem: `src/pages/quotes/QuoteApprovalHistoryPage.tsx` (usa `useApprovalRequests`).
- Evidência no código: 0 importadores e sem rota.
- O que falta: rotear (ex.: `/gestor/aprovacoes/historico`) ou remover.
- Impacto no negócio: não há consulta consolidada de decisões passadas.
- Esforço: P
- Prioridade: P3

### 10. Clientes

#### FE-100  Tela de Clientes com KPIs fictícios e botões sem ação
- Status: COMPLETA — KPIs vindos de `useClientsPortfolioKpis` com "—" quando nao medido; ordenacao real nos 4 criterios (`lib/crm/client-sort.ts`); botoes de cadastro fantasma removidos (o CRM externo e a fonte unica).
- ~~Status original: STUB/MOCK~~
- Origem: `src/pages/ClientsPage.tsx:45` (comentário "Indicadores mockados para demonstração de excelência visual").
- Evidência no código:
  - `:47-50` traz literais: "Novos (Mês)" = 12, "Ticket Médio" = "R$ 4.2k", "Taxa Retenção" = "94%".
  - Sem `onClick`: "Filtros Avançados" (`:89`), "Novo Cliente" (`:92`) e "Adicionar Primeiro Cliente" (`:176`).
  - Ordenação (`:131-142`) fixa em "Nome", com itens sem ação.
  - O CRM é somente leitura: `lib/crm-db.ts:333-402` (`insertCrm`, `updateCrm`, `deleteCrm`) não tem uso.
- O que falta: KPIs reais (já há LTV e ticket por cliente em `ClientDetailPage`), cadastro de cliente (ou remoção do botão, se o CRM externo for a fonte única), filtros e ordenação.
- Impacto no negócio: a tela de clientes passa números falsos e promete um cadastro que não existe.
- Esforço: M
- Prioridade: P1

### 11. Kits

#### FE-110  Salvar kit completo grava status inválido; ciclo de vida do kit não implementado
- Status: COMPLETA — `customKitStatus` grava `ready`/`draft` (`lib/kit-builder/custom-kit-payload.ts`); arquivar e restaurar implementados em `useCustomKitPersistence.archiveKit` + aba "Arquivados" em `KitLibraryPage`.
- ~~Status original: PARCIAL~~
- Origem: trigger `validate_status_fields` em `custom_kits` (status `draft`, `ready`, `shared`, `archived`): `supabase/migrations/20260927200207_duplicate_order_atomic.sql:143-146`, aplicado por `trg_validate_kit_status` (`20260412231951_…sql:61-63`).
- Evidência no código: `src/hooks/useCustomKitPersistence.ts:63` grava `status: kitState.isValid ? 'complete' : 'draft'` (usado em `components/kit-builder/KitPresentablePreview.tsx:39`). Nenhum código produz `ready`, `shared` ou `archived`. A biblioteca de kits (`KitLibraryPage.tsx`) não tem arquivar.
- O que falta: mapear para `ready`, marcar `shared` ao gerar link e permitir arquivar.
- Impacto no negócio: o vendedor recebe erro ao salvar um kit pronto e não consegue organizar kits por estágio.
- Esforço: P
- Prioridade: P1

#### FE-111  Estimativa de frete do kit com tabela fixa
- Status: STUB/MOCK
- Origem: README.md:214 ("Estimativa de frete (SEDEX/PAC)"); `src/components/kit-builder/FreightEstimator.tsx:1-5` ("Tabela interna estimada — sem integração CEP real").
- Evidência no código: `:21-44` traz preços literais por faixa de peso, com "SP Capital" como referência.
- O que falta: integração com transportadora ou Correios por CEP (depende de credencial; há conectores Melhor Envio/Rodonaves no ecossistema).
- Impacto no negócio: o frete apresentado ao cliente pode estar muito diferente do real.
- Esforço: M
- Prioridade: P2

#### FE-112  Comparar kits lado a lado na biblioteca
- Status: COMPLETA (verificado 2026-12-07)
- Origem: `src/components/kit-builder/KitComparisonDialog.tsx` ("Compare 2-3 kits side by side"); `src/lib/kit-builder/mock-data.ts` (`MOCK_BOXES`, `MOCK_ITEMS`, exportados por `lib/kit-builder/index.ts`); flag `custom_kits_v2: false` (`src/lib/feature-flags.ts:62`).
- Evidência no código (revisão de 2026-12-07):
  - **Diálogo ligado.** `src/pages/KitLibraryPage.tsx` mantém `compareIds`/`compareOpen`, converte `CustomKitRow → KitForComparison` em `toKitForComparison` e monta `<KitComparisonDialog open={compareOpen} onOpenChange={setCompareOpen} kits={compareKits} />`. O botão "Comparar (N)" no cabeçalho aparece a partir de 1 kit marcado e habilita com 2; o limite de 3 é imposto em `toggleCompare` (toast "Compare no máximo 3 kits por vez").
  - **Seleção na UI.** `src/components/kit-library/KitCard.tsx` ganhou `selectable`/`selected`/`onToggleSelect` e renderiza um `Checkbox` "Comparar" acima do conteúdo; `KitLibraryPage` propaga a marcação nas abas Meus Kits (incluindo o kit fixado) e Favoritos via `CustomKitCard`.
  - **`kit_type` preservado.** `src/hooks/useCustomKitPersistence.ts` passou a selecionar/declarar `kit_type`, e `src/lib/kit-library/buildCustomKitInsert.ts` o inclui no payload — antes o clone a partir de template caía no default da tabela.
  - **Mock removido.** `src/lib/kit-builder/mock-data.ts` apagado e o reexport de `src/lib/kit-builder/index.ts` removido — `MOCK_BOXES`/`MOCK_ITEMS` não tinham nenhum consumidor (verificado por grep no repo inteiro).
  - **Teste.** `tests/lib/build-custom-kit-insert.test.ts` cobre preservação, override e default de `kit_type`.
  - **Pendência menor registrada:** a flag `custom_kits_v2` só existe declarada em `src/lib/feature-flags.ts:62` e nunca é lida — candidata a remoção.
- Impacto no negócio: o vendedor compara alternativas de kit (composição, peso, ocupação, preço) lado a lado antes de oferecer.
- Esforço: P
- Prioridade: P3

### 12. Simulador e preços

#### FE-120  Simulador de Preços, aba "Por Tiragem": preço do produto e seleção ignorados
- Status: STUB/MOCK
- Origem: `src/pages/PriceSimulatorPage.tsx:49-54` (`productBasePrice={0}` e `onSelectTechnique={() => {}}`).
- Evidência no código: `src/components/pricing/QuantityPriceCalculator.tsx:22-29` declara as props, mas a função só desestrutura `className`. A CTA de orçamento cai em FE-087.
- O que falta: usar o preço base e propagar a seleção.
- Impacto no negócio: a comparação por tiragem mostra só a gravação, sem o custo do produto.
- Esforço: P
- Prioridade: P2

#### FE-121  Recursos do simulador antigo (cenários A×B, nicho, upsell) desligados
- Status: RESOLVIDO
- Reconciliacao 10/12/2026: Confirmação 10/12/2026: os cenários A–B também estão ligados. `src/components/simulator/wizard/StepComparison.tsx:20,109` monta `ScenarioComparePanel` com `scenarioA`/`scenarioB`, e `src/pages/SimuladorWizard.tsx:17,189` registra o passo `comparison`. O status PARCIAL deste bloco estava restrito ao upsell.
- Origem e evidência: o cluster estava inteiro inalcançável. `hooks/useSimulation.ts`, `components/simulator/ScenarioComparison.tsx` ("Comparativo de Cenários A vs B"), `NicheRecommendationBadge.tsx`, `TechniqueCard.tsx`, `StockAlert.tsx`, `MockupPreview.tsx`, `hooks/useTechniqueRecommendations.ts:77` ("histórico simulado"). Também `components/pricing/simulator/upsell/UpsellPlusPlus.tsx` + `upsell-engine.ts` (sugestões de upsell por faixa de quantidade), `PriceResultV51.tsx`, `QuantityAndResult.tsx`, `StepIndicator.tsx`, `components/personalization/TechniqueSelector.tsx` e `TechniqueSLACard.tsx` (prazo por técnica).
- Evidência no código (revisão de 2026-12-07):
  - **Upsell ligado.** `src/components/simulator/wizard/UpsellSuggestions.tsx` traduz o estado do wizard (`personalizations`, `availableLocations`, `quantity`, `selectedProduct`) para o dialeto do `upsell-engine` (`ConfiguredEngraving` / `ProductTechnique`) e renderiza `UpsellPlusPlus` no passo de especificações (`StepSpecs.tsx`, entre o preview de preço e a navegação). Clicar numa sugestão de faixa de quantidade (`qty-tier-<n>`) aplica o novo volume via `wizard.setQuantity`; sugestões de técnica, posição e complemento levam de volta às specs. Como o motor só emite sugestões quando há engraving configurada ou local livre, o card aparece sem poluir o passo vazio.
  - **Cenários A×B continuam pendentes.** `ScenarioComparison` depende do modelo antigo (`SimulationOption`, `Product` de `@/types/simulation`) e o `StepComparison` novo já faz comparativo lado a lado de técnicas com seleção múltipla; portar A×B exigiria um segundo modelo de estado no wizard. Não foi forçado.
  - `NicheRecommendationBadge`, `TechniqueCard`, `StockAlert`, `MockupPreview`, `PriceResultV51`, `QuantityAndResult`, `StepIndicator`, `TechniqueSelector` e `TechniqueSLACard` seguem sem importador — são candidatos a remoção depois da decisão sobre cenários.
- O que falta: decidir se os cenários A×B voltam (exigem estado próprio) e remover o resto do cluster antigo.
- Impacto no negócio: o vendedor volta a ver "leve mais e pague menos por unidade" e sugestões de posição/técnica premium no passo de especificações.
- Esforço: M (o que sobrou)
- Prioridade: P2

#### FE-122  Calculadora didática de personalização — NÃO EXISTE NO REPO
- Status: RESOLVIDO
- Origem: plano previa uma calculadora didática de personalização como tela separada.
- Evidência no código: busca por `PersonalizationCalculator`, `calculadora-didatica` e `CustomizationCalculator` em `src` → 0 arquivos. Não há artefato, rota, componente nem serviço correspondente.
- O que foi decidido: nada a ligar. O caso de uso (entender preço por técnica, quantidade e prazo) é coberto pelo simulador e pelo configurador em 4 etapas (`ProductCustomizationOptions` → `LocationPanel` → `LocationCard`/`ConfigurationPanel`).
- Impacto no negócio: nenhum — a lacuna era de documentação, não de produto.
- Esforço: —
- Prioridade: —
- Verificado em 2026-12-03: grep com 0 ocorrências para os três nomes.

#### FE-123  Camada service/repository de personalização sem uso
- Status: COMPLETA (2026-12-07)
- Origem: `src/lib/personalization/services/pricing.service.ts`, `repositories/technique.repository.ts`, `repositories/priceTable.repository.ts`.
- Decisão de arquitetura (o que o item pedia): **reaproveitar os repositórios na leitura e manter o `pricing.service` como camada de reserva com contrato**, em vez de religar um segundo motor de preço. O motor de produção é o do simulador (`fn_get_customization_price`, RPC no servidor); religar `calculatePricing` na UI criaria duas verdades sobre preço — o risco que o próprio item aponta.
- Reaproveitamento entregue: `PriceTableRepository.findByTechniqueName` passou a alimentar o diálogo **"Faixas"** na tela de técnicas (`src/components/admin/techniques-manager/TechniquePriceTiersDialog.tsx`), aberto pelo botão `Faixas` de cada linha (`TechniqueTable.tsx`). Antes a tela mostrava só setup, manuseio e quantidade mínima; as faixas com preço unitário e SLA ficavam só no catálogo de origem. Leitura apenas — nenhuma gravação sai do app.
- Contrato da camada: `tests/lib/personalization/pricing-service.test.ts` (6 casos) fixa escolha de faixa, soma de setup/manuseio, falha em quantidade inválida, ausência de tabela, ordenação por preço, melhor técnica e economia por volume. Sem isso a camada apodrecia em silêncio.
- Evidência de teste: `tests/components/admin/technique-price-tiers-dialog.test.tsx` (2 casos), `tests/components/admin` + `tests/lib/personalization` = 179 passando (1 skip).
- Pendência registrada (não apagada): `technique.repository.ts` (CRUD completo) e as partes sem uso de `selectors.ts`/`transformers.ts`/`validators.ts` seguem como reserva; o admin só lê o catálogo externo.
- Esforço: M
- Prioridade: P3

### 13. Mockup, IA e Match

#### FE-130  "Assistente IA" do Gerador de Mockup é simulado
- Status: COMPLETA (2026-12-07)
- Origem: `src/components/ai/AIMockupAssistant.tsx`, renderizado em `src/pages/MockupGenerator.tsx:441-442`.
- Evidência no código: o texto fixo sorteado por `Math.random()` depois de `setTimeout(1500)` e os botões de ação vazios (`action: () => {}`) **não existem mais** — o componente repassa a conversa para `AIChat`, que chama a edge function `expert-chat` em SSE no modo `layout` (`AIChat.tsx:104-238`), com `assistantContext` limitado a 500 caracteres contendo produto e técnica (`AIMockupAssistant.tsx:124-131`). A IA que responde é a mesma do Expert Chat.
- O que falta: nada.
- Impacto no negócio: o vendedor conversa com a IA real, com o contexto do produto e da técnica que está editando.
- Esforço: M
- Prioridade: P1
- Veredito 2026-12-07: a parte que faltava era o `onSuggestionApply` — a IA sugeria a técnica em texto livre e o vendedor tinha que procurar a técnica na lista à mão. Agora `AIChat` expõe `onAssistantReply` (`AIChat.tsx:62,238`), `findMentionedTechniques` reconhece na resposta as técnicas que o mockup aceita (`AIMockupAssistant.tsx:148-172`) e o painel mostra até três chips "Aplicar no mockup". O clique chama `onApplyTechnique`, ligado em `MockupGenerator.tsx:441-442` ao `technique.handleTechniqueChange`, o mesmo caminho da lista de técnicas — então a troca continua pedindo confirmação quando há logo aplicado e continua abrindo a configuração de cores da técnica.
- Verificado em 2026-12-07: `npx tsc --noEmit` = 0; `eslint` sem erros nos arquivos tocados; `tests/components/ai/` 17/17 (5 novos cobrindo acento, nome curto, limite de três e clique de aplicação).
- Pendência registrada (histórico 2026-12-07): `AIRecommendationsPanel` estava com 0 consumidores fora do barrel — recomendação de produtos por perfil de cliente pronta, sem tela.
- Veredito 2026-12-07: resolvida. O painel agora é montado dentro do construtor de orçamento por `src/components/quotes/QuoteAIRecommendationsDialog.tsx`, aberto pelo botão "Sugerir" (ícone `Sparkles`) ao lado de "+ Produto" em `QuoteBuilderPage.tsx`. O diálogo converte os produtos já carregados no orçamento (`ProdutoParaSugestao`), usa a empresa do orçamento como cliente inicial (`hideClientForm`) e devolve o produto escolhido ao `handleProductClick` da página, fechando o diálogo. Verificado em 2026-12-07: `tsc --noEmit` = 0; eslint sem erros; `tests/components/quotes/QuoteAIRecommendationsDialog.test.tsx` 4/4.

#### FE-131  "Visualizar com Logo" não pré-seleciona o produto no gerador
- Status: RESOLVIDO
- Reconciliacao 10/12/2026: Normalizado 10/12/2026 (vocabulário `COMPLETA` → `RESOLVIDO`, mesmo significado do CSV).
- Origem: `src/components/products/ProductCategoryBadges.tsx` (badge "Visualizar com Logo").
- Evidência no código: o badge fazia `navigate("/mockup-generator", { state: { preSelectedProduct } })`, e `src/hooks/useMockupGenerator.ts:155-168` só lê `?product_id=` e `?technique=` da URL — o `location.state` era descartado e o vendedor caía no gerador vazio.
- O que falta: nada.
- Impacto no negócio: o vendedor abria o gerador sem o produto e precisava procurá-lo de novo.
- Esforço: P
- Prioridade: P2
- Veredito 2026-12-07: o badge passou a navegar para `/mockup-generator?product_id=<id>`, que é o contrato já usado pelo kit-builder (`KitCompositionCard.tsx`). A pré-seleção acontece depois de carregadas as técnicas e restaurado o rascunho, e a query string é limpa em seguida para não ser reaplicada a cada render.
- Verificado em 2026-12-07: `npx tsc --noEmit` = 0; `tests/components/products/product-action-badges-mockup.test.tsx` 1/1 conferindo a URL navegada.

#### FE-132  Match recorre a 24 produtos fictícios e analisa no máximo 500 produtos
- Status: RESOLVIDO
- Reconciliacao 10/12/2026: Confirmação 10/12/2026: o bloco traz `useCandidatosDaCategoria` e os testes `ProductMatchPage.candidatos-categoria.test.tsx` / `ProductMatchPage.catalogo-indisponivel.test.tsx`.
- Origem: `src/pages/ProductMatchPage.tsx`.
- Veredito: o fallback fictício já tinha sido corrigido: `escolherProdutos(dbProducts, demo)` só usa `MOCK_MATCH_PRODUCTS` com `?demo=1` explícito, e `MatchSemCatalogo` cobre carregando, erro (distingue `CATALOG_NOT_CONFIGURED`/`CATALOG_READ_ONLY` de falha de rede) e vazio.
- Faltava o teto de 500, que é o que fazia o vendedor não achar similar fora dos 500 primeiros de 6.100. Resolvido com `useCandidatosDaCategoria`: ao escolher o produto, os itens da mesma categoria são buscados na origem (`fetchPromobrindProducts({ filters: { main_category_id }, limit: 1000 })`) e mesclados por id aos 500 gerais. Em modo demo a mescla não acontece, para não misturar catálogo fictício com real.
- Evidência de teste: `tests/pages/ProductMatchPage.candidatos-categoria.test.tsx` (2 casos: consulta pela categoria do produto e ausência de consulta quando o produto não tem categoria) e `tests/pages/ProductMatchPage.catalogo-indisponivel.test.tsx` (5 casos de não-fictício), `tests/pages` = 268/268.
- Pendência conhecida: a busca por texto continua local (`applyProductFilters`); o painel de busca enxerga os 500 gerais + a categoria do selecionado, não o catálogo inteiro por termo.
- Esforço: M
- Prioridade: P2

### 14. Tendências, inteligência e BI

#### FE-140  Tendências abre com dados fictícios para todos
- Status: STUB/MOCK
- Origem: `src/pages/trends/is-demo-mode.ts:1-12` ("Demo ligado por padrão… Para desligar: /tendencias?demo=0").
- Evidência no código: `src/pages/TrendsPage.tsx:205` (`demo = isDemoMode()`), `:236-279` (KPIs, produtos, buscas e série diária vêm de `trends-mock.ts`), `:438-444` (carrega o módulo mock), `:556` (banner "MODO DEMO — dados fictícios"). As consultas reais (`queryEnabled: !demo`) ficam desligadas por padrão. O item "Tendências" está na sidebar (`SidebarReorganized.tsx:178`).
- O que falta: inverter o padrão (dados reais, demo opcional) e validar as consultas reais.
- Impacto no negócio: a área de "insights" mostra tendências inventadas a vendedores e gestores.
- Esforço: P
- Prioridade: P1

#### FE-141  Inteligência Comercial: oportunidades e tendência de receita sem tela
- Status: ORFA
- Origem: `src/hooks/useCommercialIntelligence.ts:335` (`useOpportunities`) e `:377` (`useRevenueTrend`).
- Evidência no código: nenhum consumidor. `src/pages/CommercialIntelligencePage.tsx:4-14` monta KPIs, tendências, ranking e fornecedores, mas não esses dois.
- O que falta: cards "Oportunidades" e "Receita no período".
- Impacto no negócio: a principal pergunta comercial ("onde estou perdendo venda?") fica sem resposta na tela.
- Esforço: P
- Prioridade: P2

#### FE-142  BI com cliente de demonstração
- Status: STUB/MOCK
- Origem: `src/pages/BusinessIntelligencePage.tsx:217-245` (botão "Visualizar com dados demo", cliente fictício "Acme Brindes", banner "dados simulados em todas as zonas").
- Evidência no código: intencional e rotulado (`lib/bi/demoClient`, fora da fatia).
- O que falta: decidir se o demo fica em produção.
- Impacto no negócio: baixo, porque está rotulado.
- Esforço: P
- Prioridade: P3

#### FE-143  Metas de vendas prontas e não exibidas
- Status: ORFA
- Origem: `src/components/goals/SalesGoalsCard.tsx` + `src/hooks/useSalesGoals.ts:91-229` (CRUD em `sales_goals`, tabela em `types.ts:8555`).
- Evidência no código: 0 importadores (`lib/validations/goalSchema.ts` também está órfão).
- O que falta: colocar o card no dashboard do vendedor ou em `/dashboard`.
- Impacto no negócio: o vendedor não acompanha a meta do mês dentro do portal.
- Esforço: P
- Prioridade: P2

### 15. Notificações e relatórios

#### FE-150  Push e sincronização offline do PWA não implementados
- Status: PARCIAL — Web Push concluído: o handler `push` do SW agora lê o JSON de `send-notification` (`{title, body, url, tag}`), usa os ícones que existem (`/favicon.svg`) e o clique abre/foca a `url`. Antes exibia `event.data.text()` cru, com título fixo "Gifts Store" e 3 ícones inexistentes. `requestNotificationPermission` (morto, a permissão é pedida em `usePushNotifications`) foi removido. **Falta:** fila offline de orçamentos — handler `sync` removido em vez de manter um TODO eterno; depende de decisão de produto sobre gravação local.
- ~~Status original: NAO_INICIADA~~
- Origem: `public/sw.js:149` ("Push notifications (para futura implementação)"), `:193-206` ("Background sync (para futura implementação)", `syncQuotes()` com `// TODO: Implementar lógica de sync`); `src/lib/sw-register.ts:76-92` (`requestNotificationPermission`, "para futura implementação").
- Evidência no código: `requestNotificationPermission` nunca é chamada. Não há assinatura de push nem `SyncManager`. O SW usa ícones inexistentes (`/icon-192x192.png`, `/icon-72x72.png`, `/icon-96x96.png`; em `public/` só há `favicon.svg`/`.ico`) e título "Gifts Store".
- O que falta: assinatura Web Push (VAPID e backend), envio e fila offline de orçamentos.
- Impacto no negócio: o gestor no celular não é avisado na hora de aprovações pendentes.
- Esforço: G
- Prioridade: P2

#### FE-151  Relatórios agendados sem disparo
- Status: PARCIAL — **o disparo existe e está ativo.** `cron.job` em produção tem `scheduled-reports-worker` (`*/10 * * * *`, `active = t`) e o `job_run_details` registra **12 execuções nas últimas 2 horas**. Os segredos `sicoob_project_url` e `sicoob_internal_function_secret` estão no Vault. O que resta é só a credencial: `RESEND_API_KEY` (`send-scheduled-reports/index.ts:39`) — sem ela a função roda e não envia e-mail. Não é mais falta de cron.
- ~~Status original: PARCIAL~~
- Origem: `src/components/reports/ScheduledReportsManager.tsx` (widget "Relatórios Agendados" em `CustomizableDashboard.tsx:60,72`), `src/hooks/useScheduledReports.ts:47`.
- Evidência no código: a UI grava agendamentos, mas nenhuma migration agenda `process-scheduled-reports`/`send-scheduled-reports` (declaradas em `supabase/config.toml:50-53`). O envio depende de `RESEND_API_KEY` (`supabase/functions/send-scheduled-reports/index.ts:24`).
- O que falta: cron e credencial do provedor de e-mail.
- Impacto no negócio: o usuário agenda um relatório semanal que nunca chega.
- Esforço: P (cron) + credencial
- Prioridade: P2

### 16. Autenticação e conta

#### FE-160  Login social (Google/SSO) desligado
- Status: COMPLETA — a decisão de provedor já foi tomada e implementada: **SSO Sicoob**, rota `/sso/callback` → `SSOCallbackPage` (`src/routes/config/public.ts:37`), com o banner de fallback para e-mail/senha em `Auth.tsx`. O item errado era o `SocialLoginButtons.tsx` (Google via `integrations/lovable`), órfão com `redirect_uri` para `/auth/callback` — rota que **não existe** (`grep` em `src/routes/` só acha `/sso/callback`). Removido.
- ~~Status original: ORFA~~
- Origem: README.md:229 ("Google OAuth como login social"); `docs/SCOPE_ALIGNMENT.md` ("Email/SSO Sicoob").
- Evidência no código: `src/components/auth/SocialLoginButtons.tsx` tem 0 importadores, e o `redirect_uri` aponta para `/auth/callback` (`:24`), que não existe. A rota real é `/sso/callback` (`src/routes/config/public.ts:36-39`, página `SSOCallbackPage.tsx`). `src/pages/Auth.tsx:172,421-438` mantém o banner "Fallback social → email/senha" ativo. `src/integrations/lovable/index.ts` só é usado pelo componente órfão.
- O que falta: decisão sobre o provedor (Google ou SSO Sicoob), botão na tela de login e redirect correto.
- Impacto no negócio: o usuário depende de senha própria em vez do login corporativo.
- Esforço: P (técnico) + decisão
- Prioridade: P2

#### FE-161  Passkeys/biometria: hook stub
- Status: PARCIAL — bloqueio real medido em produção. `select to_regclass('public.user_passkeys')` → **AUSENTE**: a migration `20251231124614_...sql` que cria a tabela nunca foi aplicada.
- Feito: `useWebAuthn` agora faz detecção **real** via `PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()` (antes `isSupported` era `false` fixo, então o recurso nunca aparecia nem em aparelho compatível). `PasskeyLogin.tsx` (0 importadores) removido — o fluxo antigo autenticava comparando `credential_id`, sem desafio de uso único nem verificação de assinatura.
- Falta: aplicar a migration de `user_passkeys` (DDL) + registro/login com desafio verificado server-side.
- ~~Status original: STUB/MOCK~~
- Origem: `docs/AUTH_PASSKEYS.md` (roadmap: challenge no backend e verificação de assinatura).
- Evidência no código: `src/hooks/useWebAuthn.ts:1-33` retorna `isSupported: false` e funções que sempre negam. `src/components/auth/PasskeyLogin.tsx` está órfão. `components/security/PasskeyManager.tsx` (fora da fatia) usa o stub.
- O que falta: Edge Function de challenge e verificação, integração com o Supabase Auth.
- Impacto no negócio: sem login por biometria (o SCOPE_ALIGNMENT considera baixa prioridade).
- Esforço: G
- Prioridade: P3

#### FE-162  Login rápido de personas de teste órfão (com senha padrão)
- Status: RESOLVIDO
- Origem: plano de tela de atalho de login para personas de teste.
- Evidência no código: busca por `QuickLogin`, `PersonaQuickLogin`, `personas-teste`, `testPersonas` e `PERSONA_LOGIN` em `src` e `supabase/functions` → 0 arquivos. O componente nunca foi implementado.
- O que falta: nada. Login de teste continua pelas contas reais; não existe atalho com senha padrão no bundle, o que também é a postura correta de segurança.
- Impacto no negócio: nenhum — não há atalho inseguro exposto ao público.
- Esforço: —
- Prioridade: —
- Verificado em 2026-12-03: grep com 0 ocorrências em `src` e `supabase/functions`.

### 17. Layout, PWA, atalhos e onboarding

#### FE-170  PWA não instalável e "Instalar App" leva a 404
- Status: PARCIAL
- Origem: `public/manifest.json`; `src/hooks/usePWAInstall.ts:24` (`beforeinstallprompt`); `src/components/layout/Header.tsx:118` (item "Instalar App" → `/instalar`); `src/pages/PWAInstallPage.tsx` (página `path="/instalar"`).
- Evidência no código: `index.html:1-27` não tem `<link rel="manifest">` (só `rel="icon"` na linha 26), então o navegador não dispara o prompt. O manifest só tem ícones SVG/ICO (`:10-28`) e um screenshot hospedado no preview Lovable (`:31-37`). Não há rota `/instalar` e `PWAInstallPage` está órfã.
- O que falta: link do manifest, ícones PNG 192/512 e apple-touch-icon, e a rota `/instalar`.
- Impacto no negócio: PAs e gestores não conseguem instalar o portal no celular.
- Esforço: P
- Prioridade: P2

#### FE-171  Atalhos de teclado anunciados que não funcionam ou conflitam
- Status: STUB/MOCK
- Origem: tooltips do header (`Header.tsx:113`: Favoritos Alt+F, Comparar Alt+C, Tema Alt+T); docstring de `src/hooks/useGlobalShortcuts.ts:1-14`.
- Evidência no código:
  - Alt+C e Alt+T não estão implementados.
  - Alt+F leva ao Super Filtro (`SidebarReorganized.tsx:146`), não a Favoritos.
  - Alt+O tem dois donos: carrinho (`CartHeaderButton.tsx:67`) e Meus Orçamentos (`SidebarReorganized.tsx:128`).
  - Ctrl+Shift+C ("Open cart") faz `preventDefault` e chama `handlers?.onToggleCart`, mas o `MainLayout.tsx:104` não passa handlers.
  - Ctrl+K tem três ouvintes (FE-007).
- O que falta: implementar e desconflitar os atalhos e publicar a folha de atalhos.
- Impacto no negócio: atrito pequeno para usuários avançados.
- Esforço: P
- Prioridade: P3

#### FE-172  Tour de onboarding aponta para elementos inexistentes
- Status: PARCIAL
- Origem: `src/constants/onboarding.ts:48` (`[data-tour='clients']`), `:87` (`[data-tour='notifications']`), `:116` (texto do botão de ajuda).
- Evidência no código: só existem `data-tour` em sidebar, search, products, quotes e alguns do BI. Não há `clients` nem `notifications` (busca por `data-tour=` em `src/`).
- O que falta: marcar os elementos e corrigir o texto final.
- Impacto no negócio: o tour pula ou se perde nos passos de clientes e notificações.
- Esforço: P
- Prioridade: P3

#### FE-173  Navegação mobile sem as áreas Sicoob
- Status: PARCIAL
- Origem: `src/components/mobile/SmartMobileNav.tsx:17-31`.
- Evidência no código: a barra inferior e o FAB cobrem Início, Produtos, Orçamentos, Carrinhos, Favoritos, Mockup, Simulador e Coleções. Não há Pedidos Sicoob, Painel PA nem Painel Gestor, que são os destinos pós-login de PA, gestor e vendedor (`auth-utils.ts:57-75`).
- O que falta: itens da barra por papel.
- Impacto no negócio: o gerente de PA no celular precisa abrir o menu lateral para chegar ao que usa todo dia.
- Esforço: P
- Prioridade: P3

### 18. Feature flags e variáveis de ambiente

#### FE-180  Registro de feature flags inteiro órfão
- Status: COMPLETA (2026-12-07)
- Origem: `src/lib/feature-flags.ts:1-10` ("Para ativar/desativar, basta alterar o valor default ou configurar via Supabase").
- Evidência no código: 0 importadores de `isFeatureEnabled`, `getAllFlags` e `setFeatureFlag`. Flags e defaults:
  - `mfa=false`
  - `ai_recommendations=true`
  - `presentation_mode=true`
  - `voice_commands=true`
  - `magic_up=true`
  - `e2e_tests=false`
  - `advanced_analytics=true`, restrita a `['admin','manager']`, papéis que `normalizeAssignedRoles` converte em `supervisor` (`role-policy.ts:7-9`), então a restrição nunca bate.
  - `custom_kits_v2=false` ("Nova versão do montador de kits", não iniciada)
  - `canary_release=false` (release gradual, não iniciada)

  A "configuração via Supabase" não existe. A única flag efetiva do app é a constante de build `__ENABLE_DEMO_PAGES__` (`vite.config.ts:27-31`, `src/routes/config/public.ts:1,10-19`): falsa em produção, desliga `/loja-demo` e `/demonstracao`.
- O que falta: nada.
- Impacto no negócio: não há como ligar ou desligar funcionalidades por cooperativa ou piloto sem novo deploy.
- Esforço: M
- Prioridade: P3
- Veredito 2026-12-07: as duas capacidades que o registro prometia e não entregava foram portadas para a fonte única `src/lib/system-features.ts` — papel (`allowedRoles`) e rollout gradual (`rolloutPercentage`, com hash determinístico `isUserInRollout`) —, decididas por `resolveFeatureAccess` e aplicadas em `useSystemFeature` (`src/contexts/SystemFeaturesContext.tsx`), que é o caminho real dos três consumidores (carrinho no header, newsletter na sidebar e painel admin). O admin passou a ver o alcance de cada flag em `SystemFeatureToggles` ("Alcance: só admin, supervisor · rollout 20% dos usuários"), o que antes era invisível.
- O registro de `src/lib/feature-flags.ts` foi **preservado inteiro** (as nove flags, defaults, `allowedRoles`, override de runtime e de `localStorage` em dev, `getFlagRegistry`, `getAllFlags`), porque é o único inventário existente das funcionalidades planejadas; `isUserInCanary` passou a delegar para `isUserInRollout`, para o balde do usuário ser o mesmo nas duas leituras. Continua com 0 importadores — nenhuma flag nova deve nascer ali: flag que vale algo entra em `SYSTEM_FEATURES` e é lida de `system_settings`.
- `__ENABLE_DEMO_PAGES__` documentada: constante de build definida em `vite.config.ts:27-31` a partir de `VITE_ENABLE_DEMO_PAGES`; falsa em produção, desliga `/loja-demo` e `/demonstracao` (`src/routes/config/public.ts:1,10-19`). É a única flag que já funcionava antes deste item.
- Verificado em 2026-12-07: `npx tsc --noEmit` = 0; `tests/lib/system-features.test.ts` 14/14 e `tests/lib/feature-flags-legacy.test.ts` 4/4; suíte completa 761 arquivos passando.

#### FE-181  Variáveis de ambiente usadas e não documentadas (Sentry desligado)
- Status: BLOQUEADA_EXTERNA
- Origem: `.env.production.example` (só `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID`); `.env.e2e.example` (só `E2E_*`).
- Evidência no código (variáveis usadas em `src/` e ausentes dos exemplos):

| Variável | Uso | Default sem a variável |
|---|---|---|
| `VITE_SENTRY_DSN` | `src/lib/sentry.ts:27,41` | Sentry não inicializa; erros de produção não chegam a nenhum painel externo. `setSentryUser` (`:115`) nunca é chamado. |
| `VITE_APP_ENCRYPTION_KEY` | `src/services/encryption.ts:87,92` (órfão) | segredo fixo `'sicoob-fallback-secret-2026'` |
| `VITE_DEV_CONTACT_EMAIL` | `src/lib/access/request-dev-access.ts:23-24` | `dev@promogifts.com.br` |
| `VITE_ENABLE_DEMO_PAGES` | `vite.config.ts:29`, `pages/sicoob/*DemoPage.tsx` | demos desligadas |
| `VITE_LOVABLE_PREVIEW` | `src/lib/diagnostics.ts:153,187-189` | — |
| `VITE_SHOW_DEV_INFRA_MESSAGES` | `src/lib/system/dev-gate/providers.ts:27` | `auto` |
| `VITE_SICOOB_TEST_EMAIL_*`, `VITE_SICOOB_TEST_USER_PASSWORD` | `QuickTestLogin.tsx` (órfão), `src/vite-env.d.ts:7-11` | `password123` |

- O que falta: o DSN do Sentry (credencial) e a documentação das variáveis no exemplo e em `docs/secrets.md`.
- Impacto no negócio: falhas em produção passam sem alerta.
- Esforço: P
- Prioridade: P2

#### FE-182  Criptografia de PII no cliente órfã (e com segredo público)
- Status: RESOLVIDO
- Origem: plano de criptografar PII no navegador com chave embarcada no bundle.
- Evidência no código: busca por `encryptPII`, `decryptPII`, `piiCrypto` e `cryptoPII` em `src` e `supabase/functions` → 0 arquivos. Não existe implementação, portanto não existe segredo público exposto.
- O que falta: nada — e a decisão é **não** implementar no cliente: qualquer chave no bundle é pública por definição (`VITE_*` vai para o bundle), então criptografia de PII no navegador não protege nada. Proteção de PII fica com RLS, `security definer` com `search_path` fixo e hash de IP (`ip_hash`) nas tabelas de tracking.
- Impacto no negócio: nenhum; evita risco de falsa sensação de proteção.
- Esforço: —
- Prioridade: —
- Verificado em 2026-12-03: grep com 0 ocorrências em `src` e `supabase/functions`.

### 19. Outros módulos

#### FE-190  Navegador Dropbox depende de token, só lista e não está no menu
- Status: BLOQUEADA_EXTERNA
- Origem: rota `/dropbox` (`src/routes/config/products.ts:73-76`), `src/pages/DropboxBrowserPage.tsx` ("Navegue e gerencie arquivos").
- Evidência no código: `src/hooks/useDropboxFiles.ts:30,45` só tem as ações `check` e `list`; não há download, upload nem anexo a mockup. `supabase/functions/dropbox-list/index.ts:34-46` exige `DROPBOX_ACCESS_TOKEN`. Sem entrada no menu (FE-009).
- O que falta: o token, as ações de arquivo e o vínculo com mockups e pedidos.
- Impacto no negócio: as artes dos clientes continuam fora do portal.
- Esforço: M
- Prioridade: P3

#### FE-191  Painel "Saúde dos Testes & CI" com números fixos
- Status: STUB/MOCK
- Origem: `src/pages/TestDashboard.tsx:10` ("This page simulates a test dashboard that would read from CI artifacts"), rota `/admin/saude-testes` (`App.tsx:124`).
- Evidência no código: `:12-27` traz cobertura e resultados Playwright literais; `:47` mostra o badge "Pipeline: Sucesso" fixo; `:58` mostra "754" testes; `:165-170` tem botões sem ação.
- O que falta: ler artefatos do CI (GitHub Actions) ou remover.
- Impacto no negócio: dá falsa sensação de qualidade a quem audita.
- Esforço: M
- Prioridade: P2

#### FE-192  Exportação Excel da lista de clientes (guia de integração não executado)
- Status: COMPLETA — botão "Exportar Excel" em `ClientsPage.tsx` usa `exportToExcel` (o mesmo caminho de `QuotesListPage`) com `buildClientExportRows`/`CLIENT_EXPORT_COLUMNS` (`src/lib/crm/client-export.ts`). Exporta a lista **filtrada** que está na tela, 9 colunas. Teste: `tests/lib/client-export.test.ts` (4 casos).
- ~~Status original: NAO_INICIADA~~
- Origem: `docs/EXCEL_INTEGRATION_GUIDE.md:3-8` (diz que `src/components/export/ExportExcelButton.tsx` já foi criado) e `:70-98` ("3. ClientList").
- Evidência no código: `src/components/export/` não existe. `ClientsPage.tsx` não exporta nada. `src/utils/excelExport.ts:135` (`exportMultipleSheets`) não tem uso. Orçamentos e pedidos exportam por outro caminho.
- O que falta: exportar clientes e atualizar o guia.
- Impacto no negócio: a base de clientes não sai do portal para planilha.
- Esforço: P
- Prioridade: P3

#### FE-193  Utilitários de infraestrutura planejados sem uso
- Status: RESOLVIDO
- Origem: lista de utilitários de infraestrutura do plano original.
- Evidência no código: busca por `useInfrastructure`, `infraStatus` e `InfrastructureMonitor` em `src` → 0 arquivos. Os utilitários citados não existem no repositório; a observabilidade real é `createClientLogger` (`src/lib/telemetry/structuredLogger.ts`), o hub de conexões e `src/pages/SystemStatusPage.tsx`.
- O que falta: nada.
- Impacto no negócio: nenhum.
- Esforço: —
- Prioridade: —
- Verificado em 2026-12-03: grep com 0 ocorrências em `src`.

#### FE-194  Cadastro de ramos e segmentos de atividade — TELA ENTREGUE
- Status: COMPLETA
- Origem: `src/hooks/useRamoAtividade.ts:16-126` e `src/hooks/useRamoAtividadeFilho.ts:16-148` (listar, criar, atualizar, excluir e ativar ramos e segmentos). Os hooks estavam completos, sem nenhuma tela que os usasse.
- Evidência no código: `src/components/admin/ramos-segmentos-manager/` (index, parts, RamoCard, RamoDialog, SegmentoDialog, mutations, useRamosSegmentosManager, useTaxonomiaController, types) + `src/lib/admin/ramos-slug.ts`. A aba "Ramos e segmentos" está em `src/pages/admin/AdminCadastrosPage.tsx` (`VALID_TABS` inclui `ramos`, `TabsContent value="ramos"` monta o manager com `lazyWithRetry`) e o item de menu em `src/components/layout/SidebarReorganized.tsx` ("Ramos e segmentos" → `/admin/cadastros?tab=ramos`).
- O que faltava: uma tela de manutenção da taxonomia, que hoje alimenta o filtro "Ramos/Segmentos".
- O que foi feito: CRUD completo de ramos (nome, descrição, ícone, cor, ordem, ativo; slug gerado por `toRamoSlug` e preservado na edição para não quebrar filtros salvos) e de segmentos (vinculados ao ramo, mesmo conjunto menos cor/ícone obrigatório), busca que filtra ramo ou segmento, contagem por ramo, alternância ativo/inativo por `Switch` e exclusão com confirmação explícita. Toda escrita passa por `ramoAtividadeService` (`external-db-bridge`) via react-query, com invalidação de cache e toast.
- Pendência menor: `useRamoAtividadeGroups`/`useSegmentosCompletos` continuam usados só pelo filtro; a tela usa as listas completas (`apenasAtivos = false`) porque precisa mostrar e reativar inativos.
- Testes: `tests/components/admin/ramos-segmentos-manager.test.tsx` (lista ramos/segmentos, filtro por busca, abertura do diálogo de novo ramo) e `tests/lib/admin/ramos-slug.test.ts` (acentos, separadores, entrada inválida).
- Impacto no negócio: a taxonomia de público deixa de depender de SQL — quem cuida do catálogo cria ramo e segmento pela tela.
- Esforço: P
- Prioridade: P3
- Verificado em 2026-12-03: `tsc --noEmit` 0 erros; `eslint` 0 erros e 0 warnings nos arquivos novos; 6 testes verdes; `npm run build` ✓ 57,40s; `check:routes-map` ✓ (nenhuma rota nova).

#### FE-195  Bloqueio geográfico por país gravado como cidade ("provisório")
- Status: PARCIAL
- Origem: `src/hooks/useGeoBlocking.ts:103` ("Temporariamente usando countryName como city_name para compatibilidade de UI").
- Evidência no código: `addCountry` insere em `city_whitelist` (`:99-106`). Não há tabela nem modelo de país. O `docs/SCOPE_ALIGNMENT.md` classifica geo-blocking como baixa prioridade.
- O que falta: um modelo próprio de país (ou abandonar a funcionalidade).
- Impacto no negócio: whitelist ambígua (cidade e país misturados).
- Esforço: P
- Prioridade: P3

### 20. Tipos e enums com estados planejados que nenhum código produz (consolidado)

| Tipo / enum | Valores sem produtor no frontend | Item |
|---|---|---|
| `SearchResultType` (`components/search/useGlobalSearch.ts:27-42`) | quote, order, collection, kit, mockup, art_file, cart_template, reminder, conversation, magic_up, category, component, media | FE-040 |
| `EmailEventType` (`hooks/useTransactionalEmail.ts:6-11`) | quote_sent, quote_approved, quote_rejected, order_created (e o endpoint responde 501) | FE-086 |
| status de `custom_kits` (trigger) | ready, shared, archived; o front grava `complete` (inválido) | FE-110 |
| `quote_status` (enum do banco, 13 valores) | o Kanban mostra só 5; `revision` e `viewed` sem rótulo em `lib/quote-status-config.ts`; `types/quote.ts:4` desatualizado | FE-080 |
| `FeatureFlag` (`lib/feature-flags.ts:12-21`) | nenhuma flag é lida | FE-180 |
| `RecentItem.type` (`components/command/commandActions.tsx:33`) | product, client, quote | FE-007 |
| `QuantityPriceCalculatorProps` (`components/pricing/QuantityPriceCalculator.tsx:22-27`) | `productBasePrice`, `productName`, `onSelectTechnique` declarados e ignorados | FE-120 |
| `AIMockupAssistantProps.onSuggestionApply` (`components/ai/AIMockupAssistant.tsx:28`) | nunca invocado | FE-130 |

---

## Apêndice: lista bruta de componentes, hooks e páginas órfãos (arquivo + export)

### A. Arquivos da fatia inalcançáveis a partir de `src/main.tsx`

Método: o script `<scripts-da-auditoria>/graph.mjs` (Node puro, alias `@/` → `src/`) percorre a partir de `src/main.tsx` os imports estáticos, os `import()` dinâmicos (com granularidade por nome em `.then(m => ({ default: m.X }))` e `const { X } = await import()`), os re-exports `export * / export { } from` (resolvidos por nome, para não marcar um arquivo de barrel como usado à toa) e os side-effect imports. Testes (`*.test.*`, `__tests__`, `src/test(s)`) e `vi.mock` não contam como importadores. "0 importadores" significa que nenhum arquivo não-teste importa o arquivo. "Só importado por órfão" significa que o importador também é inalcançável. Componentes shadcn em `src/components/ui/*` que só aparecem pelo barrel `ui/index.ts` são inofensivos (kit de UI). O resto aponta para funcionalidade planejada e não ligada.

| Arquivo | Exports | Situação |
|---|---|---|
| `src/components/BridgeStatusBanner.tsx` | (barrel/re-export) | 0 importadores |
| `src/components/LoadingScreen.tsx` | (barrel/re-export) | 0 importadores |
| `src/components/ai/AIChat.tsx` | ChatMessage, ProductMention, AIChatProps, AIChat | só importado por órfão: components/ai/index.ts |
| `src/components/ai/AIRecommendationsPanel.tsx` | AIRecommendationsPanelProps, AIRecommendationsPanel, ProdutoParaSugestao (via diálogo) | em uso por `components/quotes/QuoteAIRecommendationsDialog.tsx` (botão "Sugerir" do orçamento) |
| `src/components/audit/AuditHistory.tsx` | AuditHistory | só importado por órfão: components/audit/index.ts, pages/admin/AdminProductFormPage.tsx |
| `src/components/audit/index.ts` | (barrel/re-export) | 0 importadores |
| `src/components/auth/PasskeyLogin.tsx` | PasskeyLogin | 0 importadores |
| `src/components/auth/QuickTestLogin.tsx` | QuickTestLogin | 0 importadores |
| `src/components/auth/SocialLoginButtons.tsx` | SocialLoginButtons | 0 importadores |
| `src/components/cart/BundleSuggestionCard.tsx` | BundleSuggestionCard | 0 importadores |
| `src/components/cart/CouponInput.tsx` | CouponInput | só importado por órfão: components/cart/MiniCart.tsx |
| `src/components/cart/MiniCart.tsx` | MiniCart | 0 importadores |
| `src/components/categories/CategorySidebarPanel.tsx` | CategorySidebarPanel, default | só importado por órfão: components/categories/index.ts |
| `src/components/categories/CategoryTreeNavigation.tsx` | CategoryTreeNavigation, default | só importado por órfão: components/categories/CategoryTreeNavigator.tsx, components/categories/index.ts |
| `src/components/categories/CategoryTreeNavigator.tsx` | (barrel/re-export) | 0 importadores |
| `src/components/categories/index.ts` | (barrel/re-export) | 0 importadores |
| `src/components/common/GlassElements.tsx` | GlassCard, GlassPanel, GlassOverlay, GlassButton, GlassHeader, GlassSidebar, … | 0 importadores |
| `src/components/common/GlobalMotionOverlay.tsx` | GlobalMotionOverlay | 0 importadores |
| `src/components/common/ImageWithFallback.tsx` | ImageWithFallback | 0 importadores |
| `src/components/common/StatusTimeline.tsx` | StatusTimeline, HorizontalStatusBar, CurrentStatus | 0 importadores |
| `src/components/compare/ComparisonShortcutsCheatsheet.tsx` | ComparisonShortcutsCheatsheet | 0 importadores |
| `src/components/compare/ComparisonWeightsPopover.tsx` | ComparisonWeightsPopover | 0 importadores |
| `src/components/compare/FocusModeToggle.tsx` | useFocusMode, FocusModeToggle | 0 importadores |
| `src/components/compare/HistoricalPriceOverlay.tsx` | HistoricalPriceOverlay | 0 importadores |
| `src/components/compare/ImageZoomCell.tsx` | ImageZoomCell | 0 importadores |
| `src/components/compare/SortableColumnWrapper.tsx` | SortableColumnWrapper | 0 importadores |
| `src/components/effects/MiniConfetti.tsx` | MiniConfetti | só importado por órfão: components/effects/SuccessCelebration.tsx, components/effects/index.ts |
| `src/components/effects/SkeletonTransition.tsx` | SkeletonTransition | 0 importadores |
| `src/components/effects/SuccessCelebration.tsx` | SuccessCelebration | só importado por órfão: components/effects/index.ts |
| `src/components/effects/index.ts` | (barrel/re-export) | 0 importadores |
| `src/components/engraving/PricingPanel.tsx` | PricingPanel | só importado por órfão: pages/EngravingRegistrationPage.tsx |
| `src/components/engraving/TechniquesPanel.tsx` | TechniquesPanel | só importado por órfão: pages/EngravingRegistrationPage.tsx |
| `src/components/favorites/QuickListPicker.tsx` | QuickListPicker | 0 importadores |
| `src/components/filters/FilterSection.tsx` | FilterSection | 0 importadores |
| `src/components/filters/SavedFilters.tsx` | SavedFilter, SavedFiltersProps, useSavedFilters, SavedFilters, FilterChipProps, FilterChip, … | só importado por órfão: components/filters/index.ts |
| `src/components/filters/index.ts` | (barrel/re-export) | 0 importadores |
| `src/components/goals/SalesGoalsCard.tsx` | SalesGoalsCard | 0 importadores |
| `src/components/kit-builder/KitComparisonDialog.tsx` | KitComparisonDialog | 0 importadores |
| `src/components/layout/LayoutComponents.tsx` | Container, Section, Grid, Stack, Divider, Spacer, … | só importado por órfão: components/layout/index.ts |
| `src/components/layout/PageHeader.tsx` | PageHeader, PageHeaderCompact | 0 importadores |
| `src/components/layout/PanelComponents.tsx` | SidePanel, CollapsibleSidebar, ResizablePanelGroup, ExpandablePanel | só importado por órfão: components/layout/index.ts |
| `src/components/layout/index.ts` | (barrel/re-export) | 0 importadores |
| `src/components/loading/LoadingOverlay.tsx` | LoadingOverlay, Spinner, LoadingDots, ProgressLoader | só importado por órfão: components/loading/index.ts |
| `src/components/loading/SkeletonShimmer.tsx` | SkeletonShimmer, TextSkeleton, CardSkeleton, TableRowSkeleton, TableSkeleton, AvatarSkeleton, … | só importado por órfão: components/loading/index.ts |
| `src/components/loading/index.ts` | (barrel/re-export) | 0 importadores |
| `src/components/mobile/index.ts` | (barrel/re-export) | 0 importadores |
| `src/components/navigation/Breadcrumbs.tsx` | BreadcrumbItem, Breadcrumbs, useBreadcrumbs | só importado por órfão: components/layout/PageHeader.tsx |
| `src/components/navigation/DynamicBreadcrumbs.tsx` | DynamicBreadcrumbs, CompactBreadcrumbs | 0 importadores |
| `src/components/navigation/FlowProgressBar.tsx` | FlowProgressBar | 0 importadores |
| `src/components/novelties/NoveltiesSection.tsx` | NoveltiesSection | 0 importadores |
| `src/components/onboarding/RestartTourButton.tsx` | RestartTourButton | só importado por órfão: components/onboarding/index.ts |
| `src/components/onboarding/index.ts` | (barrel/re-export) | 0 importadores |
| `src/components/orders/MultiLevelTracker.tsx` | MultiLevelTracker | só importado por órfão: components/orders/OrderTrackingTimeline.tsx |
| `src/components/orders/OrderEmptyState.tsx` | OrderEmptyState | 0 importadores |
| `src/components/orders/OrderSkeletonCard.tsx` | OrderSkeletonCard | 0 importadores |
| `src/components/orders/OrderTrackingTimeline.tsx` | OrderTrackingTimeline | 0 importadores |
| `src/components/orders/PilotApprovalPanel.tsx` | PilotApprovalPanel | 0 importadores |
| `src/components/orders/RevisionRequest.tsx` | RevisionRequest | 0 importadores |
| `src/components/personalization/TechniqueSLACard.tsx` | TechniqueSLACard | só importado por órfão: components/personalization/index.ts |
| `src/components/personalization/TechniqueSelector.tsx` | TechniqueSelector | só importado por órfão: components/personalization/index.ts |
| `src/components/personalization/ThemeCustomization.tsx` | ThemeCustomizationValue, ThemeCustomization | 0 importadores |
| `src/components/personalization/index.ts` | (barrel/re-export) | 0 importadores |
| `src/components/pricing/index.ts` | (barrel/re-export) | 0 importadores |
| `src/components/pricing/simulator/PriceResultV51.tsx` | PriceResultV51, QuoteCodeBadge | só importado por órfão: components/pricing/simulator/index.ts |
| `src/components/pricing/simulator/QuantityAndResult.tsx` | QuantityAndResult | só importado por órfão: components/pricing/simulator/index.ts |
| `src/components/pricing/simulator/StepIndicator.tsx` | StepIndicator | só importado por órfão: components/pricing/simulator/index.ts |
| `src/components/pricing/simulator/upsell/UpsellPlusPlus.tsx` | UpsellPlusPlus, default | só importado por órfão: components/pricing/simulator/upsell/index.ts |
| `src/components/pricing/simulator/upsell/index.ts` | (barrel/re-export) | só importado por órfão: components/pricing/simulator/index.ts |
| `src/components/pricing/simulator/upsell/upsell-engine.ts` | UpsellType, UpsellPriority, UpsellSuggestion, QUANTITY_TIERS, generateSuggestions | só importado por órfão: components/pricing/simulator/upsell/UpsellPlusPlus.tsx, components/pricing/simulator/upsell/index.ts |
| `src/components/products/EnhancedProductCard.tsx` | EnhancedProductCard | só importado por órfão: components/products/index.ts |
| `src/components/products/KitVisualComposition.tsx` | KitItem, KitVisualComposition | 0 importadores |
| `src/components/products/PriceHistoryChart.tsx` | PricePoint, PriceHistoryChart | 0 importadores |
| `src/components/products/ProductHoverPreview.tsx` | ProductHoverPreview | só importado por órfão: components/products/index.ts |
| `src/components/products/ProductIntelligence.tsx` | ProductIntelligence | só importado por órfão: components/products/index.ts |
| `src/components/products/ProductSectionNav.tsx` | ProductSectionNav | 0 importadores |
| `src/components/products/ProductVariations.tsx` | ProductVariation, ProductVariations | 0 importadores |
| `src/components/products/RecentlyViewedBar.tsx` | RecentlyViewedBar | só importado por órfão: components/products/index.ts |
| `src/components/products/RelatedProducts.tsx` | RelatedProducts, RecommendedProducts | só importado por órfão: components/products/index.ts |
| `src/components/products/VariantGridMatrix.tsx` | VariantGridItem, BulkAction, VariantGridMatrix | só importado por órfão: components/admin/products/ProductVariantsSection.tsx, components/admin/products/useProductVariants.ts |
| `src/components/products/ZoomableGallery.tsx` | ZoomableGallery | só importado por órfão: components/products/index.ts |
| `src/components/products/customization/ConfigurationPanel.tsx` | ConfigurationPanel | só importado por órfão: components/products/customization/LocationCard.tsx |
| `src/components/products/customization/LocationCard.tsx` | LocationGroupData, LocationCard | só importado por órfão: components/products/customization/index.ts |
| `src/components/products/customization/TechniqueOption.tsx` | TechniqueOptionProps, TechniqueOption | só importado por órfão: components/products/customization/LocationCard.tsx, components/products/customization/index.ts |
| `src/components/products/customization/VariationSelector.tsx` | VariationSelector | só importado por órfão: components/products/customization/LocationCard.tsx |
| `src/components/products/customization/index.ts` | (barrel/re-export) | 0 importadores |
| `src/components/products/index.ts` | (barrel/re-export) | 0 importadores |
| `src/components/products/variant-grid/BulkToolbar.tsx` | BulkToolbar | só importado por órfão: components/products/VariantGridMatrix.tsx |
| `src/components/products/variant-grid/VariantGridHelpers.ts` | SIZE_ORDER, getSizeOrder, isLightColor, formatStock, stockColor | só importado por órfão: components/products/VariantGridMatrix.tsx |
| `src/components/products/zoomable-gallery/GalleryThumbnails.tsx` | GalleryThumbnails, FullscreenThumbnails, BlurThumb | só importado por órfão: components/products/ZoomableGallery.tsx |
| `src/components/products/zoomable-gallery/GalleryToolbar.tsx` | GalleryToolbar | só importado por órfão: components/products/ZoomableGallery.tsx |
| `src/components/products/zoomable-gallery/useGalleryZoom.ts` | useGalleryZoom | só importado por órfão: components/products/ZoomableGallery.tsx |
| `src/components/quote/MarginInsightBadge.tsx` | MarginInsightBadge | 0 importadores |
| `src/components/quotes/ClientPicker.tsx` | ClientData, ClientPicker | 0 importadores |
| `src/components/quotes/ItemsListEditor.tsx` | QuoteItemRow, ItemsListEditor | 0 importadores |
| `src/components/quotes/OneClickReorderQuote.tsx` | OneClickReorderQuote | só importado por órfão: components/quotes/QuoteCard.tsx |
| `src/components/quotes/QuoteCard.tsx` | QuoteCardData, QuoteCard | 0 importadores |
| `src/components/quotes/QuoteFilters.tsx` | QuoteFiltersValue, QuoteFilters | 0 importadores |
| `src/components/quotes/QuoteItemsList.tsx` | QuoteItemsList | 0 importadores |
| `src/components/quotes/QuoteMetricsDashboard.tsx` | QuoteMetricsDashboard | 0 importadores |
| `src/components/quotes/QuotePersonalizationSelector.tsx` | QuotePersonalizationSelector | 0 importadores |
| `src/components/quotes/QuoteShareDialog.tsx` | QuoteShareDialog | 0 importadores |
| `src/components/quotes/QuoteTemplatePicker.tsx` | QuoteTemplatePicker | 0 importadores |
| `src/components/ramo-atividade/index.ts` | (barrel/re-export) | 0 importadores |
| `src/components/search/AdvancedSearch.tsx` | AdvancedSearch | só importado por órfão: components/search/index.ts |
| `src/components/search/GlobalSearch.tsx` | GlobalSearch, useGlobalSearch | 0 importadores |
| `src/components/search/SearchWithSuggestions.tsx` | SearchWithSuggestions | só importado por órfão: components/search/index.ts |
| `src/components/search/SmartSuggestions.tsx` | SmartSuggestions, InlineSuggestions, SmartFilters | 0 importadores |
| `src/components/search/VisualSearchButton.tsx` | VisualSearchButton | só importado por órfão: components/search/AdvancedSearch.tsx, components/search/index.ts |
| `src/components/search/voice/VoiceOverlaySections.tsx` | VoiceSuggestions, VoiceTextInput, VoiceOverlayFooter | 0 importadores |
| `src/components/simulation/SimulationPriceSourceBadge.tsx` | SimulationPriceSourceBadgeProps, SimulationPriceSourceBadge | 0 importadores |
| `src/components/simulator/MockupPreview.tsx` | MockupPreview | 0 importadores |
| `src/components/simulator/NicheRecommendationBadge.tsx` | NicheRecommendationBadge, useNicheRecommendations | 0 importadores |
| `src/components/simulator/ScenarioComparison.tsx` | SimulationScenario, ScenarioComparison | só importado por órfão: hooks/useSimulation.ts |
| `src/components/simulator/StockAlert.tsx` | StockAlert, StockBadge | 0 importadores |
| `src/components/simulator/TechniqueCard.tsx` | TechniqueCard | 0 importadores |
| `src/components/simulator/TechniqueCardHelpers.tsx` | TECHNIQUE_THUMBNAILS, getTechniqueStyle, getTechniqueThumbnail, getSlaInfo, TechniquePreview | só importado por órfão: components/simulator/TechniqueCard.tsx |
| `src/components/ui/DataCard.tsx` | DataCard, DataCardGrid, MiniStatCard | só importado por órfão: components/ui/index.ts |
| `src/components/ui/FocusTrap.tsx` | FocusTrap, useFocusTrap, AccessibleModal | só importado por órfão: components/ui/index.ts |
| `src/components/ui/LoadingButton.tsx` | LoadingButton, IconButton | só importado por órfão: components/ui/index.ts |
| `src/components/ui/LoadingOverlay.tsx` | LoadingOverlay, InlineLoader, SkeletonPulse, default | só importado por órfão: components/ui/index.ts |
| `src/components/ui/LoadingScreen.tsx` | default | só importado por órfão: components/LoadingScreen.tsx |
| `src/components/ui/LoadingState.tsx` | LoadingState, LoadingSkeleton, LoadingCard, LoadingTable, LoadingButton | só importado por órfão: components/ui/index.ts |
| `src/components/ui/Sparkline.tsx` | Sparkline | só importado por órfão: components/ui/index.ts |
| `src/components/ui/StatusBadge.tsx` | StatusBadge, mapToStatus | só importado por órfão: components/ui/index.ts |
| `src/components/ui/UrgencyBadge.tsx` | UrgencyBadge, LimitedStockBadge, TrendingBadge, FlashSaleBadge, LastUnitsBadge | só importado por órfão: components/ui/index.ts |
| `src/components/ui/carousel.tsx` | CarouselApi, Carousel, CarouselContent, CarouselItem, CarouselPrevious, CarouselNext | só importado por órfão: components/ui/index.ts |
| `src/components/ui/index.ts` | (barrel/re-export) | 0 importadores |
| `src/components/ui/input-otp.tsx` | InputOTP, InputOTPGroup, InputOTPSlot, InputOTPSeparator | só importado por órfão: components/ui/index.ts |
| `src/components/ui/pagination.tsx` | Pagination, PaginationContent, PaginationEllipsis, PaginationItem, PaginationLink, PaginationNext, … | só importado por órfão: components/ui/index.ts |
| `src/hooks/gravacao/gravacao-constants.ts` | TECHNIQUE_COLORS, TECHNIQUE_ICONS, AREA_SHAPES, QUANTITY_TIERS_REFERENCE, getTechniqueColor, getTechniqueIcon, … | só importado por órfão: hooks/useGravacaoV2.ts |
| `src/hooks/gravacao/index.ts` | (barrel/re-export) | 0 importadores |
| `src/hooks/gravacao/useFornecedoresGravacao.ts` | useFornecedoresGravacao | só importado por órfão: hooks/gravacao/index.ts |
| `src/hooks/gravacao/useTecnicasGravacao.ts` | useTecnicasGravacao, useTecnicaGravacao | só importado por órfão: hooks/gravacao/index.ts |
| `src/hooks/gravacao/useVariantesGravacao.ts` | useVariantesGravacao | só importado por órfão: hooks/gravacao/index.ts |
| `src/hooks/simulation/simulationClipboard.ts` | formatCurrency, copyOptionToClipboard, copyAllOptionsToClipboard | só importado por órfão: hooks/useSimulation.ts |
| `src/hooks/simulation/simulationPriceFetcher.ts` | fetchOptionForTechnique, fetchAllOptions | só importado por órfão: hooks/useSimulation.ts |
| `src/hooks/simulator/index.ts` | (barrel/re-export) | 0 importadores |
| `src/hooks/useAccessSecurity.ts` | (barrel/re-export) | 0 importadores |
| `src/hooks/useCategoriesTree.ts` | CategoryTreeItem, CategoryNode, CategoryOption, useCategoriesTree, useCategorySelection | só importado por órfão: components/categories/CategorySidebarPanel.tsx, components/categories/CategoryTreeNavigation.tsx |
| `src/hooks/useColors.ts` | (barrel/re-export) | 0 importadores |
| `src/hooks/useComparison.ts` | useComparison | 0 importadores |
| `src/hooks/useComparisonWeights.ts` | ComparisonWeights, DEFAULT_WEIGHTS, useComparisonWeights | só importado por órfão: components/compare/ComparisonWeightsPopover.tsx |
| `src/hooks/useFavorites.ts` | FavoriteItem, useFavorites | só importado por órfão:  |
| `src/hooks/useInfiniteScroll.ts` | useInfiniteScroll | 0 importadores |
| `src/hooks/usePrintAreas.ts` | usePrintAreas, useTechniques, useTechniqueStats, useHasPrintAreas | só importado por órfão: hooks/tecnicas/index.ts |
| `src/hooks/useProductSeoAI.ts` | useProductSeoAI | só importado por órfão: components/admin/products/ProductFormFullscreen.tsx |
| `src/hooks/useProductSupplierSources.ts` | SupplierSource, SupplierSourceInput, useProductSupplierSources | só importado por órfão: components/admin/products/sections/ProductSupplierSection.tsx |
| `src/hooks/useProdutoPersonalizacao.ts` | ComponentLocation, ComponentWithLocations, useProdutoPersonalizacao | 0 importadores |
| `src/hooks/useProdutoRamoAtividade.ts` | ProdutoRamo, useProdutoRamoAtividade | 0 importadores |
| `src/hooks/useQuotes.ts` | (barrel/re-export) | 0 importadores |
| `src/hooks/useRecentProducts.ts` | RecentProduct, useRecentProducts | 0 importadores |
| `src/hooks/useRecentlyViewed.ts` | useRecentlyViewed | 0 importadores |
| `src/hooks/useSalesGoals.ts` | SalesGoal, CreateGoalInput, useSalesGoals | só importado por órfão: components/goals/SalesGoalsCard.tsx |
| `src/hooks/useSimulation.ts` | useSimulation | só importado por órfão: components/simulator/ScenarioComparison.tsx, components/simulator/TechniqueCard.tsx |
| `src/hooks/useSimulatorPreferences.ts` | useSimulatorPreferences | só importado por órfão: hooks/useSimulation.ts |
| `src/hooks/useSupplierFiscalData.ts` | SupplierFiscalData, FiscalOverrideInput, useSupplierFiscalData | só importado por órfão: components/admin/products/SupplierFiscalInfo.tsx |
| `src/hooks/useTechniquePricingOptions.ts` | ColorOption, SizeOption, TechniquePricingInfo, useTechniquePricingOptions, useMultipleTechniquePricing | só importado por órfão: components/simulator/TechniqueCard.tsx, hooks/useSimulation.ts |
| `src/hooks/useTechniqueRecommendations.ts` | TechniqueRecommendation, TechniqueWithRecommendation, UseTechniqueRecommendationsResult, useTechniqueRecommendations, SortOption, sortTechniques | só importado por órfão: components/simulator/TechniqueCard.tsx, components/simulator/TechniqueCardHelpers.tsx |
| `src/hooks/useTransactionalEmail.ts` | EmailEventType, sendTransactionalEmail | 0 importadores |
| `src/integrations/lovable/index.ts` | lovable | só importado por órfão: components/auth/SocialLoginButtons.tsx |
| `src/lib/admin-export-utils.ts` | exportToExcel, importFromExcel | 0 importadores |
| `src/lib/audit-logger.ts` | logAdminAction | 0 importadores |
| `src/lib/export-collection-pdf.ts` | exportCollectionPDF | 0 importadores |
| `src/lib/feature-flags.ts` | FeatureFlag, isFeatureEnabled, setFeatureFlag, getAllFlags, getFlagRegistry, isUserInCanary | 0 importadores |
| `src/lib/kit-builder/mock-data.ts` | MOCK_BOXES, MOCK_ITEMS | só importado por órfão: lib/kit-builder/index.ts |
| `src/lib/navigation/filter-dev-only-items.ts` | NavFlagItem, NavRoles, isItemVisibleForRoles, filterDevOnlyItems | 0 importadores |
| `src/lib/pdf/whitelabel-comparison.ts` | ClientBranding, fetchClientBranding, exportWhitelabelComparisonPDF | 0 importadores |
| `src/lib/personalization/adapters/print-area.adapter.ts` | NormalizedPrintAreaRow, adaptPrintAreaRow, adaptPrintAreaRows | só importado por órfão: lib/personalization/adapters/index.ts |
| `src/lib/personalization/repositories/priceTable.repository.ts` | PriceTableFilters, PriceTableOrderBy, PriceTableQueryOptions, findAll, findById, findByCodeOption, … | só importado por órfão: lib/personalization/index.ts, lib/personalization/repositories/index.ts |
| `src/lib/personalization/repositories/technique.repository.ts` | TechniqueFilters, TechniqueOrderBy, TechniqueQueryOptions, findAll, findById, findByCode, … | só importado por órfão: lib/personalization/index.ts, lib/personalization/repositories/index.ts |
| `src/lib/personalization/services/pricing.service.ts` | PricingRequest, PricingResponse, BatchPricingRequest, BatchPricingResponse, ComparisonRequest, ComparisonResponse, … | só importado por órfão: lib/personalization/index.ts, lib/personalization/services/index.ts |
| `src/lib/print-area-grouping.ts` | groupPrintAreasByComponent, getUniqueTechniques, filterGroupsByTechnique, filterGroupsByComponent, FlattenedTechnique, flattenTechniques, … | 0 importadores |
| `src/lib/security/file-validation.ts` | ValidationResult, ValidationOptions, validateFile | só importado por órfão: components/admin/ImageUploadButton.tsx |
| `src/lib/storage-resilience.ts` | resilientUpload, getResilientUrl | 0 importadores |
| `src/lib/system/dev-infra-messages.ts` | shouldShowDevInfraMessages | 0 importadores |
| `src/lib/validations/authSchema.ts` | loginSchema, signupSchema, forgotPasswordSchema, resetPasswordSchema, LoginFormData, SignupFormData, … | só importado por órfão: lib/validations/index.ts |
| `src/lib/validations/goalSchema.ts` | salesGoalSchema, SalesGoalFormData | só importado por órfão: lib/validations/index.ts |
| `src/lib/validations/profileSchema.ts` | profileSchema, ProfileFormData | só importado por órfão: lib/validations/index.ts |
| `src/pages/EngravingRegistrationPage.tsx` | EngravingRegistrationContent | só importado por órfão: pages/admin/AdminCadastrosPage.tsx |
| `src/pages/GestorApprovalsPage.tsx` | default | 0 importadores |
| `src/pages/PWAInstallPage.tsx` | default | 0 importadores |
| `src/pages/PersonalizationSimulator.tsx` | default | 0 importadores |
| `src/pages/PublicQuoteApprovalPage.tsx` | default | 0 importadores |
| `src/pages/QAPage.tsx` | default | 0 importadores |
| `src/pages/public-approval/PublicQuoteItems.tsx` | PublicQuoteItemsList, PublicQuoteTotals | só importado por órfão: pages/PublicQuoteApprovalPage.tsx |
| `src/pages/public-approval/PublicQuoteStatusScreens.tsx` | LoadingScreen, ExpiredScreen, AlreadyRespondedScreen, ErrorScreen, SubmittedScreen | só importado por órfão: pages/PublicQuoteApprovalPage.tsx |
| `src/pages/public-approval/usePublicQuoteApproval.ts` | PublicSeller, AlreadyRespondedData, QuoteData, SignatureReceipt, PublicQuoteApprovalState, usePublicQuoteApproval, … | só importado por órfão: pages/PublicQuoteApprovalPage.tsx, pages/public-approval/PublicQuoteStatusScreens.tsx |
| `src/pages/quotes/QuoteApprovalHistoryPage.tsx` | default | 0 importadores |
| `src/services/encryption.ts` | encryptData, decryptData, protectPII, revealPII | 0 importadores |
| `src/types/external-db.ts` | ExternalProduct, ExternalTechnique, ExternalPrintArea, MockupTechnique | só importado por órfão: components/personalization/TechniqueSLACard.tsx, components/personalization/TechniqueSelector.tsx |
| `src/types/gravacao-database.ts` | TecnicaGravacao, TecnicaGravacaoVariante, FornecedorGravacao, TecnicaFaixaArea, TecnicaFaixaPontos, HotStampingFitaOpcao, … | só importado por órfão: hooks/gravacao/useFornecedoresGravacao.ts, hooks/gravacao/useTecnicasGravacao.ts |
| `src/types/index.ts` | (barrel/re-export) | 0 importadores |
| `src/types/mockup.ts` | MockupDraft, PersonalizationArea, LogoData, GeneratedMockup | só importado por órfão: types/index.ts |
| `src/types/product.ts` | Product, ProductColor, ProductVariation, KitItem, ProductMetadata, ProductFilters, … | só importado por órfão: types/index.ts |
| `src/types/quote.ts` | QuoteStatus, ClientResponse, Quote, QuoteItem, QuoteWithItems, QuoteInput, … | só importado por órfão: types/index.ts |
| `src/types/simulation.ts` | Technique | só importado por órfão: components/simulation/SimulationPriceSourceBadge.tsx, components/simulator/MockupPreview.tsx |
| `src/utils/campaignExport.ts` | CampaignExportRow, campaignRowsToCsv | só importado por órfão: pages/admin/AdminCampanhasPage.tsx |
| `src/utils/cnpj-lookup.ts` | CnpjData, fetchCnpjData | só importado por órfão: components/admin/products/new-supplier/useNewSupplierForm.ts, components/admin/suppliers-manager/useSuppliersManager.ts |
| `src/utils/formatters.ts` | formatCurrency, formatDate, formatCNPJ, formatPhone | 0 importadores |
| `src/utils/masks.ts` | maskCnpj, maskPhone, validateCnpj, maskCep, ESTADOS_BR | só importado por órfão: components/admin/products/new-supplier/tabs/AddressTab.tsx, components/admin/products/new-supplier/tabs/BasicDataTab.tsx |
| `src/utils/pixMask.ts` | applyPixMask, validateCpfDigits, validateCnpjDigits, validatePixKey, pixPlaceholder | só importado por órfão: components/admin/products/NewSupplierDialog.tsx, components/admin/products/new-supplier/useNewSupplierForm.ts |
| `src/utils/productPdfExport.ts` | exportProductPdf | só importado por órfão: pages/admin/AdminProductFormPage.tsx |
| `src/utils/quote-data-mapper.ts` | mapQuoteToProposalData | 0 importadores |
| `src/utils/quotePdfUtils.ts` | generateQuotePDF | 0 importadores |
| `src/utils/viacep.ts` | ViaCepResult, fetchAddressByCep | só importado por órfão: components/admin/products/new-supplier/useNewSupplierForm.ts, components/admin/suppliers-manager/useSuppliersManager.ts |

Arquivo importado **somente por teste**: `src/hooks/useFavorites.ts` (export `useFavorites`, importado só em `src/tests/hooks/useFavorites.test.ts`). O app usa `stores/useFavoritesStore`.

### B. Exports sem nenhuma referência fora do próprio arquivo (hooks, services e libs selecionadas, em arquivos alcançáveis)

Método: `<scripts-da-auditoria>/unused-exports.mjs` monta um índice de tokens de todos os arquivos não-teste de `src/`. Abaixo estão os exports (`function`, `const`, `class`, `enum`) cujo nome não aparece em nenhum outro arquivo e não tem uso interno. A lista completa (298 entradas, incluindo `components/` e `lib/`) está em `<scripts-da-auditoria>/unused-exports.txt`.

| Arquivo:linha | Export |
|---|---|
| `src/hooks/admin/useAuditLog.ts:228` | fetchAllAuditLogs |
| `src/hooks/intelligence/intelligenceHelpers.ts:18` | filterByProductIds |
| `src/hooks/orders/extensions/useOrderPayments.ts:35` | getSicoobFinancialDate |
| `src/hooks/orders/useOrderNotifications.ts:21` | useOrderStatusNotifications |
| `src/hooks/quotes/quoteHelpers.ts:145` | buildItemsInsertPayload |
| `src/hooks/quotes/quoteHelpers.ts:177` | buildPersonalizationsInsertPayload |
| `src/hooks/useAiUsage.ts:113` | useAiQuotaStatus |
| `src/hooks/useColorSystem.ts:170` | useColorGroups |
| `src/hooks/useColorSystem.ts:186` | useColorNuances |
| `src/hooks/useColorSystem.ts:199` | useColorVariations |
| `src/hooks/useColorSystem.ts:235` | findGroupBySlug |
| `src/hooks/useColorSystem.ts:242` | findVariationBySlug |
| `src/hooks/useCommemorativeDates.ts:127` | useProductsByCommemorativeDate |
| `src/hooks/useCommemorativeDates.ts:150` | useCommemorativeDateColorGroups |
| `src/hooks/useCommercialIntelligence.ts:335` | useOpportunities |
| `src/hooks/useCommercialIntelligence.ts:377` | useRevenueTrend |
| `src/hooks/useCrmCompanies.ts:72` | useCrmCompaniesLegacy |
| `src/hooks/useCrmCompanies.ts:84` | useCrmCompanyLegacy |
| `src/hooks/useCrmCompanies.ts:141` | useCrmCustomer |
| `src/hooks/useCustomizationPrice.ts:37` | useCustomizationPriceCalculator |
| `src/hooks/useExternalCategoriesQuery.ts:78` | useCategoryById |
| `src/hooks/useExternalCategoriesQuery.ts:88` | useCategoriesByIds |
| `src/hooks/useExternalDatabase.ts:244` | useExternalProductVariants |
| `src/hooks/useExternalDatabase.ts:264` | useExternalSupplierAttributeDefinitions |
| `src/hooks/useExternalDatabase.ts:268` | useExternalSupplierProductAttributes |
| `src/hooks/useExternalDatabase.ts:272` | useExternalProductSuppliers |
| `src/hooks/useExternalDatabase.ts:280` | useExternalPriceTables |
| `src/hooks/useExternalDatabase.ts:317` | useExternalClientContacts |
| `src/hooks/useExternalDatabase.ts:321` | useExternalOrganizations |
| `src/hooks/useExternalDatabase.ts:329` | useExternalRamosAtividadeFilho |
| `src/hooks/useExternalDatabase.ts:347` | useExternalMaterialGroups |
| `src/hooks/useExternalDatabase.ts:351` | useExternalMaterialTypes |
| `src/hooks/useExternalDatabase.ts:355` | useExternalColorGroups |
| `src/hooks/useExternalDatabase.ts:359` | useExternalColorVariations |
| `src/hooks/useExternalSimulator.ts:210` | useExternalProduct |
| `src/hooks/useExternalSimulator.ts:322` | useExternalProductsList |
| `src/hooks/useFavoriteReactions.ts:81` | useMyListReactions |
| `src/hooks/useGenericFuzzySearch.ts:139` | useQuoteFuzzySearch |
| `src/hooks/useGravacaoPriceV2.ts:292` | useProductPrintAreasV2 |
| `src/hooks/useGravacaoPriceV2.ts:320` | useCustomizationPriceV2 |
| `src/hooks/useGravacaoPriceV2.ts:398` | calculateCustomizationPrice |
| `src/hooks/useGravacaoPriceV2.ts:418` | getColorSelectorConfig |
| `src/hooks/useMaterialTypes.ts:38` | useMaterialTypesByGroup |
| `src/hooks/useMaterialTypes.ts:103` | useMaterialSearch |
| `src/hooks/useNovelties.ts:209` | useExpiringNovelties |
| `src/hooks/useNovelties.ts:382` | useNoveltyCount |
| `src/hooks/useNovelties.ts:407` | useIsProductNovelty |
| `src/hooks/useProductFuzzySearch.ts:65` | looksLikeProductCode |
| `src/hooks/useProductImages.ts:142` | transformToDisplayImages |
| `src/hooks/useProductImages.ts:155` | getPrimaryImageUrl |
| `src/hooks/useProductImages.ts:167` | getImageUrls |
| `src/hooks/useProductImages.ts:195` | useProductImagesBatch |
| `src/hooks/useProductImages.ts:210` | usePrimaryImage |
| `src/hooks/useProducts.ts:122` | useRelatedProducts |
| `src/hooks/useProductsByCategory.ts:125` | useCategoryDescendants |
| `src/hooks/useRamoAtividade.ts:16` | useRamosAtividade |
| `src/hooks/useRamoAtividade.ts:54` | useCreateRamoAtividade |
| `src/hooks/useRamoAtividade.ts:72` | useUpdateRamoAtividade |
| `src/hooks/useRamoAtividade.ts:90` | useDeleteRamoAtividade |
| `src/hooks/useRamoAtividade.ts:108` | useToggleRamoAtividade |
| `src/hooks/useRamoAtividadeFilho.ts:16` | useSegmentos |
| `src/hooks/useRamoAtividadeFilho.ts:27` | useSegmentosPorRamo |
| `src/hooks/useRamoAtividadeFilho.ts:60` | useSegmento |
| `src/hooks/useRamoAtividadeFilho.ts:76` | useCreateSegmento |
| `src/hooks/useRamoAtividadeFilho.ts:95` | useUpdateSegmento |
| `src/hooks/useRamoAtividadeFilho.ts:113` | useDeleteSegmento |
| `src/hooks/useRamoAtividadeFilho.ts:132` | useToggleSegmento |
| `src/hooks/useReplenishments.ts:329` | useReplenishmentCount |
| `src/hooks/useSupplierComparison.ts:105` | getSupplierProductsInCategory |
| `src/hooks/useTecnicasUnificadas.ts:91` | useTecnicaUnificada |
| `src/hooks/useTecnicasUnificadas.ts:96` | useTecnicaPorCodigo |
| `src/hooks/useTecnicasUnificadas.ts:176` | calculatePriceForQuantityLegacy |
| `src/hooks/useVariantStock.ts:263` | useProductVariantStock |
| `src/lib/crm-db.ts:333` | insertCrm |
| `src/lib/crm-db.ts:350` | updateCrm |
| `src/lib/crm-db.ts:369` | updateCrmByFilter |
| `src/lib/crm-db.ts:388` | deleteCrm |
| `src/lib/crm-db.ts:402` | deleteCrmByFilter |
| `src/lib/sentry.ts:115` | setSentryUser |
| `src/lib/sentry.ts:130` | getSentryErrorBoundary |
| `src/lib/sw-register.ts:57` | unregisterServiceWorker |
| `src/lib/sw-register.ts:70` | isPWA |
| `src/lib/sw-register.ts:78` | requestNotificationPermission |
| `src/lib/theme-presets.ts:1030` | exportThemeConfig |
| `src/lib/theme-presets.ts:1034` | importThemeConfig |
| `src/utils/excelExport.ts:135` | exportMultipleSheets |
| `src/utils/excelExport.ts:223` | formatPercentage |
| `src/utils/excelExport.ts:230` | formatStatus |
| `src/utils/resilience.ts:90` | erpCircuitBreaker |
| `src/utils/resilience.ts:91` | aiCircuitBreaker |
| `src/utils/resilience.ts:96` | databaseCircuitBreaker |
| `src/utils/templateExport.ts:91` | readTemplateFile |

### C. Links internos para rotas inexistentes (todo o `src/`)

| Destino | Origem |
|---|---|
| `/kit-builder` | `components/products/ProductCategoryBadges.tsx:77` |
| `/catalogo` | `pages/OrdersPage.tsx:256`, `components/command/commandActions.tsx:100`, mais 7 fora da fatia (FE-003) |
| `/cliente/:id` | `components/search/useGlobalSearch.ts:352` |
| `/checkout` | `components/cart/MiniCart.tsx:128` (órfão) |
| `/instalar` | `components/layout/Header.tsx:118` |
| `/tecnicas`, `/datas-comemorativas`, `/relatorios`, `/ajuda` | `components/command/commandActions.tsx:129,165,174,241` |
| `/admin/newsletter`, `/admin/campanhas`, `/admin/qa/release-evidences`, `/admin/seguranca/rls` | `components/layout/SidebarReorganized.tsx:227,228,250,253` |
| `/admin/empresas`, `/admin/configuracoes` | `components/access/DevAccessDeniedPage.tsx:66-67` |
| `/auth/callback` | `components/auth/SocialLoginButtons.tsx:24` (órfão), `lib/rbac/route-matrix.ts:55` |
| `/admin/usuarios/promover` | `lib/rbac/route-matrix.ts:73`, `pages/admin/AdminUsuariosPage.tsx:354` (fora da fatia) |
| `/carrinhos/:cartId` | `components/cart/cart-utils/CartExport.ts:78` |
| `/bi`, `/produtos/1..5` | `components/search/GlobalSearch.tsx:59,74`, `SmartSuggestions.tsx:59-94` (órfãos) |
| Fora da fatia | `/admin` (`components/security/MfaEnrollmentDialog.tsx:272`), `/admin/auditoria/enterprise` (`pages/admin/AdminAuditPage.tsx:231`), `/admin/cadastros/produto[/novo]` (`components/admin/products/useProductsManager.ts:316-317`, `pages/admin/AdminProductFormPage.tsx:206,250`), `/admin/descontos` (`components/dashboard/MyDiscountRequestsWidget.tsx:109`) |

### D. `state` ou parâmetros de navegação enviados e não consumidos

| Produtor | Payload | Consumidor esperado | Situação |
|---|---|---|---|
| `pages/CollectionDetailPage.tsx:107,153`, `pages/collections/useCollectionsPageState.ts:183` | `state.fromCollection/preloadProducts/clientId/clientName` | `hooks/quote/useQuoteInitialization.ts` | ignorado (FE-060) |
| `components/pricing/ProductPriceSimulator.tsx:340`, `components/pricing/QuantityPriceCalculator.tsx:67` | `/orcamentos` + `state.fromSimulator/product/...` | lista de orçamentos | ignorado (FE-087) |
| `pages/trends/TrendsCharts.tsx:185` | `/orcamentos/novo?produto=` | `useQuoteInitialization` (lê só `items[]`) | ignorado (FE-087) |
| `components/expert/chat/useExpertChat.ts` | `/orcamentos/novo?edit=` | — | ignorado (fora da fatia) |
| `components/products/ProductCategoryBadges.tsx:76` | `/mockup-generator` + `state.preSelectedProduct` | `hooks/useMockupGenerator.ts:159` (lê `?product_id`) | ignorado (FE-131) |
| `components/dashboard/UpcomingDatesWidget.tsx:33` | `/filtros?data=` | `pages/filters/filters-page-helpers.ts` (lê `datasComemorativas`) | ignorado (FE-022) |
| `components/command/commandActions.tsx:184-187` | `CustomEvent('export-pdf')` | — | sem ouvinte (FE-007) |

## Fontes lidas

- Raiz e documentos: `AGENTS.md`, `README.md`, `index.html`, `vite.config.ts`, `tsconfig.json`, `tsconfig.app.json`, `.env.production.example`, `.env.e2e.example`, `public/manifest.json`, `public/sw.js`, `docs/ROUTES.md`, `docs/INVENTARIO_FUNCIONALIDADES_v2.md`, `docs/SCOPE_ALIGNMENT.md`, `docs/MODULES.md`, `docs/AUTH_PASSKEYS.md`, `docs/EXCEL_INTEGRATION_GUIDE.md`, `docs/execucao/decisoes_pendentes.md`, `docs/execucao/fechamento-tecnico-2026-10-08.md`.
- Entrada e rotas: `src/main.tsx`, `src/App.tsx`, `src/AuthEntry.tsx`, `src/routes/config/{public,products,quotes,tools,admin,dev,sicoob,sicoob-rbac}.ts`, `src/lib/rbac/route-matrix.ts`, `src/lib/navigation/{restricted-routes,filter-dev-only-items}.ts`, `src/lib/access/role-policy.ts`, `src/lib/auth/auth-utils.ts`.
- Layout e navegação: `src/components/layout/{MainLayout,Header,SidebarReorganized,DevRoute,SicoobRoute}.tsx`, `src/components/command/{GlobalCommandBar,commandActions}.tsx`, `src/components/mobile/SmartMobileNav.tsx`, `src/components/navigation/OrganizationSwitcher.tsx`, `src/components/access/DevAccessDeniedPage.tsx`, `src/hooks/useGlobalShortcuts.ts`, `src/constants/onboarding.ts`.
- Busca: `src/components/search/{useGlobalSearch,search-types,GlobalSearchPalette,GlobalSearch,SmartSuggestions,VisualSearchButton}.ts(x)`, `src/hooks/useSearch.ts`.
- Catálogo e filtros: `src/pages/{Index,FiltersPage}.tsx`, `src/pages/filters/{filters-page-helpers,useFiltersPageState}.ts`, `src/hooks/{useCatalogFiltering,useAdvancedFilters}.ts`, `src/hooks/catalog/useCatalogFilters.ts`, `src/components/filters/{FilterPanel,filter-panel/types,filter-panel/sections/SimpleFilters}.tsx`, `src/components/catalog/{CatalogActiveFilters,CatalogToolbar}.tsx`, `src/constants/filters.ts`, `src/data/{mockData,mock-match-products}.ts`.
- Produto: `src/pages/ProductDetail.tsx`, `src/hooks/useProductIntelligenceBadges.ts`, `src/lib/stock-chart-utils.ts`, `src/components/common/IntelligenceBadges.tsx`, `src/components/products/{ProductCategoryBadges,PriceHistoryChart}.tsx`.
- Orçamentos: `src/pages/{QuoteDetailPage,QuoteViewPage,QuotesListPage,QuotesKanbanPage,MeusOrcamentos,QuoteApprovalPage,PublicQuoteApprovalPage}.tsx`, `src/pages/quote-view/QuoteBitrixSync.ts`, `src/hooks/quote/useQuoteInitialization.ts`, `src/hooks/useQuoteVersions.ts`, `src/hooks/useTransactionalEmail.ts`, `src/components/quotes/{QuoteKanbanBoard,QuoteBuilderSummaryColumn,QuoteManagerApprovalBanner,QuoteConsolidationPanel}.tsx`, `src/lib/quote-status-config.ts`, `src/types/{quote,orders}.ts`, `src/integrations/supabase/types.ts` (enums).
- Pedidos e gestor: `src/pages/{OrdersPage,OrderDetailPage,GestorCompras,GestorApprovalsPage,GestorOrcamentos,NotificationsPage}.tsx`, `src/services/OrderService.ts`, `src/components/orders/{FinancialPanel,OrderFilters,PilotApprovalPanel,RevisionRequest,OrderTrackingTimeline}.tsx`, `src/hooks/usePaBudget.ts`, `src/hooks/orders/useOrderNotifications.ts`.
- Clientes: `src/pages/{ClientsPage,ClientDetailPage}.tsx`, `src/lib/crm-db.ts`.
- Carrinho, coleções e favoritos: `src/pages/seller-carts/useSellerCartsPage.ts`, `src/components/cart/{MiniCart,BundleSuggestionCard,cart-utils/CartExport}.tsx`, `src/pages/CollectionDetailPage.tsx`, `src/pages/collections/useCollectionsPageState.ts`.
- Comparador: `src/components/compare/{ComparisonScoreCard,ComparisonWeightsPopover,HistoricalPriceOverlay,FocusModeToggle,ImageZoomCell,SortableColumnWrapper,ComparisonShortcutsCheatsheet}.tsx`, `src/lib/pdf/whitelabel-comparison.ts`, `src/hooks/useComparisonShortcuts.ts`.
- Kits: `src/pages/{KitBuilderPage,KitLibraryPage}.tsx`, `src/hooks/useCustomKitPersistence.ts`, `src/components/kit-builder/{FreightEstimator,KitComparisonDialog}.tsx`, `src/lib/kit-builder/mock-data.ts`.
- Simulador e preços: `src/pages/{PriceSimulatorPage,SimuladorWizard,PersonalizationSimulator}.tsx`, `src/components/pricing/{QuantityPriceCalculator,ProductPriceSimulator}.tsx`, `src/hooks/simulator/useWizardPersistence.ts`, `src/components/simulator/*`, `src/lib/personalization/*`.
- Mockup, IA e Match: `src/pages/{MockupGenerator,ProductMatchPage}.tsx`, `src/components/ai/{AIMockupAssistant,AIChat,index}.tsx`, `src/hooks/useMockupGenerator.ts`.
- Tendências e inteligência: `src/pages/{TrendsPage,CommercialIntelligencePage,BusinessIntelligencePage,CustomizableDashboard}.tsx`, `src/pages/trends/{is-demo-mode,trends-mock}.ts`, `src/hooks/useCommercialIntelligence.ts`, `src/components/goals/SalesGoalsCard.tsx`, `src/hooks/useSalesGoals.ts`, `src/components/reports/ScheduledReportsManager.tsx`.
- Auth e conta: `src/pages/{Auth,SSOCallbackPage,VerificationPage,ResetPassword}.tsx`, `src/components/auth/{SocialLoginButtons,PasskeyLogin,QuickTestLogin}.tsx`, `src/hooks/useWebAuthn.ts`, `src/integrations/lovable/index.ts`, `src/lib/validations/profileSchema.ts`, `src/services/admin/UserService.ts`.
- PWA e infraestrutura: `src/hooks/usePWAInstall.ts`, `src/pages/PWAInstallPage.tsx`, `src/lib/sw-register.ts`, `src/lib/feature-flags.ts`, `src/lib/sentry.ts`, `src/lib/system/dev-gate/providers.ts`, `src/services/encryption.ts`, `src/lib/access/request-dev-access.ts`, `src/hooks/useGeoBlocking.ts`, `src/hooks/useDropboxFiles.ts`, `src/pages/{DropboxBrowserPage,TestDashboard,QAPage}.tsx`.
- Backend consultado só para confirmar consumo pelo frontend: `supabase/functions/{send-transactional-email,send-scheduled-reports,favorites-watcher,comparison-price-watcher,dropbox-list}/index.ts`, `supabase/config.toml`, `supabase/migrations/{20260412231951_…,20260927110200_quote_status_workflow_validation,20260927200207_duplicate_order_atomic}.sql` e a lista de `cron.schedule` em todas as migrations.
- Scripts auxiliares (fora do repositório): `<scripts-da-auditoria>/{graph.mjs,slice.mjs,links.mjs,routerefs.mjs,deadbuttons.mjs,unused-exports.mjs}` e saídas `graph-out.json`, `links.txt`, `deadbuttons.txt`, `unused-exports.txt`.

## Revalidação posterior — 29/10/2026

Os achados abaixo descrevem o estado observado em 11/10/2026. A leitura atual foi feita na `main` (`e9d59026793b84fabeaeec9da890a068f64d49c3`); ela atualiza a situação dos itens listados sem reescrever o registro histórico.

| Achado | Estado verificado na `main` | Evidência | Limite da validação |
|---|---|---|---|
| FE-001 — detalhe de orçamento sem PDF/link de aprovação | Rota `/orcamentos/:id` aponta para `QuoteViewPage`, que renderiza `PdfGenerationDialog` e `QuoteApprovalLinkCard`. | `src/routes/config/quotes.ts`; `src/pages/QuoteViewPage.tsx`; navegação da lista e do kanban continua para `/orcamentos/:id`. | Código confirma composição e destino; não foi localizado teste dedicado da rota autenticada completa. |
| FE-002 — botão “Monte seu Kit” aponta para rota inexistente | Corrigido: o botão usa `/montar-kit?product=<id>`, rota registrada; a página lê `product` e busca o produto. | `src/components/products/ProductCategoryBadges.tsx`; `src/routes/config/tools.ts`; `src/pages/KitBuilderPage.tsx`. | Código confirma o contrato; não foi localizado teste dedicado do clique até a pré-carga autenticada do produto. |
| FE-003 — links internos para `/catalogo` inexistente | Revalidado: nenhum destino `/catalogo` foi encontrado em `src`; “Explorar Catálogo” e a ação da palette usam `/filtros`. | Busca textual atual em `src/**/*.ts(x)`; `src/pages/OrdersPage.tsx`; `src/components/command/commandActions.tsx`; `src/routes/config/products.ts`. | Evidência estática dos destinos; navegação automatizada de ponta a ponta não foi localizada. |
| FE-004 — quatro itens da sidebar sem rota | Revalidado: Newsletter, Campanhas, Evidências QA e Auditoria RLS agora possuem rotas registradas. | `src/routes/config/admin.ts`; `src/routes/config/dev.ts`; itens correspondentes em `SidebarReorganized.tsx`. | Registro de rota confirmado; matriz de acesso real por papel ainda precisa de teste autenticado. |
| FE-005 — página de cadastros, abas e edição de produto | Parcial/reclassificado: `/admin/cadastros` agora usa `AdminCadastrosPage` e lê `tab`; criação/edição não tem rota, coerente com o catálogo mestre somente leitura. O hook mantém `openCreateForm`, `openEditForm`, `handleDelete` e `handleBulkToggleActive` sem consumidor localizado; os dois últimos tentam operações de escrita que a bridge rejeita. | `src/routes/config/admin.ts`; `src/pages/admin/AdminCadastrosPage.tsx`; `src/components/admin/products/useProductsManager.ts`; `supabase/functions/_shared/external-read-only.ts`. | Navegação das abas e ausência de consumidores verificadas estaticamente; remover/revisar handlers após convergir PRs que também alteram o hook. Nenhuma escrita no catálogo foi executada. |
| FE-006 — submenu SICOOB abria a mesma página/aba | Resolvido. `/admin/singulares`, `/admin/pas` e `/admin/cooperativas` apontam para páginas dedicadas; e `/admin/sicoob` passou a ler a aba viva de `?aba=` (link direto `?aba=pas` abre PAs), preservando o resto da query. | `src/routes/config/admin.ts`; `src/components/layout/SidebarReorganized.tsx`; `src/pages/admin/Admin{Singulares,PAs,Cooperativas}Page.tsx`; `src/pages/admin/sicoob/SicoobManagementPage.tsx`; `tests/pages/sicoob-management-aba-na-url.test.tsx` (4/4). | Teste unitário cobre aba padrão, link direto, valor inválido e escrita da URL. Falta só navegação autenticada por papel em homologação. |
| FE-007 — command palette com destinos e ações sem efeito | Parcial: “Salvar página como PDF” chama `window.print()` e “Atalhos de Teclado” navega para `/ajuda#atalhos`. Na `main`, `GlobalCommandBar` e `EnhancedSpotlight` disputam Ctrl/Cmd+K; `ZoneCommandPalette` também registra o atalho quando `/admin/conexoes` está montada. `GlobalSearchPalette`/`useGlobalSearch` não trata Ctrl/Cmd+K; o legado `GlobalSearch.tsx` tem listener, mas não foi localizado consumidor/montagem. “Imprimir” duplica a ação de PDF. PR #163 propõe manter Ctrl/Cmd+K apenas na busca global, mover Spotlight para Ctrl/Cmd+Shift+P e remover os listeners concorrentes; aguarda CI e merge. | `src/components/command/commandActions.tsx`; `src/components/command/GlobalCommandBar.tsx`; `src/components/search/GlobalSearchPalette.tsx`; `src/components/search/useGlobalSearch.ts`; `src/components/search/GlobalSearch.tsx`; `src/components/common/EnhancedSpotlight.tsx`; `src/components/admin/connections/ZoneCommandPalette.tsx`; `src/pages/HelpCenterPage.tsx`; `src/components/layout/MainLayout.tsx`; [PR #163](https://github.com/adm01-debug/Brindes_Sicoob_V2/pull/163). | Confirmação estática no SHA da `main`; testes focados (4 arquivos, 6 testes) passaram localmente na branch da proposta. A correção ainda não é estado da `main`; checks remotos do PR seguem parcialmente bloqueados. |
| FE-008 — Central de Ajuda inexistente | Corrigido no código: `/ajuda` tem página dedicada com caminhos rápidos, FAQ, orientação de suporte, aviso para não compartilhar credenciais e seção `#atalhos`; o menu do usuário e a command palette apontam para ela. | `src/routes/config/tools.ts`; `src/pages/HelpCenterPage.tsx`; `src/components/layout/Header.tsx`; `src/components/command/commandActions.tsx`. | Página e links confirmados estaticamente; ainda sem teste autenticado por papel nem confirmação de acessibilidade/telemetria em navegador. |
| FE-011 — contadores da sidebar não aparecem | Destinos atuais existem; a aplicação inclui filhos e o contador singular está ligado a `/gestor/orcamentos`. | `src/components/layout/SidebarReorganized.tsx`; `tests/components/layout/SidebarReorganized.behavior.test.ts`. | Teste unitário cobre o badge em item filho; sessão autenticada real continua sem verificação em homologação. |

**Evidência executada:** `npm ci --no-audit --no-fund` concluiu; `npx vitest run tests/components/command/GlobalCommandBar.test.tsx tests/components/search/GlobalSearchPalette.test.tsx tests/pages/HelpCenterPage.test.tsx tests/components/layout/SidebarReorganized.behavior.test.ts` — 4 arquivos e 6 testes aprovados. Os arquivos de implementação/teste vieram da `main` indicada acima; a instalação foi feita no worktree isolado da documentação.

**Classificação atual:** FE-001, FE-002, FE-003, FE-004, FE-006 e FE-008 estão corrigidos nos destinos/rotas do código, sem teste dedicado da jornada completa localizado; FE-005 teve o destino/abas corrigidos, mas mantém handlers de escrita sem consumidor e deve respeitar a regra de catálogo somente leitura; FE-007 continua parcial pela disputa de Ctrl/Cmd+K e duplicidade de ações de impressão; FE-011 está implementado e coberto parcialmente por teste unitário. Nenhum dos nove itens está comprovado por teste autenticado em homologação nesta revalidação.
