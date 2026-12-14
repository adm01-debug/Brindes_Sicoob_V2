# Auditoria de código órfão em `src/` — 14/12/2026 (main `e1ee41e14`)

Pergunta: o que foi criado ou extraído em `src/` e nunca foi ligado ao sistema? É o padrão `cadastros-nav-items`: o módulo existe e nada o consome. A auditoria também procura rotas registradas sem nenhum link que leve a elas.

Arquivos desta pasta:

| arquivo | conteúdo |
|---|---|
| `orfaos.csv` | Os 139 órfãos, um por linha: categoria, evidência (arquivo:linha), versão viva que o substitui, commit que o criou, quem o importa, uso por teste, exports, e os dois `grep` de confirmação (comando, número de linhas e amostra). |
| `rotas-sem-link.csv` | As 11 rotas registradas sem link, com classificação e evidência. |
| `inventario.json` | Inventário completo: totais, por pasta, os 143 itens classificados (139 órfãos e 4 falsos positivos), as features da categoria A com o destino final e as rotas. |

Ferramenta reproduzível: `scripts/auditoria-orfaos/` (README com as regras e as limitações).

## 1. Como foi medido

```bash
node scripts/auditoria-orfaos/scan.cjs . .orfaos/scan.json   # grafo de imports a partir de src/main.tsx
node scripts/auditoria-orfaos/confirma.cjs .                 # grep do caminho e dos exports de cada órfão
node scripts/auditoria-orfaos/rotas.cjs .                    # rotas de src/routes/config sem link
```

- **Stack:** Vite + React + TypeScript.
- **Entrada única de produção:** `src/main.tsx` (`index.html:89`).
- **Rotas:** declaradas em `src/routes/config/*.ts` com `lazyWithRetry(() => import(...))` e montadas em `src/App.tsx`.
- **Alias:** `@/` resolve para `src/` (`vite.config.ts:71`).
- **Barrels:** só contam por símbolo realmente importado; um re-export num `index.ts` não torna o arquivo vivo.
- **Tipos:** `import type` não torna um arquivo vivo. Um arquivo só de tipos alcançado a partir de código vivo conta como alcançável "só tipo".
- **Ilhas:** um órfão importado apenas por órfão é agrupado com ele (82 ilhas). Arquivo usado só por teste ou story também conta como órfão.
- **Por que não knip nem madge:** o grafo do repositório (`graphify-out/`) não estava no commit auditado. O knip pediria configuração no `package.json`, o que foi proibido. Por isso o grafo foi feito com a API do TypeScript do próprio projeto.

## 2. Números

| medida | valor |
|---|---|
| arquivos `.ts/.tsx` em `src/` | 2.105 |
| alcançáveis por código de produção | 1.917 |
| alcançáveis só via barrel vivo | 15 |
| alcançáveis só como tipo | 28 |
| testes e stories (entradas da 2ª varredura, dentro e fora de `src/`) | 1.126 |
| **órfãos** | **139** (136 com export; os 3 sem export são os `.d.ts` ambientes `vite-env.d.ts`, `types/browser.d.ts` e `types/speech-recognition.d.ts`) |
| rotas registradas | 147 |
| rotas sem nenhum link | 11 |

Conciliação: 1.917 + 15 + 28 + 139 = 2.099. Dos 6 arquivos restantes, 5 são arquivos de teste dentro de `src/`. Sobre o último: **NÃO VERIFICADO** em qual grupo o scanner o contou; a contagem não detalha esse caso.

### Por categoria

| categoria | significado | arquivos |
|---|---|---|
| A | feature perdida: feita para uso e nunca ligada | 6 (1 feature) |
| B | duplicata ou substituído: existe versão viva fazendo o mesmo | 96 |
| C | morto: sem propósito atual | 11 |
| D | intencional: tipos ambientes, barrels, aliases de compatibilidade | 26 |
| falso positivo (removido) | arquivos de tipos alcançados por barrel | 4 |

### Por pasta

| pasta | órfãos | A | B | C | D |
|---|---|---|---|---|---|
| `src/components/products` | 17 | 0 | 15 | 0 | 2 |
| `src/components/ui` | 13 | 0 | 10 | 2 | 1 |
| `src/components/admin` | 12 | 6 | 5 | 0 | 1 |
| `src/components/quotes` | 9 | 0 | 9 | 0 | 0 |
| `src/lib/personalization` | 8 | 0 | 6 | 1 | 1 |
| `src/hooks/gravacao` | 5 | 0 | 4 | 1 | 0 |
| `src/components/categories` | 4 | 0 | 2 | 0 | 2 |
| `src/components/effects` | 4 | 0 | 2 | 1 | 1 |
| `src/components/layout` | 4 | 0 | 1 | 2 | 1 |
| `src/components/pricing` | 4 | 0 | 3 | 0 | 1 |
| `src/components/search` | 4 | 0 | 3 | 1 | 0 |
| `src/components/common` | 3 | 0 | 2 | 1 | 0 |
| `src/components/filters` | 3 | 0 | 2 | 0 | 1 |
| `src/components/loading` | 3 | 0 | 1 | 2 | 0 |
| `src/components/navigation` | 3 | 0 | 3 | 0 | 0 |
| `src/components/personalization` | 2 | 0 | 1 | 0 | 1 |
| `src/components/sicoob` | 2 | 0 | 2 | 0 | 0 |
| `src/lib/validations` | 2 | 0 | 2 | 0 | 0 |
| `src/components/audit` | 1 | 0 | 0 | 0 | 1 |
| `src/components/BridgeStatusBanner.tsx` | 1 | 0 | 0 | 0 | 1 |
| `src/components/LoadingScreen.tsx` | 1 | 0 | 1 | 0 | 0 |
| `src/components/mobile` | 1 | 0 | 0 | 0 | 1 |
| `src/components/novelties` | 1 | 0 | 1 | 0 | 0 |
| `src/components/onboarding` | 1 | 0 | 0 | 0 | 1 |
| `src/components/product-registration` | 1 | 0 | 0 | 0 | 1 |
| `src/components/ramo-atividade` | 1 | 0 | 0 | 0 | 1 |
| `src/hooks/cart` | 1 | 0 | 1 | 0 | 0 |
| `src/hooks/orders` | 1 | 0 | 1 | 0 | 0 |
| `src/hooks/quotes` | 1 | 0 | 1 | 0 | 0 |
| `src/hooks/simulator` | 1 | 0 | 0 | 0 | 1 |
| `src/hooks/useAccessSecurity.ts` | 1 | 0 | 0 | 0 | 1 |
| `src/hooks/useCategoriesTree.ts` | 1 | 0 | 1 | 0 | 0 |
| `src/hooks/useColors.ts` | 1 | 0 | 0 | 0 | 1 |
| `src/hooks/useComparison.ts` | 1 | 0 | 1 | 0 | 0 |
| `src/hooks/useFavorites.ts` | 1 | 0 | 1 | 0 | 0 |
| `src/hooks/useInfiniteScroll.ts` | 1 | 0 | 1 | 0 | 0 |
| `src/hooks/useProdutoPersonalizacao.ts` | 1 | 0 | 1 | 0 | 0 |
| `src/hooks/useProdutoRamoAtividade.ts` | 1 | 0 | 1 | 0 | 0 |
| `src/hooks/useQuotes.ts` | 1 | 0 | 0 | 0 | 1 |
| `src/hooks/useRecentlyViewed.ts` | 1 | 0 | 1 | 0 | 0 |
| `src/hooks/useTechniquePricingOptions.ts` | 1 | 0 | 1 | 0 | 0 |
| `src/integrations/lovable` | 1 | 0 | 1 | 0 | 0 |
| `src/lib/export-collection-pdf.ts` | 1 | 0 | 1 | 0 | 0 |
| `src/lib/feature-flags.ts` | 1 | 0 | 1 | 0 | 0 |
| `src/lib/order-status-config.ts` | 1 | 0 | 1 | 0 | 0 |
| `src/pages/GestorApprovalsPage.tsx` | 1 | 0 | 1 | 0 | 0 |
| `src/types/browser.d.ts` | 1 | 0 | 0 | 0 | 1 |
| `src/types/gravacao-database.ts` | 1 | 0 | 1 | 0 | 0 |
| `src/types/index.ts` | 1 | 0 | 0 | 0 | 1 |
| `src/types/mockup.ts` | 1 | 0 | 1 | 0 | 0 |
| `src/types/product.ts` | 1 | 0 | 1 | 0 | 0 |
| `src/types/quote.ts` | 1 | 0 | 1 | 0 | 0 |
| `src/types/speech-recognition.d.ts` | 1 | 0 | 0 | 0 | 1 |
| `src/utils/resilience.ts` | 1 | 0 | 1 | 0 | 0 |
| `src/vite-env.d.ts` | 1 | 0 | 0 | 0 | 1 |

## 3. Confirmação por grep

Cada órfão tem no `orfaos.csv` os dois comandos que rodaram e o resultado de cada um:

```bash
# 1) caminho: alguém importa o arquivo? (fora do próprio arquivo)
grep -rnE "['\"](@/|\.{1,2}/[^'\"]*)?<nome-do-arquivo>['\"]" src --include=*.ts --include=*.tsx | grep -v '^<arquivo>:'
# 2) exports: algum nome exportado aparece em código vivo?
grep -rnwE "<export1>|<export2>|..." src --include=*.ts --include=*.tsx | grep -v '^<arquivo>:'
```

- **`grep_caminho_em_codigo_vivo` maior que 0:** em 50 arquivos isso não é uso real. A amostra no CSV mostra a linha: é re-export em barrel órfão (`src/components/ui/index.ts`, `src/lib/personalization/index.ts`, `src/lib/validations/index.ts`) ou nome coincidente, por exemplo `'./types'` de outra pasta ou `'product'` como string.
- **`grep_exports_em_codigo_vivo` maior que 0:** em 56 arquivos isso é homônimo. Outro componente com o mesmo nome está vivo, e é ele a "versão viva" citada nos itens B (exemplo: `SmartSuggestions` em `src/components/cart/CartUtilComponents.tsx`).

Cada um desses casos foi lido e está explicado na coluna `evidencia`.

## 4. Feature perdida (A) e destino final

### Importação em massa de produtos — **BLOQUEADO**

- **Arquivos:** `src/components/admin/products/BulkImportDialog.tsx` e a pasta `bulk-import/` (`StepUpload`, `StepMapping`, `StepPreview`, `StepComplete`, `types.ts`).
- **Origem:** criados em `0ae63d4e2` (14/03/2026). A PR #111 (`942de1b1b`, 14/10/2026) tirou o import e o JSX de `ProductsManager.tsx` e desligou a feature.
- **Motivo do bloqueio:** a regra do repositório `AGENTS.md:110` diz "NÃO escrever no catálogo externo `doufsxqlfjyuvxuezpln`". A importação grava justamente lá: `src/lib/external-db/batch-import.ts:84-90` faz `batch_insert` em `products` pela ponte, e a ponte recusa com 403 `CATALOG_READ_ONLY` (`supabase/functions/external-db-bridge/index.ts:502-504`).
- **Decisão já registrada:** `PENDENCIAS.md:789-808`.
- **Para religar:** é preciso mudar a arquitetura (gravar num destino próprio) ou o dono liberar a escrita no catálogo. As duas são decisões do dono.
- **PR aberta:** nenhuma toca esses 6 arquivos (cruzamento com as 21 PRs abertas em 14/12).

### Tela sem link: `/admin/validade-precos` — **EM PR ABERTA #1005**

A tela existe, com rota registrada em `src/routes/config/dev.ts:80` e permissão `DevRoute` com MFA (`src/lib/rbac/route-matrix.ts:224`), mas nenhum menu ou link levava até ela. A PR https://github.com/adm01-debug/Brindes_Sicoob_V2/pull/1005 faz duas coisas:

- **Entrada:** adiciona o link no editor "Validade" da página do produto, visível só para o papel dev, o mesmo da rota (`PriceFreshnessThresholdEditor.tsx:162` na branch).
- **Estado de erro:** antes, uma falha na consulta aparecia como lista vazia.

O menu lateral não foi tocado porque está na PR aberta #986, de outro agente. O re-scan na branch da PR mostra 11 → 10 rotas sem link.

Estado em 14/12 02:50 UTC:
- **CI:** rodando.
- **Merge:** auto-merge ligado.
- **Deploy:** **impossível de confirmar** enquanto a Vercel bloquear todo deploy (ver `../README.md`).

## 5. Rotas sem link (11)

| rota | registrada em | categoria | evidência |
|---|---|---|---|
| `/admin/validade-precos` | `src/routes/config/dev.ts:80` | A | ligada na PR #1005 |
| `/sicoob/qa/preflight` | `src/routes/config/dev.ts:9` | B | alias de `/admin/qa/preflight`, que está no menu (`SidebarReorganized.tsx:416`) |
| `/approve/:token` | `src/routes/config/public.ts:45` | B | alias de `/proposta/:token`, gerado em `QuoteApprovalLinkCard.tsx:93` (mesmo componente) |
| `/public/orcamento/:token/aprovacao` | `public.ts:77` | B | alias de `/proposta/:token` |
| `/public/colecao/:token` | `public.ts:73` | B | alias de `/colecao-publica/:token` (`ShareCollectionDialog.tsx:43`) |
| `/public/kit/:token` | `public.ts:81` | B | alias de `/kit/:token` (`KitShareLinkDialog.tsx:178`) |
| `/public/comparativo/:token` | `public.ts:85` | B | alias de `/comparar-publica/:token` (`ShareComparisonDialog.tsx:59`) |
| `/public/dossie/:token` | `public.ts:89` | B | alias de `/dossie/:token` |
| `/public/favoritos/:token` | `public.ts:93` | B | alias de `/lista-publica/:token` (`ShareListDialog.tsx:26`) |
| `/dossie/:token` | `public.ts:61` | falso positivo | link gerado em `src/components/bi/ShareDossierButton.tsx:24` (template string que o regex não pega) |
| `/dev/challenge-examples` | `src/routes/config/admin.ts:138` | D | documentação interativa com payloads inválidos de propósito (`DevChallengeExamplesPage.tsx:16-18`; `route-matrix.ts:158`) |

Os aliases `/public/*` e `/approve/:token` não têm gerador no código. Eles mantêm links antigos funcionando, então removê-los quebraria links já enviados a clientes. Ficam só no relatório.

## 6. Categorias B, C e D

Só entram no relatório: nada foi apagado, refatorado ou renomeado. A lista completa, com evidência linha a linha, está em `orfaos.csv`.

**C, morto (11):**
- `ui/LoadingOverlay`, `ui/UrgencyBadge`, `search/SmartSuggestions` (homônimo do vivo em `cart/CartUtilComponents.tsx`);
- `hooks/gravacao/useFornecedoresGravacao` (usa a tabela `fornecedor_gravacao`, que não existe no snapshot de produção);
- `effects/SkeletonTransition`, `layout/PageHeader`, `lib/personalization/services/index`, `common/GlassElements`;
- `loading/index`, `loading/LoadingOverlay`, `layout/LayoutComponents`.

**D, intencional (26):** `.d.ts` ambientes (`vite-env.d.ts`, `types/browser.d.ts`, `types/speech-recognition.d.ts`, que entram pelo `include` do `tsconfig.app.json:38-40`), barrels sem importador cujos membros estão vivos por import direto, e aliases de compatibilidade (`hooks/useQuotes.ts`, `hooks/useColors.ts`, `hooks/useAccessSecurity.ts`, `components/BridgeStatusBanner.tsx`).

**B, duplicata (96):** cada linha cita a versão viva. Exemplo: `ui/carousel.tsx` versus `src/components/cms/BannerCarousel.tsx:11`, montado em `src/pages/Index.tsx:15`.

## 7. NÃO VERIFICADO

- **Banco ao vivo:** RLS e linhas de `product_price_freshness_overrides` não foram consultadas. O MCP do Supabase recusou ("You do not have permission") e a Management API respondeu "Invalid access token". Vale só o snapshot `origin/contexto` (`policies.md:463-466`: RLS ligada, SELECT para autenticados, escrita só `is_admin`).
- **Deploy da #1005 e prova em produção:** bloqueados pela Vercel (todo deploy desde 14/12 00:31 UTC sai `BLOCKED`).
- **Último arquivo da conciliação** da seção 2.
