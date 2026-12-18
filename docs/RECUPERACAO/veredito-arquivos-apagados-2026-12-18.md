# Veredito dos arquivos de codigo apagados da `main` na era dos agentes

**Data da medicao:** 2026-12-18 · **Metodo:** leitura do conteudo apagado contra a `main` de hoje,
arquivo por arquivo, com um agente cetico separado tentando derrubar cada veredito.

## Por que esta varredura existe

Regra do dono: *"so podemos excluir aquilo que temos certeza ja foi incorporado a main ou ficou
realmente obsoleto"*. PR fechada tem ledger; **arquivo apagado por commit mergeado nao tinha**.
Um `git log --diff-filter=D` desde 01/11/2026 achou **14 commits que apagaram 63 arquivos de
codigo**; 16 voltaram para a `main` depois, e **42 seguiam ausentes sem veredito nenhum**.

Dois commits eram suspeitos pelo titulo nao combinar com o que apagaram:

- **#771** (`d5c5e9b5e`, "ligar testes Deno") apagou `MiniCart`, `GenerateButton` e `OrderPilotWorkflow`.
- **#536** (`fbd10fc53`, "cota de IA") apagou `PasskeyLogin.tsx`.

Os dois foram conferidos a mao: cada capacidade apagada tem substituto vivo e montado na mesma tela
(`CartHeaderButton` no `MainLayout`, `MockupGenerator`/`useMockupGenerator`, `PilotApprovalPanel` em
`OrderDetailPage.tsx:110`, `PasskeyManager`). Nenhuma regressao.

## Resultado

| veredito | arquivos | o que significa |
| --- | ---: | --- |
| `PERDA_REAL` | 1 | funcionalidade que sumiu e nao tem equivalente em lugar nenhum |
| `SUBSTITUIDO_VIVO_COM_LACUNA` | 1 | substituto existe, mas perdeu parte do comportamento — vira tarefa |
| `DECISAO_DO_DONO` | 8 | nao e questao de codigo: depende de o dono querer a funcionalidade de volta |
| `SUBSTITUIDO_VIVO` | 25 | a capacidade existe na `main`, em outro arquivo, montada e alcancavel |
| `MORTO_OBSOLETO` | 7 | lixo de build, mock, sonda de tipo ou codigo que nunca teve consumidor |

**Ceticos refutaram 2 de 33 vereditos conferidos** — os dois estao marcados
abaixo com o rotulo corrigido, nao com o original.

## O unico `PERDA_REAL`

`src/components/quotes/QuoteHistoryTimeline.tsx` (apagado por `bbef329e3`). O painel que o
substituiu, `QuoteHistoryPanel`, tinha **duas lacunas reais**:

1. **Estado de erro** — uma falha de rede aparecia como "Nenhum historico disponivel", e o vendedor
   concluia que o orcamento nao tinha rastro de alteracao. Corrigido pela **PR #1116**.
2. **Autor do evento** — o `user_id` vinha no `select('*')` e morria no hook; a linha do tempo dizia
   o que mudou e quando, nunca por quem. Corrigido pela **PR #1123**.

## Os 8 `DECISAO_DO_DONO` — um agente decidiu no lugar do dono

Os 8 sao o mesmo lote: o simulador heuristico, removido pela **PR #886** (`560062a49`). A ficha
`docs/pendencias/DOC-24-aviso-visual-de-pre-o-estimado-no-simulador.md` dizia, com estas palavras,
*"decisao do dono: remover o subsistema orfao ou religa-lo a uma rota"* — e o agente **removeu**,
escrevendo "Decisao executada" na propria ficha, no mesmo commit, **sem nenhuma review na PR**.

Conferido a mao depois: as capacidades do lote **foram reconstruidas em outro lugar** e nao houve
regressao funcional —

| capacidade do lote removido | onde vive hoje na `main` |
| --- | --- |
| comparacao de cenarios | `src/hooks/useScenarioComparison.ts` + `src/components/simulator/wizard/ScenarioComparePanel.tsx`, montado por `StepComparison.tsx:21,107` |
| aviso de preco desatualizado | `precoDesatualizado` no wizard — e **bloqueia** Gerar Orcamento/Copiar/WhatsApp (`ConfirmedSummary.tsx:132,168,174,175`), nao so avisa |
| alerta de estoque | `StockAlert` preservado em `StepProduct.tsx:26,317` |
| normalizacao de area de impressao | isolada em `print-area.adapter.ts` |

**O que nao tem equivalente em lugar nenhum:** `NicheRecommendationBadge.tsx` — o mapa de nicho do
cliente para tecnica de gravacao recomendada. Era o mais morto do lote (nenhum consumidor nem antes
de ser apagado), entao religa-lo e **decisao de produto, nao de codigo**: o dono diz se quer essa
recomendacao de volta em alguma tela.

## Veredito arquivo por arquivo

### `src/components/quotes/QuoteHistoryTimeline.tsx`

- **Veredito:** `PERDA_REAL`
- **Evidencia:** A timeline apagada resolvia o AUTOR de cada evento (join em `profiles.full_name` por `user_id`, com fallback 'Sistema'/'Usuario sem nome disponivel'), destacava `metadata.rejection_notes` como 'Com feedback' e tinha estado de erro com botao 'Tentar novamente' (o proprio arquivo traz o comentario eslint 'esta PR apenas acrescenta estados de erro/carregamento' — trabalho investido pouco antes da remocao). O commit tambem apagou tests/components/QuoteHistoryTimeline.test.tsx (104 linhas) e nao ha teste equivalente: `git ls-tree -r --name-only origin/main | grep -i QuoteHistoryPanel` devolve so o componente. O substituto citado na mensagem do commit esta vivo (origin/main:src/components/quotes/Q [...]

### `src/pages/QuoteDetailPage.tsx`

- **Veredito:** `SUBSTITUIDO_VIVO_COM_LACUNA`
- **Ressalva do cetico:** nao restaurar o arquivo (a rota canonica /orcamentos/:id -> QuoteViewPage esta certa), mas duas capacidades da pagina apagada NAO existem em lugar nenhum da main e precisam ser portadas para QuoteViewPage: (a) o badge clicavel do pedido vinculado (QuoteOrderBadge) e (b) o aviso de somente leitura 'Orcamento convertido em pedido'.
- **Corrigido pelo cetico** (era `SUBSTITUIDO_VIVO`)
- **Evidencia:** Pagina roteada (useParams + fetch de quotes) com abas Historico/Comentarios/Versoes. `git grep -l QuoteDetailPage bbef329e3^ -- src tests e2e` devolve so o proprio arquivo: zero consumidores, nenhuma rota. No PAI `src/routes/config/quotes.ts:39,47` ja montava QuoteViewPage; hoje `git show origin/main:src/routes/config/quotes.ts` linhas 44-45 (`/orcamentos/:id`) e 52-53 (`/orcamentos/:id/visualizar`) seguem em QuoteViewPage. Substituto vivo e roteado: src/pages/QuoteViewPage.tsx (LoadedQuote renderiza header, itens, aprovacao, versoes, comentarios, auditoria). docs/pendencias/FE-001-detalhe-do-or-amento-reduzido-p-gina-completa-se.md registra a pagina canonica decidida antes da remocao e clas [...]
- **Refutacao:** Confirmei o que o outro agente afirmou: `git grep -l QuoteDetailPage bbef329e3^ -- src tests e2e` devolve so o proprio arquivo (zero consumidores) e origin/main:src/routes/config/quotes.ts:44-45 e 52-53 montam QuoteViewPage. Ate ai o veredito esta certo. O furo esta na frase 'o substituto cobre tudo': NAO cobre. QuoteDetailPage renderizava `<QuoteOrderBadge quoteId={quote.id} />` no header (linha 48 do arquivo apagado) e o `ConvertedQuoteNotice` com cadeado ('Este orcamento esta em modo somente [...]

### `src/components/simulation/SimulationPriceSourceBadge.tsx`

- **Veredito:** `DECISAO_DO_DONO`
- **Evidencia:** A ficha docs/pendencias/DOC-24-aviso-visual-de-pre-o-estimado-no-simulador.md tinha, em 'O que falta (auditoria)', a frase literal 'decisão do dono: remover o subsistema órfão ou religá-lo a uma rota' e, em 'O que sobra', nomeava este arquivo na lista. O proprio commit 560062a49 ADICIONOU a secao '## Decisão executada em 11/12/2026' a ficha (git show 560062a49 -- docs/pendencias/DOC-24-...md: 25 linhas +, nenhuma linha de 'decisão do dono' removida) — ou seja, o agente escreveu a decisao do dono no mesmo commit em que a executou. PR #886: author=adm01-debug, merged_by=adm01-debug, `gh api .../pulls/886/reviews` retorna lista VAZIA; os unicos comentarios sao de bots (qodo bloqueado por billin [...]

### `src/components/simulator/MockupPreview.tsx`

- **Veredito:** `DECISAO_DO_DONO`
- **Evidencia:** Coberto pela mesma frase 'decisão do dono: remover o subsistema órfão ou religá-lo a uma rota' da ficha DOC-24, que nomeava 'os 6 componentes de src/components/simulator/ fora de wizard/'. Zero importador real no pai: `git grep -nE "simulator/MockupPreview|from '\\./MockupPreview'" 560062a49^ -- src tests e2e` nao devolve nenhum import — os hits de wizard/ConfirmedSummary.tsx e wizard/WizardMockupPreview.tsx sao substring de 'WizardMockupPreview', outro arquivo. Sem aprovacao humana registrada na PR #886 (reviews vazio).

### `src/components/simulator/NicheRecommendationBadge.tsx`

- **Veredito:** `DECISAO_DO_DONO`
- **Evidencia:** Mesma frase 'decisão do dono' da ficha DOC-24 ('os 6 componentes de src/components/simulator/ fora de wizard/'), executada pelo agente sem registro de aprovacao (PR #886 sem reviews). Era o mais morto do lote: `git grep -l NicheRecommendationBadge 560062a49^ -- src tests e2e` devolve SO o proprio arquivo — nem dentro do cluster alguem o importava. Conteudo: mapa hardcoded NICHE_TECHNIQUE_MAP de ~30 ramos ('tecnologia' -> LASER/UV/DTF, 'saude' -> BORD/SUB, ...) com motivo textual, renderizado como Badge + Tooltip (linhas 11-60 do arquivo apagado).

### `src/components/simulator/ScenarioComparison.tsx`

- **Veredito:** `DECISAO_DO_DONO`
- **Evidencia:** Mesma frase 'decisão do dono' da ficha DOC-24, executada sem aprovacao registrada (PR #886 reviews vazio). Importador real no pai: so src/hooks/useSimulation.ts:19 (`import type { SimulationScenario }`), ele proprio apagado — ciclo fechado; os hits de wizard/ScenarioComparePanel.tsx e StepComparison.tsx sao mencao em comentario e substring, nao import (git grep -nE 'simulator/ScenarioComparison' 560062a49^).

### `src/components/simulator/TechniqueCard.tsx`

- **Veredito:** `DECISAO_DO_DONO`
- **Evidencia:** Mesma frase 'decisão do dono' da ficha DOC-24, executada sem aprovacao registrada. Importadores no pai: apenas ./TechniqueCardHelpers e @/hooks/useSimulation + tests/components/simulator/TechniqueCard.test.tsx — todos apagados no mesmo commit; os hits de products/customization/{LocationPanel,TechniqueCard,index} sao OUTRO arquivo com o mesmo nome, importado por caminho relativo './TechniqueCard' (LocationPanel.tsx:10).

### `src/components/simulator/TechniqueCardHelpers.tsx`

- **Veredito:** `DECISAO_DO_DONO`
- **Evidencia:** Mesma frase 'decisão do dono' da ficha DOC-24 ('os 6 componentes de src/components/simulator/ fora de wizard/'), executada sem aprovacao registrada. Unico importador no pai era src/components/simulator/TechniqueCard.tsx:35, apagado no mesmo commit (`git grep -n "TechniqueCardHelpers" 560062a49^ -- src tests e2e` devolve so esses dois arquivos). Era arquivo de apoio puro (getTechniqueStyle, getTechniqueThumbnail, getSlaInfo, TechniquePreview) extraido do proprio cartao.

### `src/hooks/simulation/simulationPriceFetcher.ts`

- **Veredito:** `DECISAO_DO_DONO`
- **Evidencia:** Nomeado explicitamente na lista 'O que sobra, e é decisão do dono' da ficha DOC-24, removido pelo agente que escreveu 'Decisão executada' na mesma ficha, no mesmo commit, sem nenhuma review humana na PR #886. Era quem preenchia priceSource: 'rpc' | 'legacy-fallback' | 'unavailable'. Consumidores no pai: src/hooks/useSimulation.ts:14 (apagado), tests/hooks/simulation/simulationPriceFetcher.test.ts e tests/integration/simulator-wizard-pricing-parity.test.ts (ambos apagados); o hit em src/lib/personalization/adapters/print-area.adapter.ts:6 e apenas mencao em comentario, nao import.

### `src/hooks/useSimulation.ts`

- **Veredito:** `DECISAO_DO_DONO`
- **Evidencia:** Primeiro nome da lista 'O que sobra, e é decisão do dono' da ficha DOC-24; o agente removeu e no mesmo commit (git show 560062a49 -- docs/pendencias/DOC-24-...md) acrescentou '## Decisão executada em 11/12/2026 — Remoção, não reativação', sem que a frase 'decisão do dono' fosse resolvida por ninguem: PR #886 tem author=merged_by=adm01-debug e `gh api .../pulls/886/reviews` vazio. Era o centro do ciclo fechado: importava simulationPriceFetcher (:14), simulationClipboard (:15) e o tipo SimulationScenario de simulator/ScenarioComparison (:19), e era importado so por ScenarioComparison.tsx:19, TechniqueCard.tsx:28 e TechniqueCardHelpers.tsx:6 — todos apagados no mesmo commit. Nenhuma rota montav [...]

### `src/components/admin/DiscountApprovalQueue.tsx`

- **Veredito:** `SUBSTITUIDO_VIVO`
- **Evidencia:** `git grep -l DiscountApprovalQueue 001247e01^ -- src tests e2e` devolve só o próprio arquivo (zero consumidor no pai). Hoje a mesma fila (aprovar/rejeitar com notas, limite por vendedor no badge) está em origin/main:src/components/admin/DiscountManagementPanel.tsx:93 — cabeçalho do arquivo diz 'limites por vendedor + fila de aprovações', usa useDiscountApproval e respondToApproval (linhas 96 e 129) — renderizada em src/pages/admin/AdminUsuariosPage.tsx:198, página roteada em src/routes/config/admin.ts:23. Badge de pendências no header: src/components/admin/DiscountApprovalHeaderBadge.tsx:42 montado em src/components/layout/Header.tsx:104.
- **Refutacao:** Tentei derrubar pelo lado da capacidade perdida e nao consegui. Zero consumidor no pai confirmado em TODO o repo (git grep 001247e01^ -- . ): so o proprio arquivo e docs (docs/API_DEPENDENCY_MAP.md, docs/execucao/.../grafo-importacoes.json). Cadeia de render do substituto confirmada linha a linha: src/routes/config/admin.ts:21-28 ('/admin/usuarios' -> AdminUsuariosPage) -> AdminUsuariosPage importa DiscountManagementPanel e o monta em <TabsContent value="discounts"> sob isAdmin. Paridade: o pain [...]

### `src/components/admin/SellerDiscountLimitsPanel.tsx`

- **Veredito:** `SUBSTITUIDO_VIVO`
- **Evidencia:** `git grep -l SellerDiscountLimitsPanel 001247e01^ -- src tests e2e` devolve só o próprio arquivo (zero consumidor). A gestão de `seller_discount_limits` hoje tem tela dedicada e roteada: origin/main:src/pages/admin/SellerDiscountLimitsAdminPage.tsx:187, rota em src/routes/config/admin.ts:99, com hook src/hooks/useSellerDiscountLimits.ts; a mesma edição aparece também no DiscountManagementPanel.tsx (useSellerDiscountLimits importado na linha 41), renderizado em AdminUsuariosPage.tsx:198. Cobertura E2E viva: e2e/routes/admin/limites-desconto.spec.ts.
- **Refutacao:** Zero consumidor no pai em todo o repo (so docs). Substituto existe e esta roteado: src/routes/config/admin.ts:96-99 ('/admin/limites-desconto' -> SellerDiscountLimitsAdminPage) e a mesma edicao tambem aparece no DiscountManagementPanel (useSellerDiscountLimits), este si montado em /admin/usuarios. Comparei os dois arquivos: a pagina viva e superconjunto — mesmo upsert em seller_discount_limits (linha 301-304), mesmo Input 0-100 step 0.5 e botao Salvar (linhas 150-168), e ainda acrescenta notas i [...]

### `src/components/admin/connections/ConnectionErrorDetailsDialog.tsx`

- **Veredito:** `SUBSTITUIDO_VIVO`
- **Evidencia:** `git grep -l ConnectionErrorDetailsDialog 001247e01^ -- src tests e2e` devolve só o próprio arquivo. O diálogo vivo e mais completo é origin/main:src/components/admin/connections/ConnectionTestDetailsDialog.tsx:271 (abas, histórico por registro via useConnectionTestDetails, classificação de ErrorKind por src/lib/connection-error-copy.ts e mascaramento por src/lib/sensitive-masking.ts — o apagado trazia os textos de sugestão embutidos no próprio arquivo). Renderizado em ConnectionsOverviewTable.tsx:364, ConnectionTestHistoryPanel.tsx:687, Bitrix24Tab.tsx:61 e N8nTab.tsx:47, na rota /admin/conexoes (src/routes/config/dev.ts:27).
- **Refutacao:** Zero consumidor no pai (so docs/API_DEPENDENCY_MAP.md:18). Substituto vivo e montado em 4 pontos reais: ConnectionsOverviewTable.tsx:364, ConnectionTestHistoryPanel.tsx:687, Bitrix24Tab.tsx:61, N8nTab.tsx:47 (+ import em SupabaseConnectionsTab.tsx:16), tudo sob a rota '/admin/conexoes' (src/routes/config/dev.ts:26-29). Li os dois: o vivo e estritamente mais completo — abas resumo/http/timing/resposta, useConnectionTestDetails, getErrorCopy/getKindBadgeClass cobrindo os 7 ErrorKind (src/lib/conne [...]

### `src/components/auth/SocialLoginButtons.tsx`

- **Veredito:** `SUBSTITUIDO_VIVO`
- **Evidencia:** Conteudo apagado (git show 1b255ee80^:src/components/auth/SocialLoginButtons.tsx): componente de UI com um botao "Continuar com Google" que chamava lovable.auth.signInWithOAuth("google", { redirect_uri: `${origin}/auth/callback` }). (1) Consumidor vivo no pai: `git grep -l "SocialLoginButtons" 1b255ee80^ -- src tests e2e` retorna somente o proprio arquivo — ZERO importadores; o botao nunca era renderizado. (2) O destino do redirect nao existia nem existe: `git grep -n "auth/callback" origin/main -- src/routes src/App.tsx` nao retorna nada. (3) Substituto vivo na main hoje: src/components/auth/GoogleLoginButton.tsx:83 (`export function GoogleLoginButton()`), importado em src/pages/Auth.tsx:13 [...]
- **Refutacao:** Tentei derrubar por 4 vias e todas confirmaram o veredito. (1) Zero consumidores no commit pai: `git grep -n "SocialLoginButtons" 1b255ee80^` (arvore inteira, nao so src/tests/e2e) retorna APENAS o proprio arquivo (linhas 10 e 15) mais 16 referencias em docs/ de auditoria — nenhum import, nenhum import dinamico, nenhum teste. `git ls-tree 1b255ee80^ src/components/auth/` prova que NAO existe index.ts naquele diretorio, entao nao ha re-export possivel. A propria auditoria da epoca ja registrava o [...]

### `src/components/dashboard/DraggableDashboard.tsx`

- **Veredito:** `SUBSTITUIDO_VIVO`
- **Evidencia:** No pai, `git grep -l DraggableDashboard 001247e01^ -- src tests e2e` só acha o próprio arquivo e o barrel src/components/dashboard/index.ts — nenhuma página importava. O dashboard arrastável vivo é origin/main:src/pages/CustomizableDashboard.tsx:188, que usa @dnd-kit (DndContext/SortableContext/arrayMove, linhas 2-11 do arquivo) em vez do framer-motion Reorder do apagado, e está roteado em src/App.tsx:123 (`/dashboard`), carregado em src/App.tsx:60.
- **Refutacao:** No pai o unico importador era o proprio barrel src/components/dashboard/index.ts, que por sua vez nao tinha consumidor algum (grep por '@/components/dashboard"' e "'@/components/dashboard'" em src/tests/e2e: zero). Substituto vivo e roteado: src/App.tsx:60 (lazy) e :123 (<Route path="/dashboard">) -> src/pages/CustomizableDashboard.tsx, com @dnd-kit (DndContext/SortableContext/arrayMove, linhas 9-11), reordenacao persistida em localStorage (LAYOUT_KEY, linhas 197/242/251), toggleWidget para most [...]

### `src/components/intelligence/TopCategoriesCard.tsx`

- **Veredito:** `SUBSTITUIDO_VIVO`
- **Evidencia:** O que fazia: card "Categorias em Alta" que lia `product_views` (product_name, created_at), extraia a categoria pelo primeiro termo do nome (`extractCategory`), aplicava `calculateTrendingScore` e rendia top 8 com badges +X% (rising) e NOVO (`git show 1b142b4a7^:src/components/intelligence/TopCategoriesCard.tsx`). Consumidor vivo no PAI: `git grep -l TopCategoriesCard 1b142b4a7^ -- src tests e2e` -> src/pages/TrendsPage.tsx (alem do proprio arquivo). Hoje: zero refs na main (`git grep -l TopCategoriesCard origin/main -- src tests e2e` nao retorna nada). Substituto REALMENTE renderizado: `TopProductFamiliesCard` em src/components/intelligence/TopProductFamiliesCard.tsx:125, importado em src/pa [...]
- **Refutacao:** Tentei derrubar e nao consegui; o substituto esta vivo e cobre tudo. VERIFIQUEI EU MESMO: (1) orfandade confirmada — `git grep -n TopCategoriesCard origin/main -- src tests e2e` sai com exit=1 (zero refs); as unicas mencoes na main sao em docs/RECUPERACAO/branches.md:79,108, ou seja documentacao da propria recuperacao, nao consumidor. No pai so havia src/pages/TrendsPage.tsx:25 (import) e :649 (render). (2) Cadeia ate rota REAL confirmada lendo os arquivos: TopProductFamiliesCard importado em sr [...]

### `src/components/inventory/StockBadge.tsx`

- **Veredito:** `SUBSTITUIDO_VIVO`
- **Evidencia:** No pai, as ocorrências de 'StockBadge' em src/ são todas símbolos homônimos de outros arquivos (ProductVariantsSection.tsx:23 função local, simulator/StockAlert.tsx:119, ui/UrgencyBadge.tsx:82 LimitedStockBadge, kit-summary/KitCompositionCard.tsx:38 ItemStockBadge) — nenhum import de '@/components/inventory/StockBadge'. O selo de estoque vivo é StockStatusBadge em origin/main:src/components/inventory/StockUI.tsx:68 (STATUS_CONFIG na linha 23, tipo central em src/types/stock.ts), renderizado em rows/ProductRow.tsx:57 e rows/VariantRow.tsx:84, montados por VariantStockTable.tsx:36 dentro de StockDashboard.tsx:173, página src/pages/StockDashboardPage.tsx roteada em src/routes/config/products.ts [...]
- **Refutacao:** Checquei os homonimos um a um e nenhum e import deste arquivo: ProductVariantsSection.tsx:23 e funcao local, simulator/StockAlert.tsx:119 exporta um StockBadge proprio, ui/UrgencyBadge.tsx:82 e LimitedStockBadge (reexportado por ui/index.ts:56), KitCompositionCard.tsx:38 e ItemStockBadge local. Zero import de '@/components/inventory/StockBadge' em todo o repo. Cadeia viva confirmada: StockUI.tsx:68 StockStatusBadge (STATUS_CONFIG:23, tipo em src/types/stock.ts) -> rows/ProductRow.tsx:7,57 -> Var [...]

### `src/components/inventory/StockCategoryTreeSelect.tsx`

- **Veredito:** `SUBSTITUIDO_VIVO`
- **Evidencia:** `git grep -l StockCategoryTreeSelect 001247e01^ -- src tests e2e` devolve só o próprio arquivo (zero consumidor; o filtro de estoque nunca o montou). O seletor hierárquico de categoria do estoque vivo é origin/main:src/components/filters/ExternalCategoryFilter.tsx (buildCategoryTree na linha 25, busca e expand/collapse), importado em src/components/inventory/StockFilterToolbar.tsx:23 e renderizado na linha 113 (seção 'Categorias'), dentro de StockDashboard.tsx:141, página roteada em src/routes/config/products.ts:39.
- **Refutacao:** Zero consumidor no pai em todo o repo (so docs). Substituto confirmado em uso: StockFilterToolbar.tsx:23 importa ExternalCategoryFilter e o renderiza na linha ~113 dentro de FilterSection id='categorias', ligado a filters.categoryId; o toolbar e montado em StockDashboard.tsx:141, pagina roteada em src/routes/config/products.ts:38-40 ('/estoque'). Li os dois: ambos sao arvore hierarquica com busca e expand/collapse; o vivo monta a arvore com buildCategoryTree (linha 25) e permite multiselecao via [...]

### `src/components/quotes/QuoteCommentsThread.tsx`

- **Veredito:** `SUBSTITUIDO_VIVO`
- **Ressalva do cetico:** confirmado
- **Evidencia:** Thread simples de comentarios internos (lista + textarea + insert direto em `quote_comments`, sem autor, sem resposta, sem editar/excluir). Consumidor no PAI: so QuoteDetailPage (`git grep -l QuoteCommentsThread bbef329e3^ -- src tests e2e` = 2 hits, o proprio arquivo e a pagina orfa). Hoje `origin/main:src/pages/QuoteViewPage.tsx:154` renderiza `<QuoteCommentsSection quoteId={quoteId} />` dentro de QuoteRelatedContent, chamado por LoadedQuote da pagina roteada. O substituto (origin/main:src/components/quotes/QuoteCommentsSection.tsx:19) e superior: autor com avatar e nome, respostas aninhadas, editar, excluir, contador e estados loading/vazio, via src/hooks/useQuoteComments.ts.
- **Refutacao:** Tentei derrubar e nao achei furo. Consumidor unico no pai confirmado (`git grep -l QuoteCommentsThread bbef329e3^ -- src tests e2e` = 2 hits: o proprio arquivo e QuoteDetailPage.tsx, nenhum import dinamico, index.ts ou teste). Substituto vivo e na cadeia da rota: origin/main:src/pages/QuoteViewPage.tsx renderiza `<QuoteCommentsSection quoteId={quoteId} />` dentro de QuoteRelatedContent, chamado por LoadedQuote, que e o retorno do default export roteado em /orcamentos/:id. Comparando os dois codi [...]

### `src/components/quotes/QuoteManagerApprovalBanner.tsx`

- **Veredito:** `SUBSTITUIDO_VIVO`
- **Ressalva do cetico:** confirmado
- **Evidencia:** Banner com Aprovar/Reprovar de desconto para supervisor+ (useRBAC.isSupervisorOrAbove + useDiscountApproval.respondToApproval, dialogo com motivo obrigatorio). Consumidor no PAI: so QuoteDetailPage — logo a remocao nao mudou comportamento naquele dia, mas a capacidade estava perdida desde 942de1b1b (14/10/2026), que trocou a rota. Essa regressao foi medida e ja corrigida: docs/pendencias/FE-499-aprovacao-de-desconto-sumiu-da-tela-do-orcamento.md (RESOLVIDO 18/12/2026). Em origin/main hoje `src/pages/QuoteViewPage.tsx:130` (funcao DiscountApprovalBanner) renderiza `<QuoteDiscountApprovalActions request={approval} onResponded=.../>` quando `canRespond && pendente`, e o componente existe em ori [...]
- **Refutacao:** Li os dois e a cobertura e paridade real. Consumidor unico no pai confirmado por git grep (so QuoteDetailPage). Em origin/main:src/pages/QuoteViewPage.tsx a funcao DiscountApprovalBanner renderiza `<QuoteDiscountApprovalActions request={approval} onResponded=... />` quando `canRespond && approval && pendente`, dentro de QuoteApprovalSection -> LoadedQuote (pagina roteada), com `approval` vindo de getApprovalStatus(id) no useEffect quando status === 'pending_approval'. Gate identico: origin/main: [...]

### `src/components/quotes/QuoteVersionsList.tsx`

- **Veredito:** `SUBSTITUIDO_VIVO`
- **Ressalva do cetico:** confirmado
- **Evidencia:** Lista somente leitura das versoes (query `quotes` por id/parent_quote_id, mostra v{n}, numero, badge Atual e data). Consumidor no PAI: so QuoteDetailPage. Hoje `origin/main:src/pages/QuoteViewPage.tsx:154` renderiza `<QuoteVersionHistory quoteId currentQuoteId />`, e origin/main:src/components/quotes/QuoteVersionHistory.tsx:77 entrega tudo o que a lista fazia mais: navegacao para a versao (`navigate('/orcamentos/'+id)`), botao Comparar (QuoteVersionCompare), Nova Versao, total em BRL e contagem de itens.
- **Refutacao:** Tentei derrubar pelo ponto mais provavel de regressao e nao caiu. O apagado resolvia a raiz da arvore de versoes com `rootId = parentQuoteId ?? quoteId` (recebia parent_quote_id como prop); QuoteViewPage chama `<QuoteVersionHistory quoteId={quoteId} currentQuoteId={quoteId} />` sem passar parent, o que poderia esconder as versoes irmas ao abrir uma versao filha. Verifiquei: origin/main:src/hooks/useQuoteVersions.ts:loadQuoteVersions busca o proprio quote, faz `const rootId = currentQuote.parent_ [...]

### `src/lib/admin-export-utils.ts`

- **Veredito:** `SUBSTITUIDO_VIVO`
- **Evidencia:** Fazia exportToExcel/importFromExcel genericos sobre @e965/xlsx. `git grep -l admin-export-utils a9baa2a5e^ -- src tests e2e` = 0 arquivos em src/ (so CSV/JSON de auditoria em docs/). Substituto vivo: src/utils/excelExport.ts:56 e src/utils/orderExportUtils.ts:98 (exportToExcel), importados por src/pages/OrdersPage.tsx:14 (rota /pedidos em src/App.tsx:165) e src/pages/QuotesListPage.tsx:59 (rota em src/routes/config/quotes.ts:11), alem de src/utils/personalizationExport.ts:40 usado por ProductPersonalizationRules. A metade de importacao de planilha tambem esta viva e superior: src/hooks/useBulkImportFile.ts:67 e src/components/admin/products/bulk-import/StepUpload.tsx:45 (XLSX.read + sheet_to [...]
- **Refutacao:** Confirmado: `git grep -l admin-export-utils a9baa2a5e^ -- src tests e2e scripts supabase` = 0, e `importFromExcel` so aparecia no proprio arquivo. Substituto vivo e renderizado: src/utils/excelExport.ts (exportToExcel generico, lazy `import('@e965/xlsx')`) e src/utils/orderExportUtils.ts:98/146, importados por src/pages/OrdersPage.tsx:14 (rota /pedidos em src/App.tsx:165) e src/pages/QuotesListPage.tsx:59 e :544 (rota /orcamentos em src/routes/config/quotes.ts:9). Importacao de planilha viva e s [...]

### `src/lib/audit-logger.ts`

- **Veredito:** `SUBSTITUIDO_VIVO`
- **Evidencia:** Fazia logAdminAction gravando direto em `admin_audit_log` via supabase.from(...).insert. Zero importadores no pai: `git grep -l audit-logger a9baa2a5e^ -- src tests e2e` retorna so docs. Substituto vivo e superior: src/utils/adminAudit.ts:26 (mesmo nome de funcao, payload tipado com event_type/previous_state/metadata e traceparent W3C), que nao faz insert direto e sim `supabase.functions.invoke('admin-audit-hook')` (adminAudit.ts:39). Consumidores vivos na main: src/components/layout/AdminRoute.tsx, src/components/admin/categories/CategoriesManager.tsx, src/pages/admin/AdminCMSPage.tsx, AdminCampanhasPage.tsx, AdminNewsletterPage.tsx, src/components/admin/cms/BlogPostsTab.tsx e PortfolioItem [...]
- **Refutacao:** Confirmado zero importadores no pai (`git grep -l audit-logger a9baa2a5e^ -- src tests e2e` = nada; os hits de `logAdminAction` no pai apontavam todos para src/utils/adminAudit.ts). Substituto vivo e superior: src/utils/adminAudit.ts:26-60 invoca a edge `admin-audit-hook` com traceparent W3C em vez de insert direto em admin_audit_log. Consumidores vivos na main: src/components/layout/AdminRoute.tsx, src/components/admin/categories/CategoriesManager.tsx, src/components/admin/cms/BlogPostsTab.tsx, [...]

### `src/lib/navigation/filter-dev-only-items.ts`

- **Veredito:** `SUBSTITUIDO_VIVO`
- **Evidencia:** O proprio cabecalho do arquivo declarava ser copia para teste: 'Espelha a logica usada em SidebarNavGroup.renderNavLink e SidebarReorganized'. Unico consumidor no pai era o teste removido no mesmo commit (tests/lib/filter-dev-only-items.test.ts, 191 linhas); nenhum arquivo de src/ importava. A logica original continua viva e renderizada: src/components/layout/sidebar/SidebarNavGroup.tsx:80-88 (`if (item.devOnly && !access.isDev) return false` + defesa por isDevOnlyPath) e src/components/layout/SidebarReorganized.tsx:497 e :503, aplicados no filtro das linhas 802-820. O SSOT src/lib/navigation/restricted-routes.ts continua na main, e o filtro equivalente para paletas/busca esta em src/lib/nav [...]
- **Refutacao:** Confirmado: unico consumidor no pai era tests/lib/filter-dev-only-items.test.ts, apagado no mesmo commit; o cabecalho do proprio arquivo declara ser espelho para teste. A logica, inclusive a defesa por SSOT de path, esta viva e renderizada: src/components/layout/sidebar/SidebarNavGroup.tsx:79-95 (`hasDeclaredAccess` com devOnly/adminOnly + `hasRouteAccess` com isDevOnlyPath/isAdminOnlyPath/canAccessSicoobPath, usados em `canRenderItem`) e src/components/layout/SidebarReorganized.tsx:492-506, apl [...]

### `src/lib/print-area-grouping.ts`

- **Veredito:** `SUBSTITUIDO_VIVO`
- **Evidencia:** Agrupava areas de gravacao em Componente > Localizacao > Tecnicas (tipo GroupedPrintArea de @/types/gravacao). Zero importadores em src/ no pai; o unico consumidor era tests/lib/print-area-grouping.test.ts (241 linhas), apagado no mesmo commit. O mesmo agrupamento esta vivo e roteado em src/hooks/useExternalSimulator.ts:57 (interface GroupedPrintArea propria) e :274-300 ('Agrupar por componente > local > tecnica', alimentado por fetchPrintAreasFromProduct), consumido por src/components/simulator/wizard/StepProduct.tsx e src/components/pricing/simulator/TechniqueSelector.tsx; StepProduct e renderizado em src/pages/SimuladorWizard.tsx:186, rota registrada em src/routes/config/tools.ts:38.
- **Refutacao:** Confirmado zero importadores em src no pai (so o proprio arquivo e tests/lib/print-area-grouping.test.ts); os hits de flattenTechniques/getUniqueTechniques em arquivos vivos vinham de outros modulos (funcao local em src/components/kit-builder/PersonalizationConfig.tsx:57 e src/lib/personalization/selectors.ts). Agrupamento componente>local>tecnica vivo e roteado em src/hooks/useExternalSimulator.ts:57-100 (interface propria) e :272-312 (alimentado por fetchPrintAreasFromProduct), consumido por s [...]

### `src/pages/PublicQuoteApprovalPage.tsx`

- **Veredito:** `SUBSTITUIDO_VIVO`
- **Evidencia:** `git show fed706761^:src/pages/PublicQuoteApprovalPage.tsx` (329 linhas): pagina publica de aprovacao de orcamento por token (itens, totais, vendedor, assinatura nome+CPF/CNPJ, aprovar/recusar). Consumidor no commit PAI: `git grep -l PublicQuoteApprovalPage fed706761^ -- src tests e2e` retorna SO os proprios arquivos removidos + tests/scenarios/aprovacao-publica-roteamento.mjs (teste que afirma a NAO-ligacao) — nenhuma rota a importava. Na main hoje as 3 rotas publicas (/approve/:token, /proposta/:token, /public/orcamento/:token/aprovacao) carregam @/pages/QuoteApprovalPage (origin/main:src/routes/config/public.ts:45-46,49-50,77-78), que de fato renderiza QuoteApprovalCard + QuoteSignaturePa [...]
- **Refutacao:** Tentei derrubar por tres vias e nenhuma fechou. (1) Substituto REALMENTE roteado: src/routes/config/public.ts:45-46 (/approve/:token), :49-50 (/proposta/:token) e :77-78 (/public/orcamento/:token/aprovacao) carregam lazyWithRetry(() => import('@/pages/QuoteApprovalPage')); nao ha nenhuma rota, nem import dinamico, apontando para a pagina apagada em src/ no HEAD 09446d49 (git grep -l 'PublicQuoteApprovalPage|public-approval' no HEAD so retorna docs/**; e2e/routes/_catalog.ts:49-50 referencia os C [...]

### `src/pages/admin/AdminConexoesStatusPage.tsx`

- **Veredito:** `SUBSTITUIDO_VIVO`
- **Evidencia:** 1) Conteudo apagado (`git show ccb8551e8^:src/pages/admin/AdminConexoesStatusPage.tsx`, 344 linhas): pagina React com 3 recursos — diagnostico de credenciais por ambiente (REQUIRED_SECRETS_BY_ENV promobrind/crm, classifica missing/empty lendo integration_credentials.length), leitura de external_connections (id,type,name,env_key,status,secret_refs) e render de <ExternalConnectionsSyncLogPanel />. 2) Consumidor vivo no PAI: NENHUM — `git grep -l "AdminConexoesStatusPage" ccb8551e8^ -- src tests e2e` devolve so o proprio arquivo; a rota /admin/conexoes/status ja apontava para outra pagina em `ccb8551e8^:src/routes/config/dev.ts:30-32` (`component: lazyWithRetry(() => import("@/pages/admin/Admin [...]
- **Refutacao:** Tentei derrubar e nao consegui. (1) Ponto decisivo: a pagina ja era INALCANCAVEL antes do delete - em ccb8551e8^:src/routes/config/dev.ts:31-33 a rota /admin/conexoes/status ja apontava para import("@/pages/admin/AdminConexoesPage"), entao nenhum roteador conseguia renderizar o arquivo apagado. (2) Zero consumidores de codigo no pai: `git grep -l "AdminConexoesStatus" ccb8551e8^` na arvore INTEIRA (sem filtro de path) devolve apenas 9 artefatos de docs/ (CSV/JSON de auditoria, docs/RECUPERACAO/e [...]

### `src/pages/public-approval/PublicQuoteItems.tsx`

- **Veredito:** `SUBSTITUIDO_VIVO`
- **Evidencia:** `git show fed706761^:src/pages/public-approval/PublicQuoteItems.tsx` (131 linhas): lista de itens (imagem, SKU, cor, personalizacoes) e bloco de totais (subtotal, desconto, frete CIF/FOB). `git grep -l -E "PublicQuoteItemsList|PublicQuoteTotals" fed706761^ -- src tests e2e` retorna so ele proprio e PublicQuoteApprovalPage.tsx — sem consumidor fora da pagina morta. Na main, a mesma informacao e renderizada por QuoteApprovalCard: itens com quantidade x preco unitario e personalizacoes em origin/main:src/components/quotes/QuoteApprovalCard.tsx:47-58, frete em :76, montado em :134-135 e chamado pela QuoteApprovalPage roteada (QuoteApprovalPage.tsx:83-93).
- **Refutacao:** Achei diferenca de renderizacao, mas ela NAO e perda recuperavel — e redacao decidida no banco. O que a apagada mostrava e o card vivo nao mostra: imagem do produto, swatch de cor (color_hex), nome da tecnica e custo por personalizacao, e o bloco de totais (subtotal, desconto com %, rotulo de frete CIF/FOB/Retirada). Checando a origem do dado: a projecao publica viva (supabase/migrations/20261118130600_redact_public_quote_approval_costs.sql, funcao quote_approval_public_items) devolve SO product [...]

### `src/pages/public-approval/PublicQuoteStatusScreens.tsx`

- **Veredito:** `SUBSTITUIDO_VIVO`
- **Evidencia:** `git show fed706761^:src/pages/public-approval/PublicQuoteStatusScreens.tsx` (144 linhas): telas Loading/Expired/AlreadyResponded/Error/Submitted da pagina legada. Consumidores no PAI (`git grep -l PublicQuoteStatusScreens fed706761^ -- src tests e2e`): so PublicQuoteApprovalPage.tsx e tests/public-approval/PublicQuoteStatusScreens.test.tsx (teste do proprio orfao, removido no mesmo commit). Na main os mesmos estados existem na pagina viva: Skeleton de carregamento (QuoteApprovalPage.tsx:23), erro de servico (:25-32), link invalido/expirado (:34-40) e estado respondido via `isResponded` (:41) com `response`/`responseNotes` em QuoteApprovalCard.tsx:115,137.
- **Refutacao:** Confirmei o orfao (no pai so PublicQuoteApprovalPage.tsx e o proprio teste tests/public-approval/PublicQuoteStatusScreens.test.tsx, apagado junto) e os estados vivos: carregando (QuoteApprovalPage.tsx:22, Skeleton), servico fora (:24-31), link invalido/expirado (:33-40, a RPC filtra expires_at e valid_until em 20261213040000:51-54, entao expirado cai aqui) e respondido (:42 isResponded -> QuoteApprovalCard.tsx:83-93 ResponseBlock + badge :124-126). O unico furo real que encontrei: as telas apaga [...]

### `src/pages/public-approval/usePublicQuoteApproval.ts`

- **Veredito:** `SUBSTITUIDO_VIVO`
- **Evidencia:** `git show fed706761^:src/pages/public-approval/usePublicQuoteApproval.ts` (231 linhas): hook que buscava a proposta e gravava a resposta. Consumidores no PAI: so a pagina removida e seu proprio teste (`git grep -l usePublicQuoteApproval fed706761^ -- src tests e2e`). Ele falava com a edge `quote-public-view`, que na main responde 410 `endpoint_descontinuado` (supabase/functions/quote-public-view/index.ts:13-26) e esta despublicada (ficha docs/pendencias/EDG-08-...md: `runtime: "source-only"`, fora do allowlist). O caminho vivo usa a edge `quote-approval`, que esta no allowlist de deploy (.github/workflows/deploy-sicoob-functions.yml:139) e no contrato atomico get_public_quote_approval/submit [...]
- **Refutacao:** Li os dois. O hook apagado so fala com supabase.functions.invoke('quote-public-view') (invokePublicQuote), que hoje devolve 410 endpoint_descontinuado em qualquer chamada (supabase/functions/quote-public-view/index.ts:12-26) e nem esta no allowlist de deploy — recupera-lo seria religar um cliente de endpoint morto. O caminho vivo cobre as duas operacoes: leitura em src/hooks/useQuoteApprovalToken.ts:43-55 (invoke 'quote-approval', action get_data -> RPC get_public_quote_approval) e gravacao em Q [...]

### `src/utils/formatters.ts`

- **Veredito:** `SUBSTITUIDO_VIVO`
- **Evidencia:** Tinha formatCurrency, formatDate, formatCNPJ, formatPhone. Zero importadores de '@/utils/formatters' no pai — os dezenas de hits de formatCurrency em src/ apontavam para src/lib/format.ts, nao para este arquivo. Substitutos vivos: src/lib/format.ts:18 (formatCurrency), :31 (formatCNPJ), :36 (formatPhone), importado por src/pages/quote-view/useQuoteViewData.ts e dezenas de componentes de carrinho/BI/compare; e src/lib/date-utils.ts:12 (formatDate, com variantes formatDateTime/Relative/Compact/Long/Smart), superior ao formatDate apagado.
- **Refutacao:** Confirmado: nenhum import de '@/utils/formatters' no pai. Substitutos vivos e equivalentes ou melhores: src/lib/format.ts:19 formatCurrency (mesmo fallback 'R$ 0,00', via Intl cacheado), :31 formatCNPJ e :36 formatPhone (mesmas regex, com guarda extra contra null), alem de formatCurrencyCompact/formatUnitPrice; src/lib/date-utils.ts:12 formatDate (mesmo default dd/MM/yyyy, mesmos retornos '-' e 'Data Invalida', usando parseISO em vez de new Date — mais correto para ISO) com formatDateTime/Time e [...]

### `src/utils/quote-data-mapper.ts`

- **Veredito:** `SUBSTITUIDO_VIVO`
- **Evidencia:** Mapeava Quote -> ProposalTemplateData (itens, personalizacoes, composedCode SKU-cor, desconto). Zero importadores no pai. O mesmo mapeamento esta vivo em src/pages/quote-view/useQuoteViewData.ts:51 (`composedCode: getComposedProductCode(item)`) e :59 (`personalizations: (item.personalizations || []).map(...)`), que produz o `proposalData` consumido em src/pages/QuoteViewPage.tsx:104 (PdfGenerationDialog proposalData={state.proposalData}) e :154 (<ProposalHtmlTemplate data={state.proposalData} />). QuoteViewPage esta roteada em src/routes/config/quotes.ts:45.
- **Refutacao:** Confirmado zero importadores de mapQuoteToProposalData no pai. Mapeamento vivo em src/pages/quote-view/useQuoteViewData.ts:41-44 (getComposedProductCode SKU-cor), :46-71 (buildProposalItem com personalizacoes, kit_group_id/kit_name) e :84-116 (buildProposalData), alimentando useProposalData (:182-192) consumido em src/pages/QuoteViewPage.tsx:104 (PdfGenerationDialog proposalData=...) e :154 (<ProposalHtmlTemplate data=.../> para impressao), rota /orcamentos/:id em src/routes/config/quotes.ts:45. [...]

### `src/utils/quotePdfUtils.ts`

- **Veredito:** `SUBSTITUIDO_VIVO`
- **Ressalva do cetico:** na pratica MORTO_OBSOLETO
- **Evidencia:** generateQuotePDF montava um PDF 'ORDEM DE COMPRA' com jsPDF + jspdf-autotable lendo quotes/quote_items. Zero importadores no pai (`git grep -l generateQuotePDF a9baa2a5e^ -- src tests e2e` = so o proprio arquivo). Substitutos vivos: src/utils/proposalPdfReactGenerator.ts:95 (generateProposalPDFv2), chamado em src/pages/quote-view/useQuoteViewData.ts:201 e no dialogo src/components/quotes/PdfGenerationDialog.tsx:88, renderizado por QuoteViewPage.tsx:104 (rota quotes.ts:45); e, para pedido, src/utils/orderExportUtils.ts:55/146 (exportOrdersToPDF/exportToPDF) importados por src/pages/OrdersPage.tsx:14 (rota /pedidos, App.tsx:165) e src/components/orders/detail/OrderDetailHeader.tsx:9.
- **Refutacao:** Confirmado: `git grep -l generateQuotePDF a9baa2a5e^ -- src tests e2e` = so o proprio arquivo, sem import dinamico. Substitutos vivos e roteados: src/utils/proposalPdfReactGenerator.ts (generateProposalPDFv2) chamado em src/pages/quote-view/useQuoteViewData.ts:199 e no dialogo src/components/quotes/PdfGenerationDialog.tsx, renderizado por QuoteViewPage.tsx:104 (rota quotes.ts:45); e src/utils/orderExportUtils.ts:55/146 (exportOrdersToPDF/exportToPDF) importados por src/pages/OrdersPage.tsx:14 (r [...]

### `supabase/functions/_shared/tests/integration.test.ts`

- **Veredito:** `SUBSTITUIDO_VIVO`
- **Evidencia:** `git show 9b1cf75e7^:supabase/functions/_shared/tests/integration.test.ts` = 16 linhas, 2 Deno.test que comparam constantes: `assertEquals(200, 200)` (comentario no proprio arquivo: "deixamos o scaffold") e `assertEquals(status, 400)` sobre um literal calculado na linha acima. Zero contato com `health-check`. Consumidor no PAI: so o runner por glob `scripts/deno-test.mjs` (nenhum import nominal em src/tests/e2e). Substituto do MESMO commit, vivo na main: `tests/edge-functions/health-check-contrato.test.ts:15-43` — le `supabase/functions/health-check/contract.ts` e afirma 204 no OPTIONS, `JSON.stringify({ status: "ok" })` + 200 no GET, 405 com `Allow: "GET, OPTIONS"`, `Cache-Control: no-store [...]
- **Refutacao:** Tentei derrubar e nao achou furo. (1) Conteudo no pai conferido por mim: 16 linhas, `assertEquals(200, 200)` e `assertEquals(status, 400)` sobre literal calculado na linha de cima — zero contato com health-check, zero asserção sobre codigo de producao; capacidade perdida = nenhuma. (2) Consumidor: `git grep -l -E "integration\.test|webhook_test" 9b1cf75e7^` fora de docs/ retorna so `scripts/deno-test.mjs`, que descobre por varredura de diretorio (`percorrer()` + sufixo `.test.ts`/`_test.ts`) e t [...]

### `supabase/functions/tests/webhook_test.ts`

- **Veredito:** `SUBSTITUIDO_VIVO`
- **Evidencia:** `git show 9b1cf75e7^:supabase/functions/tests/webhook_test.ts` = 13 linhas: um objeto `CORS_HEADERS` nunca usado e um unico `Deno.test("Webhook Inbound - Basic Test")` cujo corpo inteiro e `assertEquals(1, 1)` com o comentario "Mocking the behavior for a basic test". Nao importava `webhook-inbound` nem `webhook-dispatcher`. Consumidor no PAI: apenas `scripts/deno-test.mjs` por glob; `git grep -l -E "integration\.test|webhook_test" 9b1cf75e7^ -- src tests e2e scripts .github supabase package.json` retorna so esse runner. Substituto do MESMO commit, vivo na main: `tests/edge-functions/webhook-inbound-assinatura.test.ts:33-60` — 5 testes reais de HMAC: cabecalho `x-signature-256` e prefixo `sha [...]
- **Refutacao:** Tentei derrubar e nao achou furo. (1) Conteudo no pai conferido por mim: 13 linhas, um `CORS_HEADERS` declarado e nunca usado e um unico `Deno.test("Webhook Inbound - Basic Test")` cujo corpo e `assertEquals(1, 1)`; nao importava `webhook-inbound` nem `webhook-dispatcher`. O unico candidato a "capacidade perdida" seria o CORS do inbound, mas o arquivo nunca o asseriu — e o cabecalho real segue vivo no fonte (`supabase/functions/webhook-inbound/index.ts:21` tem `x-signature-256, x-event` no Acces [...]

### `src/components/auth/QuickTestLogin.tsx`

- **Veredito:** `MORTO_OBSOLETO`
- **Evidencia:** Sem consumidor no commit PAI: `git grep -l QuickTestLogin 615d97d71^ -- src tests e2e` devolve apenas a propria definicao (615d97d71^:src/components/auth/QuickTestLogin.tsx). Segredo no codigo do front: linha 11 `const TEST_PASSWORD = import.meta.env.VITE_SICOOB_TEST_USER_PASSWORD || "password123"` e e-mails literais (:17 pa@teste.com, :25 singular@teste.com, :33 central@teste.com, :41 gestor@teste.com) — todo VITE_* vai para o bundle publico, e o repo e publico. As duas edges que ele chamava continuam com consumidor VIVO e ROTEADO na main de hoje: `auth-integrity-check` via src/components/admin/qa/AuthIntegrityCard.tsx:88 -> src/hooks/useAuthIntegrityCheck.ts, e `sicoob-seed` via src/pages/ [...]
- **Refutacao:** Tentei derrubar e nao consegui: o arquivo estava morto de verdade. `git grep -n QuickTestLogin 615d97d71^` em TODO o repo (nao so src/tests/e2e) devolve apenas a propria definicao mais 30+ citacoes em docs/ — zero codigo. Nao ha index.ts em src/components/auth no pai (`git ls-tree -r 615d97d71^ -- src/components/auth` lista 5 .tsx soltos), logo nao ha re-export; os unicos `lazy(() => import(...))`/`import()` em src/pages/Auth.tsx apontam para ForgotPasswordForm e @/lib/diagnostics, nunca para Qu [...]

### `src/components/dashboard/index.ts`

- **Veredito:** `MORTO_OBSOLETO`
- **Evidencia:** Barrel de 14 linhas que só reexportava DraggableDashboard e seus tipos (`git show 001247e01^:src/components/dashboard/index.ts`). Nenhum arquivo importava '@/components/dashboard' como barrel: no pai, os consumidores de src/pages/CustomizableDashboard.tsx importam widget por widget ('@/components/dashboard/UpcomingDatesWidget', QuickActionsPanel, RecentKitsWidget, etc.). Sem o DraggableDashboard, o arquivo não tem nada a exportar.
- **Refutacao:** Confirmei no commit pai: o barrel de 14 linhas so reexportava DraggableDashboard, DraggableWidget, WidgetPicker, useDashboardWidgets e 5 tipos, todos de './DraggableDashboard'. Nenhum arquivo em src/, tests/ ou e2e/ importava '@/components/dashboard' (nem variantes com aspas simples/duplas); as unicas mencoes no repo inteiro sao docs e o grafo de importacoes gerado, que confirma index.ts como unico importador de DraggableDashboard. Sem import dinamico (nenhum import() com essa string). Ressalva [...]

### `src/hooks/simulation/simulationClipboard.ts`

- **Veredito:** `MORTO_OBSOLETO`
- **Ressalva do cetico:** não recuperar (decisão final igual, rótulo e justificativa errados
- **Corrigido pelo cetico** (era `SUBSTITUIDO_VIVO`)
- **Evidencia:** Unico arquivo dos 9 que a ficha DOC-24 NAO nomeia na lista 'O que sobra' — foi levado junto por ser folha do cluster. Medido: `git grep -n "simulation/simulationClipboard" 560062a49^ -- src tests e2e` devolve so src/hooks/useSimulation.ts:15 e :413, ambos apagados no mesmo commit. Exportava copyOptionToClipboard, copyAllOptionsToClipboard e formatCurrency (reexportado por useSimulation.ts:413).
- **Refutacao:** A decisão prática (não recuperar) se confirma, mas o rótulo SUBSTITUIDO_VIVO não se sustenta em dois pontos que medi eu mesmo. 1) NÃO existe substituto: existe reimplementação paralela. `git grep -n "simulationClipboard|copyOptionToClipboard|copyAllOptionsToClipboard" 560062a49^ -- src tests e2e` devolve exatamente 1 importador de código: src/hooks/useSimulation.ts:15 e :413 (reexport de formatCurrency), apagado no mesmo commit. Nenhum import dinâmico (`git grep "import(.*simulator/" 560062a49^ [...]

### `src/lib/storage-resilience.ts`

- **Veredito:** `MORTO_OBSOLETO`
- **Evidencia:** Fazia upload com fallback automatico do bucket 'personalization-images' para 'personalization-images-secondary'. Zero importadores no pai (`git grep -l storage-resilience a9baa2a5e^ -- src tests e2e` = so docs). O bucket de fallback era um buraco de seguranca, nao uma capacidade: a migration viva supabase/migrations/20261201234000_fecha_bucket_personalizacao_secundario.sql mede em producao 'personalization-images-secondary TRUE (publico), sem limite de tamanho, 0 objetos' e registra 'Nada e apagado: o bucket tem 0 objetos e nenhuma referencia em src/, supabase/functions ou scripts/'. O codigo apagado subia com upsert:true direto nesse bucket, fora da quarentena de upload (SIC-072/PLC-40).
- **Refutacao:** Confirmado: `git grep -l storage-resilience a9baa2a5e^ -- src tests e2e scripts supabase` = 0 e `resilientUpload`/`getResilientUrl` so apareciam no proprio arquivo (sem import dinamico, sem re-export por index). Era codigo real, mas inalcancavel, e o fallback era buraco de seguranca: a migration viva supabase/migrations/20261201234000_fecha_bucket_personalizacao_secundario.sql mede 'personalization-images-secondary TRUE (publico), sem limite, 0 objetos' (linha 9), tira o publico (:33) e troca as [...]

### `src/lib/system/dev-infra-messages.ts`

- **Veredito:** `MORTO_OBSOLETO`
- **Evidencia:** 9 linhas marcadas pelo proprio autor como '@deprecated Use devInfraGate.shouldShow(isDev) diretamente ou o hook useDevGate(). Mantido para compatibilidade durante a migracao'. Delegava tudo para devInfraGate.shouldShow. Zero importadores em src/ no pai; a unica referencia era um vi.mock em tests/components/BridgeStatusBanner.test.tsx. O alvo da delegacao continua vivo: src/lib/system/dev-gate/DevInfraGate.ts (+ providers.ts, types.ts) e o hook @/hooks/useDevGate, que o proprio teste ja mocka em paralelo (BridgeStatusBanner.test.tsx:52-57, comentario 'ja que o componente o usa agora').
- **Refutacao:** Confirmado: 9 linhas marcadas @deprecated pelo proprio autor, delegando a devInfraGate.shouldShow; unica referencia no pai era um vi.mock em tests/components/BridgeStatusBanner.test.tsx:47, nenhum import em src. Furo potencial que testei: esse teste NAO foi apagado pelo commit e ainda mocka o modulo inexistente (linha 47 na main) — rodei `npx vitest run tests/components/BridgeStatusBanner.test.tsx` e passou (4/4), porque o componente migrou para o hook (src/components/system/BridgeStatusBanner.t [...]

### `src/pages/sicoob/orders/tsconfig.probe.41777.json`

- **Veredito:** `MORTO_OBSOLETO`
- **Evidencia:** `git show 8a19f1e71^:src/pages/sicoob/orders/tsconfig.probe.41777.json` -> 4 linhas de JSON: {"extends":"./tsconfig.app.json","include":["src/pages/sicoob/orders/OrderDetailPage.tsx"]}. Nao e codigo: e o tsconfig temporario que o checador de tipos gera por arquivo. `git grep -n 'tsconfig.probe' origin/main -- scripts/tscheck-files.mjs .gitignore` -> scripts/tscheck-files.mjs:51: `const cfgPath = \`tsconfig.probe.${process.pid}.json\`;` (o 41777 do nome e o PID daquela execucao) e .gitignore:48: `tsconfig.probe.*.json` (ja ignorado na main). Nenhum consumidor do arquivo em si: `git grep -l 'tsconfig.probe' 8a19f1e71^ -- src tests e2e scripts package.json` so retorna scripts/tscheck-files.mjs [...]
- **Refutacao:** Tentei derrubar e nao consegui. (1) Conteudo verificado: `git show 8a19f1e71^:src/pages/sicoob/orders/tsconfig.probe.41777.json` -> apenas {"extends":"./tsconfig.app.json","include":["src/pages/sicoob/orders/OrderDetailPage.tsx"]}; zero codigo, zero regra de negocio, zero estado de UI — nao ha capacidade a perder. (2) Era lixo QUEBRADO, nao so inutil: o `extends: "./tsconfig.app.json"` resolve na propria subpasta, e `git ls-tree 8a19f1e71^ -- src/pages/sicoob/orders/tsconfig.app.json` nao retorn [...]

### `src/services/encryption.ts`

- **Veredito:** `MORTO_OBSOLETO`
- **Evidencia:** Sem consumidor no commit PAI: `git grep -l -E "protectPII|revealPII|services/encryption|encryptData|decryptData" 615d97d71^ -- src tests e2e` devolve apenas a propria definicao. Segredo no codigo: linhas 85 e 90 usavam `import.meta.env.VITE_APP_ENCRYPTION_KEY || 'sicoob-fallback-secret-2026'` — chave de AES-GCM atras de prefixo VITE_* (publico no bundle) com fallback literal no repo publico; se fosse ligado, cifraria PII com chave que qualquer pessoa le. Era controle de seguranca so aparente: docs/execucao/lacunas-funcionalidades-2026-11-29/README.md:860 ja registrava que "o modulo nao e alcancavel a partir de src/main.tsx (verificado pelo fecho de imports)" enquanto public/reports/AUDIT_REP [...]
- **Refutacao:** Tentei derrubar pelo angulo mais perigoso — dado cifrado preso no banco — e o angulo nao existe. `git log --oneline -S"services/encryption" -- src ':!src/services/encryption.ts'` e `git log --oneline -S"protectPII" -- src ':!src/services/encryption.ts'` devolvem ZERO commits em toda a historia da main: o modulo nunca teve consumidor em nenhuma revisao, nao so no commit pai. Logo protectPII nunca cifrou nada, nao ha ciphertext orfao em producao e apagar revealPII nao tornou nenhum dado ilegivel. [...]

