# Anexo B: Arquitetura, Manutenibilidade, Performance, Qualidade e Tipagem

> Anexo da [auditoria técnica rumo ao 10/10](../AUDITORIA_10_10_2026-11-28.md). Código lido em `a2432e87e` (25/12/2026); comparação com a edição de 28/11 (`ab8d28aa59`). Gerado só por leitura: nada foi corrigido. **NÃO VERIFICADO** = sem como medir, com o motivo. "Função" ou "edge" é edge function; "RPC" é função do banco chamável pela API; "retrato" é a coleta do banco publicada na branch `contexto` (25/12, 06:49 UTC).
>
> Régua das medidas, para comparar com 28/11, na tabela abaixo.

---

**Método.** Medi a árvore de 28/11 (`git archive ab8d28aa59`) e a de hoje com os mesmos scripts (AST do TypeScript em Node, Python e grep). As variações comparam a mesma régua; onde o relatório antigo usou outra, digo. `npm ci`, `tsc`, `eslint` e build **não foram executados**. O tamanho do bundle e o comportamento do Lighthouse vêm de logs de CI de hoje.

| Medida | 28/11 (minha régua) | 25/12 | Variação |
|---|--:|--:|---|
| Arquivos TS/TSX em `src` / linhas | 1.954 / 325.042 | 2.053 / 346.210 | +99 / +21,2 mil |
| Edges (pastas com função) | 109 | 114 | +5 |
| Telas `.tsx` que importam o client do Supabase | 176 | **188** | +12 (21 entraram, 9 saíram) |
| Telas que chamam `from/rpc/invoke` / chamadas | 166 / 368 | 175 / 385 | pior |
| `functions.invoke` / arquivos | 171 / 95 | 180 / 108 | pior |
| Ciclos de import (com tipos) / só de valor | 15 / 2 | **14 / 2** | leve melhora |
| Imports de valor de components/hooks para pages | 25 | 29 | pior |
| Arquivos com mais de 300 linhas (`src`) | 240 | **259** | +19 |
| Arquivos com mais de 500 linhas (`src`, com `types.ts`) | 61 | **71** | +10 |
| Funções acima de 50 / 300 linhas (`src`) | 841 / 41 | 888 / 40 | pior / estável |
| Arquivos inalcançáveis a partir de `main.tsx` | 287 (39,6 mil linhas) | **37 (2,4 mil)** | **−87%** |
| Nomes de componente duplicados | 13 (relatório antigo: 40) | 5 | melhor |
| Linhas duplicadas (blocos de 12+) `src` / edges | 0,9% / 1,9% | 0,8% / 1,1% | melhor |
| `any` em `src` / nas edges (com testes) | 2 / 232 | 3 / 217 | estável / melhor |
| `as unknown as` em `src` | 129 | **162** | +33 |
| Casts `as` (sem `as const`) em `src` | 1.561 | 1.850 | +289 |
| `console.error` / chamadas `logger.*` em `src` | 265 / 263 | 260 / 303 | melhor |
| Catch só com comentário em `src` | 108 | 129 | +21 |
| Consulta ao banco sem olhar `error` (`src` / edges) | 91 / 57 | 93 / 65 | pior |
| `staleTime` literais / valores distintos | 227 / 20 | 247 / 22 | pior |
| Arquivos de `src` fora do Prettier (sem o plugin Tailwind) | 1.766 | **1.832** | +66 |
| Dependências com major atrasada | 36 | 35 | igual |
| Chunks JS / gzip total (log de CI) | 707 / 3,24 MiB | **812 / 3,64 MiB** | +12% |

---

### 1. Arquitetura: nota 6,0 (28/11: 6)

**Por que essa nota.** O que segura a nota é real: autorização de edges com fonte única, transições no servidor, rotas com lazy, 11 ADRs e o Bitrix24 fora do código das edges. A limpeza de 250 arquivos mortos deixou o mapa do sistema honesto. Não sobe porque a fronteira continua sem trava: 21 telas novas falando direto com o banco em 27 dias e nenhum contrato comum entre front e edges. O módulo de ocorrências nasceu duplicado. Não desce porque quase todo o crescimento veio de funcionalidade nova, sem novos ciclos.

**Situação dos gaps de 28/11**

| Gap | Situação | Evidência no HEAD |
|---|---|---|
| Telas falam direto com o banco, sem trava de lint | **PIOROU** (176 → 188) | `grep no-restricted-imports eslint.config.js` = 0. Exemplos novos: `src/pages/sicoob/admin/CampaignsPage.tsx`, `src/pages/MeuPerfilPage.tsx`, `src/components/sicoob/orders/OrderPaymentReceiptsCard.tsx` |
| Wrapper com circuit breaker quase sem uso | **ABERTO** | 1 consumidor: `src/services/OrderService.ts:6` (definido em `src/lib/edge-function-client.ts:9`), contra 180 `functions.invoke` |
| Ciclos de import | **PARCIAL** (15 → 14) | De valor sobram 2: `cart-utils` (4 arquivos) e `ProposalSections` ↔ `ProposalHtmlTemplate` |
| Imports no sentido errado (→ pages) | **PIOROU** (25 → 29) | `src/hooks/useMagicUpState.ts` → `src/pages/magic-up/magicUpStrategy.ts`; 13 em `src/components/admin/telemetry/` |
| Front e edges sem contrato comum | **ABERTO** | Cópias manuais: `src/lib/mcp/scopes.ts:4`, `src/components/admin/connections/secretWhitelist.ts:4`, `src/lib/notification-template-render.ts:5`. Conferi: escopos MCP e lista de segredos estão iguais hoje |
| Edges sem import map | **ABERTO** | supabase-js em 5 versões (2.42.7 ×3, 2.45.0 ×9, 2.49.4 ×55, 2.95.0 ×11, 2.119.0 ×10); std em 4; zod em 3.22.4 e 3.23.8 |
| Bridges genéricos grandes | **PIOROU** | `external-db-bridge/index.ts` 1.953 → 1.981 linhas; `crm-db-bridge/index.ts` 1.283 → 1.388 |
| Domínio de pedidos duplicado | **ABERTO** | `OrderStatus` em `src/types/orders.ts:1`, `src/types/sicoob/orders.ts:3` e `src/lib/order-status-config.ts:11`; transições em `src/constants/orders.ts:42` e `src/types/sicoob/orders.ts:34` |
| Dois ADRs com o número 0001 | **ABERTO** | `docs/adr/0001-nomes-de-buckets-storage.md` e `0001-ssot-external-db.md`; não há 0010 |

**Achados novos**

- **MÉDIA — O módulo de ocorrências de pedido existe duas vezes.** Uma regra mudada em uma tela não muda na outra, e o atendimento vê comportamentos diferentes para a mesma ocorrência.
  - Versão A: `src/components/sicoob/orders/OrderIncidentsTab.tsx` (509 linhas) com `src/hooks/sicoob/useOrderIncidents.ts` e `src/lib/sicoob/orderIncidents.ts:32`.
  - Versão B, de 23/12: `src/components/orders/OrderIncidentsPanel.tsx` (519) com `src/services/sicoob/incidentService.ts:55`.
  - São as mesmas tabelas e RPCs, com tipos e matriz de transições copiados. As matrizes estão idênticas hoje.
- **BAIXA — O gate que confere objetos do banco está cego para 12 itens já aplicados.** `scripts/db/.check-runtime-refs-allowlist.json` libera 13 objetos como "pendentes em produção"; 12 já aparecem no retrato do banco. Se um deles sumir, o CI não acusa.
- **BAIXA — A importação em massa de produtos não grava em produção.** `local_products` está no código (`src/lib/local-products.ts:81`) e nos tipos, mas não no banco. A tela avisa (`:76`), e a pendência está registrada na allowlist.

**Checklist**

| Item | Estado | Evidência |
|---|---|---|
| Separação UI/lógica/dados | parcial | 188 telas com o client do banco |
| Padrão explícito e consistente | parcial | hooks, services e acesso direto convivem |
| Pastas previsíveis | parcial | 72 hooks fora de `src/hooks`; dois `OrdersPage` e dois `OrderDetailPage` |
| Desacoplamento entre módulos | parcial | 29 imports para `pages` |
| Sem dependência circular | parcial | 2 ciclos de valor, 14 com tipos |
| Inversão de dependências | parcial | edges novas injetam dependências (`dispatch-notification-queue/index.ts:87`); o front quase não |
| Boundary entre domínios | ✘ | sem regra de lint; ocorrências duplicadas |
| Comunicação entre serviços | parcial | contratos só no lado das edges (`_shared/*-contract.ts`) |
| ADRs | ✔ com ressalva | 11 em `docs/adr`; número 0001 repetido |
| Extensibilidade | parcial | rotas por configuração em `src/routes/config/` |

**Gaps para 10/10:** acesso ao banco só por services e hooks, com lint; contratos únicos front↔edge; uma versão por biblioteca nas edges; zero ciclos; um só módulo de ocorrências e de status de pedido.

**Ações corretivas**

1. **[ALTA] Travar o client do Supabase nas telas** · Impacto: A · Esforço: B · Tipo: Código · `eslint.config.js`
   `no-restricted-imports` como erro em `src/components/**` e `src/pages/**`. O gate já compara por arquivo e regra com a base, então não reprova o legado:
   ```js
   { files: ['src/components/**/*.tsx','src/pages/**/*.tsx'],
     rules: { 'no-restricted-imports': ['error', { paths: ['@/integrations/supabase/client'] }] } }
   ```
   *Aceite:* PR com tela nova importando o client falha; a contagem de 188 só cai. O `eslint src` passa a listar o legado como erro, então regravar `.eslint-baseline.json`.
2. **[MÉDIA] Unificar ocorrências** · M · B · Código · arquivos acima. Ficar com `useOrderIncidents` e `orderIncidents.ts`; `OrderIncidentsPanel` passa a consumi-los e `incidentService.ts` sai. *Aceite:* uma matriz de transições no `src`.
3. **[MÉDIA] Import map das edges** · M · M · Código + Config (CI, chama o dono) · `supabase/functions/deno.json`, `ci.yml:159,163`. Começar pelos 12 arquivos em 2.42.7 e 2.45.0. *Aceite:* uma versão de supabase-js, zod e std no grep.
4. **[MÉDIA] Contratos compartilhados** · M · M · Código · mover escopos MCP, lista de segredos e template de notificação para um módulo sem dependência de Deno, importado pelos dois lados. Paliativo barato: teste que compara as cópias. *Aceite:* divergência quebra o CI.
5. **[BAIXA] Limpar a allowlist de objetos** · B · B · Config · `scripts/db/.check-runtime-refs-allowlist.json`. *Aceite:* só `local_products` fica.

---

### 12. Manutenibilidade: nota 5,5 (28/11: 5)

**Por que essa nota.** Sobe meio ponto por uma limpeza grande e comprovada: 287 → 37 arquivos inalcançáveis, sete vezes menos código morto, mocks fora do caminho real. Não sobe mais porque o tamanho dos arquivos piorou: 71 passam de 500 linhas, 3 deles nascidos já grandes e 8 que cruzaram o limite no período. As 35 majors atrasadas não andaram. Nas edges, `expert-chat` tem uma função com complexidade 144.

**Situação dos gaps de 28/11**

| Gap | Situação | Evidência no HEAD |
|---|---|---|
| 61 arquivos com mais de 500 linhas | **PIOROU** (71) | `src/hooks/useQuoteBuilderState.ts` 1.125 → 1.231. Novos: `CampaignsPage.tsx` (867), `OrderIncidentsPanel.tsx` (519), `OrderIncidentsTab.tsx` (509) |
| 240 com mais de 300 linhas | **PIOROU** (259) | contagem por AST |
| Funções longas | **PIOROU** (841 → 888 acima de 50) | `useQuoteBuilderState.ts:554` (678 linhas), `FavoritesPage.tsx:200` (606), `KitBuilderPage.tsx:170` (575) |
| CORS local em edges | **PARCIAL** (18 → 16, minha régua) | `grep 'Access-Control-Allow-Origin'` fora de `_shared` |
| `createClient` próprio nas edges | **PIOROU** (68 → 73) | sem factory em `_shared` |
| Código morto | **RESOLVIDO em grande parte** | 37 arquivos / 2.401 linhas. Sobras maiores: `src/hooks/useTechniquePricingOptions.ts` (290), `src/components/layout/LayoutComponents.tsx` (283). `pricing.service.ts` apagado |
| Edges sem chamador (32) | **PARCIAL** | 6 sem nenhuma menção no código (`cleanup-novelties`, `e2e-auth-test`, `generate-mockup-nanobanana`, `migrate-helper`, `sicoob-seed-debug`, `verify-email`); o inventário de 21/12 lista 12 |
| Mock em produção | **RESOLVIDO** | `ProductMatchPage.tsx:69` só usa fictício com `?demo=1`; `CatalogActiveFilters.tsx:3` busca no banco; `useClientBI.ts:155` só para o cliente de demonstração |
| `staleTime` literais | **PIOROU** (227 → 247) | `CACHE_TIMES` existe em `src/lib/query-config.ts:13`, quase sem uso |
| 35 majors atrasadas | **ABERTO** (35) | react 18→19, vite 6→8, typescript 5.9→7, tailwind 3→4, date-fns 2→4, `@sentry/react` 8→11. Só jsdom subiu. `.github/dependabot.yml` segue com o ignore geral |
| Ferramentas em `dependencies` | **ABERTO** (27) | `package.json`: eslint, vitest, jsdom, prettier, husky, rollup… |
| Lockfile com registry da Lovable | **ABERTO** (57) | host `europe-west1-npm.pkg.dev` |

**Achados novos**

- **MÉDIA — O dependabot tem uma regra que se anula.** O grupo `development-all` pede majors, mas o `ignore` geral bloqueia todas (`.github/dependabot.yml`). Ninguém é avisado de atraso, e as 35 não vão andar sozinhas.
- **BAIXA — Dois menus de template de mockup.** `MockupTemplateMenu.tsx` e `MockupTemplatesMenu.tsx` usam o mesmo hook; um está em `MockupGenerator.tsx:22`, o outro em `MultiAreaManager.tsx:14`.

**Checklist**

| Item | Estado | Evidência |
|---|---|---|
| Complexidade ≤15 | ✔ no front, ✘ nas edges | `src`: 1 função acima (`AiWorkflowRunner.ts:37`). Edges: 112 (`expert-chat/index.ts:607` = 144; `external-db-bridge/index.ts:1002` = 113) |
| Arquivos <200 linhas | ✘ | 553 acima, em 2.046 |
| Duplicação | ✔ | 0,8% no front, 1,1% nas edges |
| Naming | parcial | 5 nomes de componente repetidos |
| Dead code | ✔ com sobra | 37 arquivos |
| Configs externalizadas | parcial | 247 `staleTime` literais |
| Refatorabilidade | parcial | typecheck forte; telas gigantes |
| Débito registrado | ✔ | 697 arquivos em `docs/pendencias` |
| Guia de review | parcial | template de PR e `CONTRIBUTING.md` |
| Dependências atualizadas | ✘ | minor/patch em dia (82 → 44 atrasadas); 35 majors |

**Gaps para 10/10:** nenhum arquivo acima de 500 linhas sem motivo; edges com complexidade controlada; majors em dia; zero órfãos.

**Ações corretivas**

1. **[ALTA] Catraca de tamanho de arquivo** · M · B · CI (chama o dono) · novo script + `ci.yml`. Reprovar arquivo novo acima de 500 linhas e crescimento dos 71 atuais. *Aceite:* o total só cai.
2. **[MÉDIA] Quebrar primeiro o que muda mais** · M · A · Código · `useQuoteBuilderState.ts`, `CampaignsPage.tsx`, `BudgetsTab.tsx` (766), `useGlobalSearch.ts` (800), `expert-chat/index.ts`. *Aceite:* cada um abaixo de 500, com os testes atuais verdes.
3. **[MÉDIA] Majors em ondas** · M · M · Config · `.github/dependabot.yml`, `package.json`. Trocar o ignore `*` por uma lista (react, react-dom, vite, tailwindcss, typescript) e mover as 27 ferramentas para `devDependencies`. *Aceite:* no máximo 15 majors atrás.
4. **[BAIXA] Apagar os órfãos** · B · B · Código. Conferir antes `src/lib/vendor/trim-canvas.ts`: ele é usado por alias em `vite.config.ts` e **não** é morto.

---

### 14. Performance: nota 5,5 (28/11: 6)

**Por que essa nota.** Os problemas mais baratos de 28/11 seguem abertos: o cache de assets, o worker de banco e o `last_login_at`. Dois pontos pioraram: o portão do Lighthouse foi desligado sem querer em 07/12 e o JS total cresceu 12%. Não desce mais porque a base é boa (rotas com lazy, react-query bem configurado, paginação em pedidos e produtos, login isolado do app) e há cerca de 10 usuários.

**Situação dos gaps de 28/11**

| Gap | Situação | Evidência no HEAD |
|---|---|---|
| Assets sem cache imutável | **ABERTO** | `vercel.json` não tem nenhum `Cache-Control`; a regra só existe em `public/_headers:14-15`, que a Vercel ignora. Já descrito em `docs/agentes/servicos.md:67-70` |
| Service worker rebaixa o bundle | **ABERTO** | `public/sw.js:82`: `fetch(request, { cache: 'no-store' })` para HTML e `/assets/*` |
| `import * as Lucide` | **ABERTO** (8 arquivos) | chunk `lucide-react` com 756 kB (146,5 kB gzip) no log de hoje |
| Orçamento de bundle só por chunk | **ABERTO** | `scripts/qa/check-bundle-budget.mjs:9-10` (800/500 KiB); total 3,24 → 3,64 MiB gzip sem alarme |
| Lighthouse só em `/login` | **PIOROU** | ver achado novo |
| Orçamentos sem paginação | **ABERTO** | `src/services/QuoteService.ts:342-345`: `select('*')` com limite 500. Agora registra no log quando corta (`:355-362`), mas a tela não avisa |
| N+1 no front | **PARCIAL** | Ainda em `src/services/sicoob/approvalService.ts:234-250` e `usePersonalizationManager.ts:264-267`. `useTechniquePricingOptions.ts` virou código morto |
| N+1 nas edges | **ABERTO** | `webhook-dispatcher/index.ts:366,390,412,423,458` |
| Worker de monitoração a cada 2 min | **ABERTO, mais lento** (754 → 796 ms de média) | retrato: ~56,2 mil chamadas, 44,8 milhões de ms, a consulta mais cara do banco |
| Dispatchers sem fila chamam a edge a cada minuto | **ABERTO** | definição viva de `dispatch_sicoob_approval_worker` e `dispatch_sicoob_export_worker`: nenhum teste de fila antes do `net.http_post` |
| `last_login_at` a cada leitura de perfil | **ABERTO** | `src/hooks/auth/useUserProfile.ts:22`; ~105 mil UPDATEs acumulados |
| Contagens `exact` na telemetria a cada 30 s | **ABERTO** | `src/pages/admin/telemetry/useOptimizationMetrics.ts:33,40,45` (média de 1.445 ms no retrato) |

**Achados novos**

- **ALTA — O portão de performance do CI está desligado desde 07/12.** Uma piora no login passa verde em toda PR.
  - O commit `144c50be3` moveu as metas para dentro de `ci.collect` (`.lighthouserc.cjs:15`) e apagou `ci.assert`. O `lhci autorun` 0.13.0 só avalia metas quando existe `ci.assert`, ou quando não há `upload`; aqui há `upload`.
  - Prova no log de hoje (run 51736282483): coleta 9 relatórios, grava em disco e termina em "Done running autorun", sem nenhuma avaliação.
  - A PR #1131, de 21/12, ajustou a meta de LCP de 2.600 para 2.800 ms em um bloco que já não rodava.
- **MÉDIA — A tela de pedidos baixa ~290 kB gzip só para os botões de exportar.** `src/pages/sicoob/orders/OrdersPage.tsx:32-34` importa jsPDF (128,5 kB gzip) e xlsx (163 kB) de forma estática. O mesmo em `src/pages/sicoob/reports/SicoobReportsPage.tsx:13-15`. Já era assim em 28/11, sem registro. `AdminVerbasPage.tsx` mostra o jeito certo: `await import('@e965/xlsx')`.
- **MÉDIA — O "Match de Produtos" procura complementares em só 50 produtos.** O comentário diz 500 (`ProductMatchPage.tsx:41`), mas `useProducts()` usa `filters?.limit ?? 50` (`src/hooks/useProducts.ts:86`). A mesma categoria é buscada à parte; complementares, que são de outra categoria, saem dos 50 primeiros em ordem alfabética, de um catálogo de mais de 6.100. O vendedor perde venda cruzada sem saber.
- **BAIXA — Web Vitals coletado duas vezes.** `src/main.tsx` (`reportWebVitals`) e `src/App.tsx:187` (`useWebVitals`, amostra de 100%) observam as mesmas métricas; a segunda grava em `telemetry_events`, a maior tabela do banco (~98,5 mil linhas, 48 MB).
- **BAIXA — Contadores do menu a cada 30 s.** `src/components/layout/SidebarReorganized.tsx:744,758` fazem `count: 'exact'` por usuário com papel de aprovação.

**Checklist**

| Item | Estado | Evidência |
|---|---|---|
| LCP | parcial | `/login` a ~2,65 s no runner (comentário em `.lighthouserc.cjs`); telas internas NÃO VERIFICADO |
| N+1 | parcial | 17 chamadas em laço no `src`, 42 nas edges; parte é paginação legítima |
| Paginação server-side | parcial | pedidos e produtos sim; orçamentos não |
| Cache | ✘ em assets, ✔ em dados | `vercel.json`; `src/lib/query-config.ts:72` |
| Lazy loading | ✔ | 207 chamadas de `lazyWithRetry` |
| Imagens | ✔ | 167 de 204 `<img>` com `loading` |
| Bundle inicial <250 KB gzip monitorado | ✘ | sem medida da carga inicial (28/11: ~350 kB) |
| Pooling | ✔ | conexão `pgbouncer` no retrato |
| Rate limit público | parcial | `_shared/rate-limiter.ts`; ver dimensão 3 |
| Debounce | ✔ | `ProductSearchPanel.tsx:29` |
| Web Vitals | parcial | coletado, em dobro, sem alerta |
| Índices das top queries | parcial | os piores custos são contagens e workers, não falta de índice evidente |

**Gaps para 10/10:** assets imutáveis; Lighthouse valendo e com telas logadas; orçamento da carga inicial; workers só com fila; orçamentos paginados.

**Ações corretivas**

1. **[ALTA] Religar as metas do Lighthouse** · A · B · Config (CI, chama o dono) · `.lighthouserc.cjs`
   ```js
   ci: { collect: { url: [...], numberOfRuns: 3, settings }, assert: { assertMatrix: [ ... ] }, upload }
   ```
   *Aceite:* o log mostra a etapa de asserção, e uma meta impossível de teste reprova a PR.
2. **[ALTA] Cache imutável de assets** · A · B · Config + Código · `vercel.json`, `public/sw.js:82`
   ```json
   { "source": "/assets/(.*)", "headers": [{ "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }] }
   ```
   No service worker, tirar `/assets/` do ramo `no-store` (HTML continua) e incluir `/sw.js` com `no-cache`. A rewrite `/(.*)` pode devolver o `index.html` para um asset inexistente; confirmar que essa resposta não fica com cache longo. *Aceite:* `curl -I` mostra `immutable`; a segunda visita não baixa JS.
3. **[ALTA] Workers só com fila** · M · B · Migration (dono)
   ```sql
   IF NOT EXISTS (SELECT 1 FROM public.sicoob_approval_deliveries
     WHERE state IN ('pending','retry') AND available_at <= now()) THEN RETURN NULL; END IF;
   ```
   Conferir antes os estados que o worker consome. Para a exportação, considerar também os agendamentos vencidos, porque a própria edge os enfileira (`process-batch-export/index.ts:101`). *Aceite:* fila vazia = 0 chamadas; monitor abaixo de 100 ms.
4. **[MÉDIA] Exportação sob demanda** · M · B · Código · `OrdersPage.tsx`, `SicoobReportsPage.tsx`, `CategoriesManager.tsx`, `ImportExportManager.tsx`. *Aceite:* abrir `/sicoob/pedidos` não baixa `xlsx-*` nem `jspdf-*`.
5. **[MÉDIA] Match com candidatos reais** · M · M · Código · `ProductMatchPage.tsx`: buscar por termo complementar no servidor, em vez de filtrar 50 itens. *Aceite:* produto complementar fora dos 50 primeiros aparece.
6. **[MÉDIA] `last_login_at` só no evento `SIGNED_IN`; contagens `estimated`; ícones com mapa nomeado; orçamentos com `.range`** · M · M · Código.

---

### 15. Qualidade de Código: nota 5,5 (28/11: 6)

**Por que essa nota.** O lint do front segue forte e sem erros por regra, o `logger` avançou e os commits são consistentes. Cai meio ponto por três motivos: as edges continuam sem lint, a formatação perdeu a única trava que tinha, e a medição sistemática mostrou erro de banco ignorado em pontos que afetam segurança. O pior caso é um botão que diz ter derrubado sessões e não derruba (também na dimensão 2).

**Situação dos gaps de 28/11**

| Gap | Situação | Evidência no HEAD |
|---|---|---|
| Sem regras com tipo (`no-floating-promises`) | **ABERTO** | `grep floating eslint.config.js` = 0 |
| Edges fora do lint | **ABERTO** | `eslint.config.js:32`; sem `deno lint` em `.github/workflows` |
| Gate conta só erros | **ABERTO** | `scripts/check-eslint-baseline.mjs`: `if (message.severity !== 2) continue` |
| Prettier fora do CI | **PIOROU** (1.766 → 1.832) | nenhum workflow roda `format:check`; o `prettier --write` saiu do `lint-staged` para `.ts/.tsx` |
| Pre-commit perdido no fluxo MCP | **PIOROU** | `--max-warnings=0` também saiu (`d65572b87`, com motivo registrado: travava por dívida herdada) |
| `console.error` × `logger` | **PARCIAL** | 260 × 303 (era 265 × 263) |
| Template de PR duplicado | **PARCIAL** | dois arquivos diferentes continuam em `.github/`; o link fixo de sessão saiu |

**Achados novos**

- **ALTA — "Forçar logout" não encerra sessão nenhuma.** Em um incidente, o administrador vê "Logout global executado" e a conta invadida continua dentro.
  - `supabase/functions/force-global-logout/index.ts:64` e `:158` chamam `auth.admin.signOut(u.id, "global")`. A biblioteca fixada (supabase-js 2.49.4 → auth-js 2.69.1) espera o **JWT da sessão**, não o id do usuário: `signOut(jwt: string, scope)`, enviado como token para `/logout`. Um UUID não é um JWT válido.
  - A função conta cada falha em `errors` e devolve `success: true`. O diálogo mostra o título de sucesso com "0 sessões revogadas, N falhas" (`ForceGlobalLogoutDialog.tsx:130-135`).
  - Os testes confirmam o texto do código, não o efeito: `tests/p0/auth-recovery.test.ts:46` e `tests/p0/edge-functions-failing.test.ts:103` exigem a linha errada.
  - Limite: leitura de código e da biblioteca. Não executei em produção. O erro existe desde antes de 28/11 e não estava no relatório.
- **ALTA — A tela de permissões diz que salvou mesmo quando o banco recusa.** `src/pages/RolePermissionsPage.tsx:125-137` apaga e insere em `role_permissions` sem ler `error` e mostra "Permissões atualizadas com sucesso!". O supabase-js não lança exceção, então o `catch` nunca pega recusa de RLS. Remoção e inclusão também não são atômicas: a remoção pode valer e a inclusão falhar.
- **MÉDIA — Criar usuário pode registrar um papel que não foi dado.** `supabase/functions/manage-users/index.ts:213-222` ignora o erro do `update` em `user_roles`, grava auditoria com `role_concedido` e devolve sucesso. O usuário fica com o papel padrão e a trilha afirma outra coisa.
- **MÉDIA — A fila de notificações pode repetir envio.** `supabase/functions/dispatch-notification-queue/index.ts:119-130` não confere o erro ao marcar como enviada; se a gravação falhar, a próxima rodada manda de novo. Se a leitura de preferências falhar (`:88`), o código usa o padrão com e-mail ligado (`notification-channels.ts:23`), mesmo para quem desligou.
- **MÉDIA — Imagem do produto: sucesso sem gravar.** `useProductImageGallery.ts:365` e `:394-401` ignoram o retorno do `invoke` e mostram "Imagem removida" ou "Imagem principal definida". O catálogo externo é somente leitura por contrato (`src/lib/external-db/bridge.ts:95-104`), então a recusa é o caso esperado.
- **BAIXA — Categoria principal do cliente soma pedido cancelado.** `src/hooks/bi/useClientBI.ts:106` busca itens de todos os pedidos, enquanto as janelas de 90 dias do mesmo painel excluem `cancelado`. A falha dessa consulta também não aparece como indisponível.

Panorama: 93 consultas no `src` e 65 nas edges desestruturam `data` sem `error`; outras 58 e 88 nem guardam o retorno. Parte é telemetria ou limpeza, onde ignorar é aceitável; os casos acima eu li um a um.

**Checklist**

| Item | Estado | Evidência |
|---|---|---|
| Linter estrito | parcial | `src` sim (`eslint.config.js:71-121`), edges não |
| Formatter | ✘ | 1.832 arquivos divergem (Prettier 3.10.2, sem o plugin Tailwind; é piso) |
| Pre-commit | parcial | `.husky/pre-commit`, só `eslint --fix` |
| Style guide | ✔ | `AGENTS.md`, `CONTRIBUTING.md` |
| Code smells | parcial | 888 funções acima de 50 linhas |
| SOLID | parcial | telas com dado, regra e layout juntos |
| Erro não silencioso | ✘ | achados acima |
| Commits semânticos | ✔ | 613 de 613 desde 28/11 seguem `tipo: texto` |
| PR template | parcial | duplicado |
| Sem `console.log` | ✔ no front | 1 no `src`; 101 nas edges |
| TODO rastreado | ✔ | 1 no `src`, 1 nas edges |
| Sem segredos no código | ver Anexo A | dimensão 16 |

**Gaps para 10/10:** zero erro de banco ignorado em escrita; formatação e lint das edges no CI; catraca de warnings; um padrão de log.

**Ações corretivas**

1. **[ALTA] Corrigir o logout forçado** · A · M · Migration (dono) + Código · `force-global-logout/index.ts`, os dois testes e o diálogo. Função `SECURITY DEFINER` só para `service_role`, que apaga as sessões do usuário:
   ```sql
   DELETE FROM auth.sessions WHERE user_id = p_user_id;  -- os refresh tokens caem em cascata; conferir a FK
   ```
   O token de acesso já emitido vale até expirar. Devolver erro quando houver falha e trocar o título do diálogo. *Aceite:* teste de integração com sessão real; depois do logout, o refresh falha.
2. **[ALTA] Salvar permissões por RPC atômica** · A · B · Migration (dono) + Código · `RolePermissionsPage.tsx`. Paliativo imediato: `const { error } = await …; if (error) throw error;`. *Aceite:* recusa do banco mostra erro e mantém as mudanças pendentes.
3. **[ALTA] Barrar escrita sem conferir erro** · A · M · CI + Código. Script AST que falha quando `insert/update/delete/upsert/rpc/invoke` é aguardado sem uso do retorno, com catraca por arquivo e marca explícita para os casos aceitáveis. *Aceite:* `manage-users`, `dispatch-notification-queue` e `useProductImageGallery` corrigidos; o total só cai.
4. **[MÉDIA] Prettier nos arquivos alterados** · M · B · CI (dono). *Aceite:* PR com arquivo tocado fora do padrão falha; uma PR isolada formata o resto.
5. **[MÉDIA] Lint das edges** · M · M · CI (dono) · bloco ESLint ou `deno lint` com catraca. *Aceite:* `any` e `console.log` nas edges só caem.

---

### 18. Tipagem / Type Safety: nota 6,5 (28/11: 7)

**Por que essa nota.** O `strict` com `noUncheckedIndexedAccess` continua, e `any` no front é exceção (3 casos). Cai meio ponto porque os tipos do banco se descolaram do banco: 15 tabelas reais (fora backups) não estão em `types.ts`, e o código novo contorna isso com cast. Foram +33 `as unknown as` e +289 casts em 27 dias, sem gate que perceba. Não desce mais porque o núcleo antigo segue bem tipado e as edges reduziram o `any`.

**Situação dos gaps de 28/11**

| Gap | Situação | Evidência no HEAD |
|---|---|---|
| Drift de tipos sem gate em PR | **PIOROU** | `scripts/db/compare-types-api.mjs` não é chamado por workflow. `schema-baseline-drift.yml` compara o schema com `schema-baseline.sql`, semanal, e não olha `types.ts` |
| Gate só em `src` | **ABERTO** | `tsconfig.app.json` inclui só `src`; `tests/`, `e2e/` e `scripts/` fora |
| Edges sem `noUncheckedIndexedAccess` | **ABERTO** | `ci.yml:159,163`: `deno check --no-config` |
| `any` nas edges | **PARCIAL** | `: any` 128 → 110, `as any` 56 → 55 (grep, minha régua; o relatório antigo dizia 153/67); 8 `@ts-ignore` |
| `as unknown as` | **PIOROU** (129 → 162) | `src/hooks/admin/useAccessSecurity.ts:63-66` |
| Resposta sem validação em runtime | **ABERTO** | `safeParse` em 5 arquivos do `src` (era 3), contra 180 invokes |
| Status como `string` | **PIOROU** (60 → 63 tabelas) | 2 por enum; 432 comparações `status === '…'` com 114 literais |
| `supabase-untyped` | **PIOROU** (8 → 9 arquivos) | `src/lib/supabase-untyped.ts` |

**Achados novos**

- **MÉDIA — `types.ts` está atrás do banco em 15 tabelas e 6 com colunas faltando.** Erro de nome de coluna em código novo só aparece para o usuário, não no build.
  - Tabelas fora dos tipos: `entity_versions`, `espelho_colaboradores`, `espelho_fornecedores`, `espelho_transportadoras`, `pre_login_ip_checks`, `quote_approval_evidence_key_rotations`, `sicoob_brand_competences`, `sicoob_campaigns`, `sicoob_order_incident_events`, `sicoob_order_incidents`, `sicoob_order_item_destinations`, `sicoob_order_item_incident_outcomes`, `sincronizacoes_execucoes`, `user_passkeys`, `webauthn_challenges`.
  - Colunas faltando: `inbound_webhook_events` (7), `scheduled_notifications` (5), `search_analytics` (2), `sicoob_orders` (2), `quotes.campaign_id`, `cost_centers.observacoes`.
  - Consequência no código: `src/hooks/useWebAuthn.ts:52` (`any`, com comentário dizendo que evita regenerar o arquivo), `src/hooks/sicoob/useOrderIncidents.ts:59` e `src/services/sicoob/incidentService.ts:70` (`as never`).
- **BAIXA — `as never` cresceu de 56 para 69 linhas.** É o mesmo contorno por outra porta e não entra na contagem de `any`.
- **BAIXA — `!` nas edges subiu de 210 para 236,** a maior parte em `Deno.env.get(...)!`: segredo ausente vira falha obscura em vez de mensagem clara.

**Checklist**

| Item | Estado | Evidência |
|---|---|---|
| `strict` | ✔ em `src` | `tsconfig.app.json` |
| Zero `any` | ✔ no front, ✘ nas edges | 3 / 217 (AST, com testes) |
| Tipos compartilhados | ✘ | front e edges não compartilham |
| Enums/unions | parcial | bons no código novo (`incidentService.ts:4-19`); banco em `text` |
| Generics | ✔ | `src/lib/edge-function-client.ts:9` |
| Return types | parcial | `explicit-module-boundary-types` desligada |
| Null safety | ✔ no front | 9 `!` no `src`; 236 nas edges |
| Validação runtime de respostas | ✘ | 5 arquivos |
| Props | ✔ | tipadas; `prop-types` desligada de propósito |
| Tipos do banco em dia | ✘ | achado acima |
| Zero `as` injustificado | ✘ | 1.850 casts |

**Gaps para 10/10:** tipos gerados e conferidos em PR; edges e testes no mesmo rigor; respostas validadas; status como enum.

**Ações corretivas**

1. **[ALTA] Regenerar `types.ts` e travar o drift** · A · M · Código + CI (dono, segredo) · `src/integrations/supabase/types.ts`, novo job. Regenerar agora com `supabase gen types --project-id … --schema public`. Alternativa sem segredo novo: comparar `types.ts` com o retrato da branch `contexto`, que já lista tabelas e colunas (foi o que fiz aqui). *Aceite:* 0 tabelas e 0 colunas de diferença, com exceções declaradas; divergência reprova a PR.
2. **[MÉDIA] Remover os contornos depois da regeração** · M · B · Código · `useWebAuthn.ts:52`, `useOrderIncidents.ts:59`, `incidentService.ts`, `supabase-untyped.ts`. *Aceite:* `as unknown as` volta a 129 ou menos; catraca impede subir.
3. **[MÉDIA] `invokeEdge(nome, body, schema)`** · M · M · Código · evoluir `src/lib/edge-function-client.ts` com zod da resposta e o circuit breaker que já existe. *Aceite:* todo invoke novo passa por ele.
4. **[MÉDIA] Rigor nas edges** · M · M · Config + CI (dono) · `noUncheckedIndexedAccess` em `deno.json` e fim do `--no-config`, junto do import map da dimensão 1.

---

**Limites deste anexo.** Os cabeçalhos do site não foram medidos: a conclusão sobre cache vem de `vercel.json` e da medição real de 28/11. "Zero erros" de lint e tipos vem das bases do repositório, não de execução. Os achados de edge valem para o código do repositório, não para a versão publicada.
