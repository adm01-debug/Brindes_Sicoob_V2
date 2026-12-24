# Veredito dos arquivos criados por PRs fechadas sem merge

**Data da medicao:** 2026-12-18 · **Escopo:** os 135 arquivos de maior peso entre os 301 criados
por **33 PRs fechadas sem merge** cujo conteudo nao existe mais na `main`.

## Como as 33 PRs foram achadas

Das **183 PRs fechadas sem merge** do repositorio (153 de agentes + 30 do dependabot), a triagem
byte a byte separou: **21 totalmente incorporadas**, **99 que so divergem** da `main`, e **33 que
criaram 301 arquivos que nao existem mais em lugar nenhum**. Sao essas 33 que podem ter levado
trabalho junto.

## Armadilha de medicao

Comparar a PR contra a `main` de hoje **infla o diff** e faz parecer que havia trabalho perdido.
Medir sempre contra o **merge-base** da PR. O caso concreto esta registrado em
`veredito-41-prs-sem-registro-2026-12-18.md`.

## Resultado

| veredito | arquivos | o que significa |
| --- | ---: | --- |
| `PERDIDO_UTIL` | 13 | conteudo util que nao existe na `main` — vira tarefa |
| `JA_RECUPERADO` | 41 | ja foi trazido de volta por outra PR ou por esta sessao |
| `EQUIVALENTE_NA_MAIN` | 53 | a `main` faz a mesma coisa em outro arquivo |
| `OBSOLETO` | 28 | nao serve mais: mock, duplicata, ou apoio de codigo que ja saiu |

**13 `PERDIDO_UTIL`**, dos quais **6 de prioridade P1**.

## Os `PERDIDO_UTIL`, por prioridade

| arquivo | PR de origem | prioridade | estado |
| --- | --- | --- | --- |
| `src/components/navigation/NavigationBlockerBridge.tsx` | #119 (= #308, #318) | P1 | **resolvido** pela PR #1121 (listener de `beforeunload` no `GlobalExitGuard`) |
| `tests/hooks/useFavoriteListsQueryKeys.test.ts` | 112 | P1 | **resolvido** (cache de favoritos por usuario) |
| `tests/hooks/useQuoteInitialization.mapping.test.ts` | 112 | P1 | **resolvido** (mapeamento de local/notas e custo de manuseio + teste) |
| `tests/hooks/useQuoteInitialization.reset.test.ts` | 112 | P1 | **resolvido** (reset ao trocar de orcamento) |
| `tests/pages/QuoteBuilderPage.behavior.test.tsx` | 112 | P1 | **resolvido** (coberto na main por `quote-builder-rascunho-completo.test.ts` e `quote-builder-somente-leitura.test.tsx`) |
| `tests/pages/useQuoteViewData.loading.test.tsx` | 119 | P1 | **resolvido** (`quoteLoadError`/`retryQuoteLoad` + tela `QuoteLoadError` + teste) |
| `scripts/qa/simular-cotas-ia.py` | 112 | P2 | **resolvido** (script recuperado e registrado no bloco de simuladores do CI) |
| `supabase/migrations/20261029102059_block_inactive_quote_status_retries.sql` | 157 | P2 | **resolvido** na main por `20261030210000_require_active_actor_for_quote_status_retry.sql` (wrapper exige ator ativo antes do núcleo, que é inacessível por REVOKE) |
| `tests/components/inventory/ProductRiskDetail.loading.test.ts` | 112 | P2 | **resolvido** (`shouldShowProductRiskLoading` + teste) |
| `tests/e2e/auth-role-contract.test.ts` | #178 | P2 | **resolvido** (contrato de credenciais por papel + teste) |
| `tests/pages/ClientsPage.pagination.test.tsx` | 112 | P2 | **resolvido** na main por `tests/pages/ClientsPage.pagina-fora-de-faixa.test.tsx` (clamp de `pageIndex`) |
| `tests/pages/kit-builder/useKitProductParam.test.ts` | 119 | P2 | **resolvido** (`useKitProductParam` extraído e testado) |
| `tests/stores/useNavigationStore.history.test.ts` | 119 | P2 | **resolvido** (histórico do store de navegação + teste) |

## Veredito arquivo por arquivo

### `src/components/navigation/NavigationBlockerBridge.tsx`

- **Veredito:** `PERDIDO_UTIL` · **PR de origem:** #119 (= #308, #318) · **Prioridade:** P1
- **Evidencia:** O bloqueio de navegação SPA está coberto por src/components/routing/GlobalExitGuard.tsx:33-101 (mesmo useBlocker único, mesmo UnsavedChangesDialog, mesmos trackUx guard.shown/confirm/cancel). O que NÃO está coberto é o beforeunload global das linhas 59-66 da versão da PR: `git grep -ln beforeunload origin/main -- src` devolve apenas src/hooks/useUnsavedChangesGuard.ts e src/pages/KitBuilderPage.tsx. As telas que declaram trabalho sujo na main são KitBuilderPage.tsx:484, QuoteBuilderPage, MockupGenerator.tsx:81 e SimuladorWizard.tsx:369 — as duas últimas não registram beforeunload por nenhum caminho, logo fechar/recarregar a aba nelas descarta o trabalho sem aviso, enquanto clicar no menu avi [...]
- **O que recuperar:** Um único listener de `beforeunload` montado em src/components/routing/GlobalExitGuard.tsx, condicionado a `rotaTemEstadoDeclarado(location.pathname) && rotaEstaSuja(location.pathname)` (helpers já exportados por src/lib/navigation/dirty-registry.ts), com `event.preventDefault()` e `event.returnValue = ''`. Assim toda tela que já declara estado via useScreenDirtyState passa a avisar também no fecha [...]

### `tests/hooks/useFavoriteListsQueryKeys.test.ts`

- **Veredito:** `PERDIDO_UTIL` · **PR de origem:** 112 · **Prioridade:** P1
- **Evidencia:** git grep -n 'favoriteListsQueryKey|favoriteItemsQueryKey' origin/main -- src tests → vazio. origin/main:src/hooks/useFavoriteLists.ts:47-50 define `const LISTS_KEY = ["favorite-lists"]` e `ITEMS_KEY = (listId) => [FAVORITE_ITEMS_KEY, listId]`, sem userId; a pr/112 tinha `favoriteListsQueryKey(user?.id)` (pr/112:src/hooks/useFavoriteLists.ts:48-54). `git grep -n 'queryClient.clear()|removeQueries' origin/main -- src` → vazio: nada limpa o cache no logout. `git log origin/main -S favoriteListsQueryKey` só acha bc1b6c538 (#444), que apenas DOCUMENTOU o descarte, não trouxe o código.
- **O que recuperar:** Particionar as query keys de favoritos remotos por usuário em src/hooks/useFavoriteLists.ts (exportar favoriteListsQueryKey(userId)/favoriteItemsQueryKey(userId, listId) e usá-las nas queries e em todos os invalidateQueries) e então restaurar o teste em tests/hooks/useFavoriteListsQueryKeys.test.ts. Hoje, trocar de conta na mesma aba serve a lista de favoritos da conta anterior até o refetch.

### `tests/hooks/useQuoteInitialization.mapping.test.ts`

- **Veredito:** `PERDIDO_UTIL` · **PR de origem:** 112 · **Prioridade:** P1
- **Evidencia:** origin/main:src/hooks/quote/useQuoteInitialization.ts:259-274 mapSimulatorPersonalization devolve technique/colors/área/setup_cost/unit_cost/total_cost e NUNCA preenche `notes` — campo que existe no destino (origin/main:src/hooks/quotes/quoteTypes.ts:19). O local da gravação chega no payload (origin/main:src/types/domain/simulator-wizard.ts:196-199 `Personalization.location`) e é descartado. setup_cost = apenas `pricing.setupPrice`, sem manuseio, e origin/main:src/utils/quote-calculations.ts:7-16 calcula o custo como unit_cost*qtd + setup_cost — com o exemplo do teste dá 62 em vez de 97 (o 'Custo de Manuseio' do cadastro de técnica, origin/main:src/components/admin/techniques-manager/Techniq [...]
- **O que recuperar:** Em src/hooks/quote/useQuoteInitialization.ts, mapear o local/código da gravação para `notes` da personalização (reancorado em `Personalization.location`, não no `specs.locationName` que pr/112 assumia) e somar o custo de manuseio ao setup_cost quando o produtor do payload enviá-lo (hoje src/types/domain/simulator-wizard.ts:204-213 não declara handlingPrice — precisa entrar junto). Teste a restaura [...]

### `tests/hooks/useQuoteInitialization.reset.test.ts`

- **Veredito:** `PERDIDO_UTIL` · **PR de origem:** 112 · **Prioridade:** P1
- **Evidencia:** origin/main:src/hooks/quote/useQuoteInitialization.ts:196-242: applyQuoteClient só chama setContactInfo/setCompanyInfo dentro de `if (quote.client_name)`/`if (quote.client_company)`; applyQuoteDiscount só seta quando `discount_percent > 0`; applyQuoteConditions usa `if (quote.payment_terms)`, `if (quote.shipping_type)`, `if (quote.shipping_cost)`, `if (quote.items)`, `if (quote.tags)`. O efeito de carga (:326-340) chama applyExistingQuote sem resetar nada antes. O próprio comentário em :183-186 admite o caso 'ao abrir outro orçamento na mesma montagem' e corrigiu APENAS setContactId("").
- **O que recuperar:** Em src/hooks/quote/useQuoteInitialization.ts, trocar os `if (campo)` de applyQuoteClient/applyQuoteDiscount/applyQuoteConditions/applyQuoteDelivery por escrita incondicional com default (null, 0, '', [], undefined), como fazia pr/112, e restaurar tests/hooks/useQuoteInitialization.reset.test.ts. Hoje abrir o orçamento B depois do A herda desconto, markup, prazo de pagamento, frete, data de entrega [...]

### `tests/pages/QuoteBuilderPage.behavior.test.tsx`

- **Veredito:** `PERDIDO_UTIL` · **PR de origem:** 112 · **Prioridade:** P1
- **Evidencia:** origin/main:src/pages/QuoteBuilderPage.tsx:173-181 — `dadosDoRascunho` só carrega clientId, validUntil, discountType, discountValue, notes, internalNotes, items, tags; e restoreQuoteDraft (:53-62) restaura exatamente esses 8. Faltam contactId, companyInfo, contactInfo, validityDays, negotiationMarkup, paymentTerms, deliveryMode/deliveryTime/deliveryDate, shippingType, shippingCost. Modo somente leitura é só visual: :103 e :139 usam `!state.canEdit && "pointer-events-none grayscale-[0.3] opacity-80"` — nenhum fieldset/disabled, então Tab alcança os inputs. `git grep -n 'buildQuoteDraftData|QuoteEditableSection' origin/main` → vazio.
- **O que recuperar:** Duas coisas em src/pages/QuoteBuilderPage.tsx: (a) incluir contato e todas as condições comerciais no payload do rascunho e no restoreQuoteDraft (o buildQuoteDraftData/restoreQuoteDraft de pr/112 faz o roundtrip completo); (b) substituir o bloqueio por CSS das colunas de cliente e de itens por um `<fieldset disabled>` semântico (o QuoteEditableSection de pr/112), que também barra teclado. Depois r [...]

### `tests/pages/useQuoteViewData.loading.test.tsx`

- **Veredito:** `PERDIDO_UTIL` · **PR de origem:** 119 · **Prioridade:** P1
- **Evidencia:** src/pages/quote-view/useQuoteViewData.ts:147-181: isLoadingQuote nasce true (:149) e loadQuote faz `if (!id) return` (:153) sem desligá-lo — sem identificador a tela fica em skeleton para sempre. E `const data = await fetchQuote(id)` (:155, QuoteService.getById via src/hooks/quotes/useQuotes.ts:79) não tem try/catch nem estado de erro/retry: uma falha de carga deixa o loading ligado e não oferece 'tentar novamente'. O único teste de quote-view na main é tests/pages/quote-view-total-do-banco.test.ts (total, não carregamento).
- **O que recuperar:** Em src/pages/quote-view/useQuoteViewData.ts:147-181: desligar isLoadingQuote quando não há id, capturar a falha de fetchQuote em estado de erro com retry, e manter o orçamento quando o CRM não tem dados complementares (o catch de :176 já faz isso). Mais o teste tests/pages/useQuoteViewData.loading.test.tsx.

### `scripts/qa/simular-cotas-ia.py`

- **Veredito:** `PERDIDO_UTIL` · **PR de origem:** 112 · **Prioridade:** P2
- **Evidencia:** A migration que o script exercita está na main (supabase/migrations/20261016163000_harden_ai_usage_quotas.sql), mas a única cobertura de ai_usage_quotas é declarativa: origin/main:tests/rls/telemetry-logs-connections-access.test.ts:79 só afirma que a policy 'Admins can manage quotas' existe. `git grep -ln 'ai_usage_quotas|ai_usage' origin/main -- scripts tests` não devolve nenhuma simulação. Os casos do script (reserva atômica respeitando limite, expiração de reserva abandonada em 15min, bloqueio de BOLA entre atores, falha fechada quando a cota não está configurada — pr/112:scripts/qa/simular-cotas-ia.py:100-146) não têm prova nenhuma hoje, nem estática.
- **O que recuperar:** Trazer o script para scripts/qa/simular-cotas-ia.py trocando o import `from supabase_postgres_container import start_supabase_postgres` por `from postgres_ready import start_supabase_postgres` (a função foi absorvida em scripts/qa/postgres_ready.py:119) e registrá-lo no gate de cenários, como os demais simular-*.py.

### `supabase/migrations/20261029102059_block_inactive_quote_status_retries.sql`

- **Veredito:** `PERDIDO_UTIL` · **PR de origem:** 157 · **Prioridade:** P2
- **Evidencia:** A parte P0 da migration (ator inativo recebendo status/versao pelo retry) JA esta coberta: supabase/migrations/20261030210000_require_active_actor_for_quote_status_retry.sql:19 exige `v_actor_id IS NOT NULL AND public.sicoob_actor_is_active(v_actor_id)` no wrapper, antes do nucleo. O que ficou de fora: assert_quote_transition (supabase/migrations/20261218150000_sic054_aprovacao_singular_servidor.sql:92-97) e quem levanta 'O orcamento nao esta disponivel para transicao' para deleted_at IS NOT NULL ou is_latest_version IS NOT TRUE, e o retry do nucleo sai pelo CONTINUE sem chama-la, devolvendo (id, status, row_version) de um orcamento excluido ou de versao superada como se a transicao estivess [...]
- **O que recuperar:** Falta apenas um pedaco: revalidar a transicao no caminho de retry idempotente do nucleo. Em supabase/migrations/20260928182000_idempotent_quote_status_notifications.sql:56-59 o bloco e `IF v_quote.status::text = p_status THEN CONTINUE; END IF;` sem nenhuma chamada a assert_quote_transition — a main nunca substituiu esse corpo (20261013120512 so renomeia a funcao para bulk_update_quote_status_atomi [...]

### `tests/components/inventory/ProductRiskDetail.loading.test.ts`

- **Veredito:** `PERDIDO_UTIL` · **PR de origem:** 112 · **Prioridade:** P2
- **Evidencia:** origin/main:src/components/inventory/risk/ProductRiskDetail.tsx:190-201 pega `isLoading` só de useStockDailySummary; useStockVelocity (:191) e useProductIntelligenceData (:192) são consumidos sem seus isLoading, então `if (isLoading) return <RiskLoading/>` libera a tela e as métricas de estoque/fornecedor renderizam vazias até a segunda fonte chegar. `git grep -n shouldShowProductRiskLoading origin/main` → vazio; `git ls-tree -r --name-only origin/main | grep -i productrisk` só devolve o .tsx — não existe nenhum teste de ProductRiskDetail na main.
- **O que recuperar:** Fazer o gate de loading em src/components/inventory/risk/ProductRiskDetail.tsx considerar as três fontes (o shouldShowProductRiskLoading de pr/112) e restaurar tests/components/inventory/ProductRiskDetail.loading.test.ts. Impacto limitado a um piscar de métricas incompletas, mas hoje não há cobertura nenhuma do componente.

### `tests/e2e/auth-role-contract.test.ts`

- **Veredito:** `PERDIDO_UTIL` · **PR de origem:** #178 · **Prioridade:** P2
- **Evidencia:** `git cat-file -e origin/main:tests/e2e/auth-role-contract.test.ts` → ausente, e `git grep -l credentialsForRole origin/main` só acha docs (docs/RECUPERACAO/itens.md:524, anexo-testes-orfaos.md:106) — a função nunca foi exportada. Parte do arquivo já perdeu a razão de ser: o bug que ele diagnosticou (storageState nascendo com E2E_USER_EMAIL enquanto loginAs('user') pedia E2E_VIEWER_EMAIL) foi corrigido por 38c962db1 (#581, 2026-12-01) com helper compartilhado e2e/helpers/user-credentials.ts:9, usado em e2e/fixtures/auth.setup.ts:58 e e2e/helpers/auth.ts:264, coberto por tests/e2e/user-credentials.test.ts; e os 2 casos de `storedSessionEmail` são desnecessários porque a main checa a conta rest [...]
- **O que recuperar:** Extrair `credentialsForRole(role, env)` de e2e/helpers/auth.ts:258-272 (os dois ternários de email/password viram uma função pura, `loginAs` passa a chamá-la) e recriar tests/e2e/auth-role-contract.test.ts com APENAS 2 dos 5 casos da PR: o `it.each` de editor/admin/dev sem cruzar contas e o fallback explícito editor→admin. Descartar o caso 'user' (coberto por tests/e2e/user-credentials.test.ts) e [...]

### `tests/pages/ClientsPage.pagination.test.tsx`

- **Veredito:** `PERDIDO_UTIL` · **PR de origem:** 112 · **Prioridade:** P2
- **Evidencia:** origin/main:src/pages/ClientsPage.tsx:424-432 — `pageIndex` só volta a 0 no useEffect que observa [search, sort]; nada reage à queda de `totalPages`. Com o usuário na última página, uma remoção que reduza o total deixa pageIndex fora de faixa: :270 imprime 'Página 3 de 2', :277 desabilita 'Próxima' e a lista vem vazia. Teste existente na main é só do hook (tests/hooks/useCrmClientsPage.test.ts); não há teste de ClientsPage.
- **O que recuperar:** Clamp de pageIndex a totalPages-1 em src/pages/ClientsPage.tsx (ex.: efeito que corrige quando `pageIndex >= totalPages`) e restauração de tests/pages/ClientsPage.pagination.test.tsx, reescrito contra o mock de useCrmClientsPage atual.

### `tests/pages/kit-builder/useKitProductParam.test.ts`

- **Veredito:** `PERDIDO_UTIL` · **PR de origem:** 119 · **Prioridade:** P2
- **Evidencia:** A main faz o mesmo efeito inline em src/pages/KitBuilderPage.tsx:303-317, mas a trava é um booleano global (`hasLoadedProductRef.current = true`, linha 305) e não por id de produto — a pr/119 usa appliedProductIdRef por produto (src/pages/kit-builder/useKitProductParam.ts). Consequência: trocar `?product=` sem desmontar a página não aplica o novo produto. Não existe useKitProductParam nem teste equivalente na main (tests/pages/kit-builder/ só tem useKitBuilderQuote.test.ts).
- **O que recuperar:** A trava por id do produto aplicado em src/pages/KitBuilderPage.tsx:303-317 (permitir aplicar outro produto quando o parâmetro da URL muda, sem reaplicar quando só addItem muda de identidade) e o teste tests/pages/kit-builder/useKitProductParam.test.ts.

### `tests/stores/useNavigationStore.history.test.ts`

- **Veredito:** `PERDIDO_UTIL` · **PR de origem:** 119 · **Prioridade:** P2
- **Evidencia:** src/stores/useNavigationStore.ts (53 linhas) tem push/pop/getPrevious/clear com dedupe de duplicata consecutiva (:27-33) e teto de 20 itens (:33), mas não tem PUSH/REPLACE/POP, key, state nem canRestoreNavigationItem (grep vazio na main) — o arquivo da #119 testa uma API que nunca entrou. E o que a main TEM não tem teste direto: não existe tests/stores/useNavigationStore*.test.ts; só a cobertura indireta de tests/components/NavigationHistoryMenu.test.tsx:37-58.
- **O que recuperar:** Só os dois casos que ainda têm sujeito, reescritos contra a API atual, em tests/stores/useNavigationStore.history.test.ts: dedupe de entradas consecutivas iguais e teto de 20 itens (src/stores/useNavigationStore.ts:27-33). O resto do arquivo (keys, location.state, canRestoreNavigationItem) é de uma API que a main não implementa.

### `scripts/lib/edge-runtime-contract.mjs`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** 119 · **Prioridade:** P3
- **Evidencia:** tests/scenarios/edge-runtime-contract.scenario.mjs:1-9 diz literalmente 'Recupera a ideia do contrato de runtime da PR #119 (fechada sem merge), aplicada ao que a main já declara'. Os dois campos que este módulo lia existem no manifesto da main (supabase/functions/_shared/edge-authz-manifest.ts:49 `runtime?: "deployed" | "source-only"` e :55 `gatewayVerifyJwt?: boolean`; 11 entradas usam `runtime:`) e a fiscalização (função local sem contrato / contrato sem função local) é feita por scripts/check-edge-authorization.mjs, exercido com árvore sintética por tests/scripts/edge-runtime-contract.test.ts:11-20.

### `scripts/qa/simular-access-log-marketing-acl.py`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** 119 · **Prioridade:** P3
- **Evidencia:** `git show --stat 87b4f99b3` (PR #343, 'test(recuperação): traz da PR #119 os 11 testes que a main já passa hoje') adicionou tests/scenarios/access-log-marketing-acl.scenario.mjs e tests/scenarios/sql/access-log-marketing-acl-fixture.sql. O cenário trava as mesmas regras que o simulador (INSERT em access_blocked_log só para service_role, REVOKE de PUBLIC/anon/authenticated, view catalog_marketing_term_usage somente leitura) — tests/scenarios/access-log-marketing-acl.scenario.mjs:10-25. A migration foi reaplicada pela #305 como supabase/migrations/20261118130300_harden_access_blocked_log_and_marketing_view_acl.sql, e é dela que o cenário lê (linha 5-7).

### `scripts/qa/simular-kit-fixado-atomico.py`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** 119 · **Prioridade:** P3
- **Evidencia:** tests/scenarios/custom-kit-pinning-contract.scenario.mjs entrou pela #307 (bdeb1729b, 'fix(kit): destaque de kit passa a usar a RPC atomica no banco') e cobre as mesmas regras: RPC transacional escopada ao usuário (linha 11), RPC indisponível a sessão anônima (linha 19) e falha do Supabase impedindo a confirmação visual (linha 32). A migration voltou pela #305 como supabase/migrations/20261118130400_pin_custom_kit_atomically.sql, que é a fonte lida pelo cenário (linha 5-7).

### `scripts/qa/simular-realtime-negocio.py`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** 119 · **Prioridade:** P3
- **Evidencia:** Duas provas na main cobrem o caso. tests/scenarios/business-realtime-contract.scenario.mjs (adicionado pela #342, 34095f4cc) lê supabase/migrations/20261118130100_enable_scoped_business_realtime.sql e assere publicação seletiva após validar RLS (linha 35), login_attempts visível só ao próprio usuário (linha 81) e canal exclusivo por montagem do Kanban (linha 86) — exatamente os pontos do simulador. E scripts/qa/check-realtime-coverage.mjs + scripts/qa/realtime-publication.json cruzam o que o código assina contra a publicação real e falham quando o código assina tabela não publicada ou quando tabela proibida aparece publicada (cabeçalho, linhas 3-14).

### `scripts/qa/simular-views-notifications-hardening.py`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** 119 · **Prioridade:** P3
- **Evidencia:** `git show --stat 87b4f99b3` (PR #343) trouxe da própria PR #119 o tests/scenarios/view-notification-hardening.scenario.mjs e o tests/scenarios/sql/view-notification-hardening-fixture.sql. O cenário cobre os mesmos dois casos do simulador: views sensíveis com security_invoker e ACL só de leitura (linha 17) e usuário autenticado só criando notificação para si (linha 26), lendo supabase/migrations/20261118130200_restore_view_invoker_and_notification_scope.sql, que a #305 reaplicou. A regra também está descrita em docs/execucao/validacao-integrada-2026-10-18.md:18-24.

### `scripts/qa/validate-e2e-supabase-target.mjs`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** #164 · **Prioridade:** P3
- **Evidencia:** Mesma função do item de #150, já na main com outro caminho e API: scripts/e2e-target.mjs:4-56 (`validateE2ETarget`, #184 de 31/10/2026) bloqueia cfmzkthhgliqelozlmwu/doufsxqlfjyuvxuezpln (:4-6,:47), exige https e host == project ref (:44) e ainda checa allowlist e chaves distintas (:47,:56); e2e/validate-supabase-target.mjs:23-38 (`validateSupabaseTarget`) repete a trava com a segunda checagem pela URL. CLI ligado em .github/workflows/e2e.yml:145-146 e :340-341.

### `scripts/validate-e2e-supabase-target.mjs`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** #150 · **Prioridade:** P3
- **Evidencia:** `git log origin/main -- scripts/e2e-target.mjs` → 1f4f2bd89 (#184, 2026-10-31, posterior ao fechamento da PR #150 em 29/10). scripts/e2e-target.mjs:4-56 cobre tudo que o arquivo da PR fazia: env obrigatória (:21-22), URL válida (:29), https + host == project ref (:44), projeto canônico bloqueado (:4-6,:47) — e ainda allowlist explícita e chaves publicável/privilegiada distintas (:56). Complementado por e2e/validate-supabase-target.mjs (d5249fd1e, #180, 2026-11-12). Ligado no CI em .github/workflows/e2e.yml:145-146, :169-170 e :340-341.

### `src/components/cart/MiniCart.tsx`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** 701 · **Prioridade:** P3
- **Evidencia:** `git log origin/main --oneline -- src/components/cart/MiniCart.tsx` aponta 9692fe368 'feat(carrinho): cupom no carrinho do header e desconto no orcamento (FE-051/ADM-18)', cujo corpo diz 'remove src/components/cart/MiniCart.tsx (subconjunto do CartHeaderButton, CTA apontava para /checkout inexistente; cupom portado antes da remocao)'. O cupom vive hoje em src/components/cart/CartHeaderButton.tsx:20,319,331-342,348-361.

### `tests/edge-functions/bi-share-dossier.contract.test.ts`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** #150 · **Prioridade:** P3
- **Evidencia:** `git log origin/main -- tests/edge-functions/public-health-and-bi-share.test.ts` → d9bca60ad (#174, 2026-11-12), endurecido por 95dd7f28f (#796) e ed8d8a9ad (#943). Esse arquivo cobre os mesmos casos: sem fallback para a service role (:30-32), tamanho mínimo do segredo (:35-37), 503 com `{error:'Service unavailable'}` e `cache-control: no-store` (:40-42), comparação em tempo constante (:45-51). Ressalva: o par de chaves em rotação (`BI_SHARE_SECRET_PREVIOUS`/`signBiSharePayload`) da PR nunca existiu na main (supabase/functions/bi-share-dossier/contract.ts:10 tem só `resolveBiShareSecret` singular) — ver resumo.

### `tests/edge-functions/health-check.liveness.test.ts`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** #150 · **Prioridade:** P3
- **Evidencia:** Mesmo import (`supabase/functions/health-check/contract`) e mesmas 4 asserções já estão em tests/edge-functions/public-health-and-bi-share.test.ts:11-26 (#174, 2026-11-12): status 200 + `{status:'ok'}` + `cache-control: no-store` (:14-16), preflight 204 com `access-control-allow-methods: GET, OPTIONS` e mutação 405 com `allow: GET, OPTIONS` (:19-26).

### `tests/hooks/bi/useClientBI.test.ts`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** 360 · **Prioridade:** P3
- **Evidencia:** PR 360 era a propria tentativa de recuperar o stack 346-351 e carrega o mesmo blob 7c87a6d3. A recuperacao efetiva entrou pela #361 (d53f9e8bc) e a versao atual, superset, esta em origin/main:tests/hooks/bi/useClientBI.test.tsx:105-203 (5 its em useClientBI + 4 em calculateTopCategories, 203 linhas contra 112 do arquivo da PR). Nenhum assert do arquivo descartado ficou de fora: diff <(git show pr/360:tests/hooks/bi/useClientBI.test.ts) <(git show origin/main:tests/hooks/bi/useClientBI.test.tsx) so mostra adicoes (wrapper QueryClient, mocks de supabase.from, teste novo 'preenche a categoria principal com os itens dos pedidos do cliente').

### `tests/pages/GestorCompras.metrics.test.ts`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** 112 · **Prioridade:** P3
- **Evidencia:** `git log origin/main --oneline -S 'calculatePurchasingMetrics'` → 06aa89082 'feat(sicoob): SLA de aprovação em 24h, que se recusa a mostrar número parcial (#333)'. A função está exportada em origin/main:src/lib/orders/purchasing-sla.ts:170 e o teste virou origin/main:tests/lib/purchasing-sla.test.ts com o mesmo describe ('métricas canônicas da gestão de compras', :29) e os mesmos casos: pendências/SLA/totais (:30), fila sem aprovação não vira 100% (:61), consulta truncada não agrega (:75), aprovado sem carimbo zera o SLA (:93), cancelado sai do total do mês (:106).

### `tests/scripts/validate-e2e-supabase-target.test.ts`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** #150 · **Prioridade:** P3
- **Evidencia:** tests/scripts/e2e-target.test.ts (1f4f2bd89, #184, 2026-10-31) cobre os 4 casos da PR e mais: aceita só a URL HTTPS do projeto permitido (:13), ref fora da allowlist (:20), projeto canônico cfmzkthhgliqelozlmwu (:21), catálogo doufsxqlfjyuvxuezpln (:22), CRM/legados (:24). Reforçado por tests/scripts/e2e-destination-guards.test.ts:58-63 (recusa os 6 projetos protegidos SEM emitir nenhuma requisição) e tests/scripts/e2e-workflow-preflight.test.ts:88 (secret de cleanup ausente), que cobre o `E2E_SUPABASE_CLEANUP_TOKEN` exigido pela PR.

### `scripts/revisao/simular-pendencias-2026-09-12.py`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** 228
- **Evidencia:** A contribuicao da PR (guarda gracioso de Docker, exit 0 quando o daemon nao responde) entrou pela PR #229, commit 2fd2d362a 'fix: corrige exit(1) por exit(0) nos scripts revisao/ e .sh sem Docker', cujo --stat lista scripts/revisao/simular-pendencias-2026-09-12.py (15 linhas, +/-). O arquivo hoje esta em docs/historico/scripts-revisao/simular-pendencias-2026-09-12.py e o `diff` contra pr/228 tem so 2 linhas, ambas com a main a frente: a main remove espacos em fim de linha na string SQL (linha 122) e usa `docker rm -f -v CONTAINER` (linha 168) em vez de `docker rm -f` da PR, limpando tambem os volumes (ganho vindo da #884, 0a3498075).

### `scripts/revisao/simular-status-20260927.py`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** 228
- **Evidencia:** Mesma origem: commit 2fd2d362a (#229, mergeada) lista scripts/revisao/simular-status-20260927.py no --stat (13 linhas). O arquivo esta na main em docs/historico/scripts-revisao/simular-status-20260927.py e o `diff` contra pr/228 tem exatamente 1 linha, com a main a frente: `subprocess.run(['docker','rm','-f','-v',nome])` na main (linha 95) contra `['docker','rm','-f',nome]` na PR. Nada da PR ficou de fora.

### `src/components/quotes/QuoteHistoryTimeline.tsx`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** 187
- **Evidencia:** Mesmo arquivo da #179; recuperado pela PR #1116, conforme instrução do lote e confirmado por github_list_pr_files 1116: QuoteHistoryPanel.tsx recebe o bloco role="alert" + 'Tentar novamente' com o mesmo texto, e useQuoteHistory.ts passa a expor isError. A ficha docs/pendencias/FE-187-painel-de-historico-sem-estado-de-erro.md (adicionada na mesma PR) registra que o arquivo original foi apagado pelo commit bbef329e3 e que o veredito 'obsoleto' de docs/RECUPERACAO/prs.md envelheceu — corrigido no mesmo commit. RESSALVA: #1116 ainda open/auto-merge, não presente em origin/main (f6e8fa06).

### `src/hooks/useCopilotQuote.ts`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** 116
- **Evidencia:** Copia byte-identica na main em docs/plano-implementacao/plano-copiloto-vendas-sussurro-150-etapas-20261016/motor-nao-executado/useCopilotQuote.ts. Conferido: `git show pr/116:src/hooks/useCopilotQuote.ts | sha256sum` = `git show origin/main:<arquivo acima> | sha256sum` = 007f6c93f3ed3403, 124 linhas em ambos. Trazido pelo commit 202a19c99 (PR #324, 'docs(sussurro): preserva o plano e o motor do copiloto antes de apagar as 4 branches').

### `supabase/functions/copilot-analyze/index.ts`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** 116
- **Evidencia:** Copia byte-identica em docs/plano-implementacao/plano-copiloto-vendas-sussurro-150-etapas-20261016/motor-nao-executado/edge/copilot-analyze.index.ts (sha256 prefixo ab0c04305d59a951, 271 linhas, igual ao pr/116). Commit 202a19c99 (PR #324). README-PRESERVACAO.md declara que a nao-publicacao e intencional: as 3 edges exigem conversation_id de conversa que nenhum produtor cria.

### `supabase/functions/copilot-quote-context/index.ts`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** 116
- **Evidencia:** Copia byte-identica em .../motor-nao-executado/edge/copilot-quote-context.index.ts (sha256 prefixo f8c50f626e2945a0, 134 linhas, igual ao pr/116). Commit 202a19c99 (PR #324).

### `supabase/functions/copilot-suggest/index.ts`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** 116
- **Evidencia:** Copia byte-identica em .../motor-nao-executado/edge/copilot-suggest.index.ts (sha256 prefixo c96c0fdbcf604ea7, 233 linhas, igual ao pr/116). Commit 202a19c99 (PR #324).

### `supabase/migrations/20260929134200_drop_allow_all_permissive_policies.sql`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** 286
- **Evidencia:** origin/main:supabase/migrations/20261118130500_block_permissive_allow_all_policies.sql linhas 1-3: 'Recuperado da PR #83 ... e da PR #286 ... Arquivo original: 20260929134200_drop_allow_all_permissive_policies.sql'. Mantem o DROP (guardado por to_regclass porque categories/suppliers/products nao existem mais no banco oficial, o arquivo original abortaria com 42P01) e acrescenta catraca permanente. Producao: zero linhas em pg_policies com policyname ilike 'allow all%'.

### `supabase/migrations/20261016154200_copilot_engine_tables.sql`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** 116
- **Evidencia:** Copia byte-identica em .../motor-nao-executado/20261016154200_copilot_engine_tables.sql.txt (sha256 prefixo b46cc2c81404d5f1, 203 linhas, igual ao pr/116); extensao .sql.txt e deliberada para ficar fora do aplicador de migrations. Commit 202a19c99 (PR #324). DDL confirmadamente NAO aplicado: `git grep -l 'copilot_conversations\|copilot_messages\|copilot_insights' origin/main -- supabase/migrations supabase/functions src` retorna vazio, e `git grep -o 'copilot_[a-z_]*' origin/main -- inventario/estado` tambem retorna vazio — nenhuma das 6 tabelas (copilot_conversations/messages/insights/suggestions/events/contacts) existe no estado medido. Nao aplicar e a decisao registrada no README-PRESERVA [...]

### `supabase/migrations/20261016180000_harden_storage_and_public_favorites_acl.sql`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** #119 (= #308, #318)
- **Evidencia:** supabase/migrations/20261118130000_harden_storage_and_public_favorites_acl.sql:1-9 diz 'Recuperado de PR #119 (fix/hermes-h164991-simulacao-final)' e está na allowlist em scripts/db/apply-sicoob-migrations.mjs:192. `diff` contra pr/119 mostra 154 linhas de diferença, todas de cabeçalho e de uma adaptação deliberada e documentada nas linhas 79-90: o ramo `owner` do DELETE de proposals NÃO foi reintroduzido, porque 20261106200300_restrict_proposals_delete_scope.sql já tinha estreitado esse predicado na main.

### `supabase/migrations/20261016190000_enable_scoped_business_realtime.sql`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** #119 (= #308, #318)
- **Evidencia:** supabase/migrations/20261118130100_enable_scoped_business_realtime.sql, na allowlist em scripts/db/apply-sicoob-migrations.mjs:196. `diff <(git show pr/119:supabase/migrations/20261016190000_...) <(git show origin/main:supabase/migrations/20261118130100_...)` = 7 linhas, só o cabeçalho de recuperação; o corpo (policy user_read_own_login_attempts, ALTER PUBLICATION seletiva, REPLICA IDENTITY FULL nas 7 tabelas, notify_hardening_regression) é byte a byte igual.

### `supabase/migrations/20261016193000_pin_custom_kit_atomically.sql`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** #119 (= #308, #318)
- **Evidencia:** supabase/migrations/20261118130400_pin_custom_kit_atomically.sql, na allowlist em scripts/db/apply-sicoob-migrations.mjs:208. `diff` = 37 linhas: cabeçalho de recuperação mais a tabela _backup_custom_kits_pinned_20261118 exigida por CONTRIBUTING.md:69-75 antes da normalização que desafixa destaques excedentes. idx_custom_kits_one_pinned_per_user e set_custom_kit_pinned(uuid, boolean) vieram inteiros.

### `supabase/migrations/20261016201500_restore_view_invoker_and_notification_scope.sql`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** #119 (= #308, #318)
- **Evidencia:** supabase/migrations/20261118130200_restore_view_invoker_and_notification_scope.sql, na allowlist em scripts/db/apply-sicoob-migrations.mjs:200. `diff` = 7 linhas, só o cabeçalho de recuperação; o security_invoker das 4 views (sicoob_budget_audit, telemetry_query_performance, v_full_scope_grants, v_sicoob_hierarchy) e a policy authenticated_create_notifications estão idênticos.

### `supabase/migrations/20261018131850_harden_access_blocked_log_and_marketing_view_acl.sql`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** #119 (= #308, #318)
- **Evidencia:** supabase/migrations/20261118130300_harden_access_blocked_log_and_marketing_view_acl.sql, na allowlist em scripts/db/apply-sicoob-migrations.mjs:204. `diff` = 31 linhas: cabeçalho de recuperação mais a troca, documentada nas linhas 7-8, do preflight que exigia policy administrativa de SELECT preexistente (o banco oficial não a tinha) pela criação dela. Os REVOKE/GRANT de access_blocked_log e de catalog_marketing_term_usage vieram inteiros.

### `supabase/migrations/20261030120000_quote_price_attestation_gate.sql`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** 175
- **Evidencia:** origin/main:supabase/migrations/20261117092000_quote_price_attestation_gate.sql linha 1: '-- Recuperado da PR #175 (fix/quote-price-authority-311333), fechada sem merge.' `diff` ignorando comentarios = 15 linhas, todas a favor da main (adiciona ALTER TABLE private.quote_price_attestations ENABLE ROW LEVEL SECURITY, troca get_quote_save_idempotent_replay para SECURITY DEFINER e filtra q.deleted_at IS NULL). Producao: register_quote_price_attestation, consume_quote_price_attestation e guard_quote_price_attestation existem em pg_proc.

### `supabase/migrations/20261030174645_redact_public_quote_approval_costs.sql`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** 176
- **Evidencia:** `diff <(git show pr/176:supabase/migrations/20261030174645_redact_public_quote_approval_costs.sql) <(git show origin/main:supabase/migrations/20261118130600_redact_public_quote_approval_costs.sql)` → única diferença são 9 linhas de cabeçalho de comentário que dizem 'Recuperado de PR #176 (fix/ci-workflows-h369570), fechada sem merge em 31/10/2026. Arquivo original: 20261030174645_...'. O DDL (quote_approval_public_items + get_public_quote_approval) é idêntico; origin/main:supabase/schema-baseline.sql também contém quote_approval_public_items, e origin/main:supabase/migrations/20261213040000_edg29_observacao_e_vendedor_na_projecao_publica.sql já evolui essa função.

### `supabase/migrations/20261030190000_bind_sicoob_scan_evidence_hash.sql`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** 176
- **Evidencia:** `diff <(git show pr/176:...20261030190000_bind_sicoob_scan_evidence_hash.sql) <(git show origin/main:supabase/migrations/20261118130700_bind_sicoob_scan_evidence_hash.sql)` → só o cabeçalho de 9 linhas ('Recuperado de PR #176 ... Aplicacao validada por dry-run no projeto cfmzkthhgliqelozlmwu dentro de transacao revertida'). A constraint sicoob_document_registry_scan_evidence_sha256_match está aplicada e referenciada em origin/main:supabase/schema-baseline.sql e em origin/main:supabase/functions/sicoob-document-ingest/index.ts.

### `supabase/migrations/20261117090000_harden_storage_and_public_favorites_acl.sql`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** 288
- **Evidencia:** main tem supabase/migrations/20261118130000_harden_storage_and_public_favorites_acl.sql (mesmo basename, mesmos objetos: audit_security_definer_acl, dispatch_sicoob_connections_health_check, get_connections_hub_operational_evidence, policies proposals_quote_scope_delete e 'Supervisores podem visualizar quarentena'). `diff` ignorando comentarios: a main e versao endurecida — tira o ramo `owner = auth.uid()` do DELETE de proposals e exige (storage.foldername(name))[1]='quotes'. Producao confirma: pg_policies em storage com as 2 policies e pg_proc com dispatch_sicoob_connections_health_check.

### `supabase/migrations/20261117090100_enable_scoped_business_realtime.sql`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** 288
- **Evidencia:** `diff <(grep -v '^--' pr/288:...090100) <(grep -v '^--' origin/main:supabase/migrations/20261118130100_enable_scoped_business_realtime.sql)` => so a linha de cabecalho 'Recuperado da PR #119' difere; SQL identico. Producao: policy user_read_own_login_attempts presente em public.login_attempts.

### `supabase/migrations/20261117090200_restore_view_invoker_and_notification_scope.sql`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** 288
- **Evidencia:** `diff` ignorando comentarios contra origin/main:supabase/migrations/20261118130200_restore_view_invoker_and_notification_scope.sql => identico (so o cabecalho). Producao: sicoob_budget_audit, telemetry_query_performance, v_full_scope_grants e v_sicoob_hierarchy todas com reloptions security_invoker=on; policy authenticated_create_notifications presente.

### `supabase/migrations/20261117090300_harden_access_blocked_log_and_marketing_view_acl.sql`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** 288
- **Evidencia:** origin/main:supabase/migrations/20261118130300_harden_access_blocked_log_and_marketing_view_acl.sql cobre o mesmo e vai alem: no lugar do preflight que so acusava a policy de leitura ausente, ele CRIA 'Admins read blocked access logs' (linhas 48-52 do arquivo sem comentarios). Producao: 2 policies em public.access_blocked_log.

### `supabase/migrations/20261117091000_pin_custom_kit_atomically.sql`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** 289
- **Evidencia:** `diff` contra origin/main:supabase/migrations/20261118130400_pin_custom_kit_atomically.sql => unica diferenca e a main acrescentar a tabela de backup public._backup_custom_kits_pinned_20261118 antes do UPDATE; o resto (UPDATE ranked_pins, idx_custom_kits_one_pinned_per_user, set_custom_kit_pinned) e identico. Producao: pg_proc tem set_custom_kit_pinned e pg_indexes tem idx_custom_kits_one_pinned_per_user; consumidor vivo em src/hooks/useCustomKitPersistence.ts.

### `supabase/migrations/20261201210000_revogar_public_get_industry_top_products.sql`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** 569
- **Evidencia:** `diff -q` contra origin/main:supabase/migrations_archive/2026-12/20261201210000_revogar_public_get_industry_top_products.sql => IDENTICO byte a byte; a versao ativa e supabase/migrations/20261201210000_revogar_public_do_get_industry_top_products.sql (mesmo timestamp, so renomeado), com os mesmos REVOKE PUBLIC/anon + GRANT authenticated/service_role e os mesmos asserts. Producao: proacl de get_industry_top_products(text[],integer,integer) = postgres=X, authenticated=X, service_role=X — sem PUBLIC e sem anon.

### `supabase/migrations/20261202160000_verba_pa_sem_autoatualizacao_e_trilha_do_ajuste.sql`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** 630
- **Evidencia:** `diff -q` contra origin/main:supabase/migrations_archive/2026-12/20261202160000_verba_pa_sem_autoatualizacao_e_trilha_do_ajuste.sql => IDENTICO byte a byte (entrou na main e foi arquivado na Etapa 9). Capacidade viva em supabase/migrations/20261207390000_sic021_verba_pa_trilha_por_trigger.sql:36 (mesma CREATE TABLE pa_budget_adjustments, mesmos indices idx_pba_budget/idx_pba_pa_competencia) e 20261207320000_sic021_verba_pa_sem_autoalteracao.sql:18 (trava de autoalteracao por trigger assert_pa_budget_value_authority). Producao: to_regclass('public.pa_budget_adjustments') existe, policy sicoob_merged_ef57a9c715eba979_update AUSENTE, triggers trg_registrar_ajuste_verba_pa_ins/upd e trg_pa_budge [...]

### `supabase/migrations/20261202170000_sicoob_alcada_superior_na_autorizacao.sql`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** 630
- **Evidencia:** `diff -q` contra origin/main:supabase/migrations_archive/2026-12/20261202170000_sicoob_alcada_superior_na_autorizacao.sql => IDENTICO byte a byte. Versao viva: supabase/migrations/20261207400000_alcada_superior_sem_ramo_aberto_a_todos.sql:40-46 (mesmo DROP da assinatura de 3 args + CREATE com p_ignore_upper_ceiling DEFAULT false, mesmo bloco de justificativa VAR-202). Producao: unica assinatura e sicoob_actor_can_approve(uuid,uuid,boolean,boolean) e pg_get_functiondef contem alcada_superior_threshold.

### `supabase/migrations/20261206050000_revoga_process_export_queue_v3.sql`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** 713
- **Evidencia:** `diff -q` contra origin/main:supabase/migrations_archive/2026-12/20261206050000_revoga_process_export_queue_v3.sql => IDENTICO byte a byte; a versao ativa supabase/migrations/20261207180000_desativar_export_queue_v3.sql faz mais (recria o corpo para RAISE EXCEPTION feature_not_supported, alem do REVOKE de PUBLIC/anon/authenticated). Producao: proacl = postgres=X, service_role=X (a PR tambem revogava service_role, diferenca sem efeito pratico: e o papel administrativo e o corpo agora recusa execucao).

### `tests/components/QuoteHistoryTimeline.test.tsx`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** 187
- **Evidencia:** Mesmos 3 casos da versão da #179 ('busca os nomes separadamente', 'distingue um histórico vazio de uma falha de consulta', 'exibe erro e permite tentar novamente até recuperar o histórico'); os dois últimos estão em tests/components/quotes/QuoteHistoryPanel.erro.test.tsx da PR #1116, que ainda acrescenta 'mantém "sem histórico" quando a consulta devolve vazio de verdade' e 'não apresenta erro quando o histórico carrega'. O corpo da #1116 registra que, revertendo hook e painel, 2 dos 4 falham — regressão provada por execução.

### `tests/scenarios/edge-runtime-contract.test.mjs`

- **Veredito:** `JA_RECUPERADO` · **PR de origem:** 119
- **Evidencia:** tests/scenarios/edge-runtime-contract.scenario.mjs existe na main e o cabeçalho diz explicitamente 'Recupera a ideia do contrato de runtime da PR #119 (fechada sem merge), aplicada ao que a main já declara'; adicionado por `git log origin/main --diff-filter=A -- tests/scenarios/edge-runtime-contract.scenario.mjs` → b364a1234 'ci(edge): o campo `runtime` do manifesto passa a ter fiscal (#335)'. O script scripts/lib/edge-runtime-contract.mjs que o arquivo da #119 importa não existe na main (por isso ele nem roda, conforme docs/RECUPERACAO/testes-pr119.md).

### `scripts/qa/validate-e2e-project.mjs`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 157 · **Prioridade:** P0
- **Evidencia:** scripts/e2e-target.mjs (validateE2ETarget, linhas 1-61) e superconjunto estrito: bloqueia 6 project ids proibidos em vez de 2 (oficial, catalogo, CRM e 3 legados), exige HTTPS sem porta/path/query/hash/credenciais com host igual ao projectId, exige projectId === allowedProjectId e ainda rejeita chave publicavel igual a service_role. CLI em scripts/validate-e2e-target.mjs, que falha fechado com exit 2 sem imprimir URL.

### `supabase/migrations/20261205140000_historico_de_uso_de_cupom.sql`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 701 · **Prioridade:** P1
- **Evidencia:** supabase/migrations/20261207120000_cupom_resgate_atomico.sql aplica o mesmo DDL: CREATE TABLE public.coupon_redemptions (linhas 5-16), indices, RLS ON + policies de SELECT para admin e para o proprio usuario (24-36), e redeem_coupon SECURITY DEFINER com SELECT ... FOR UPDATE, validacao de janela/limite/valor minimo, teto de desconto e UPDATE coupons SET usage_count = usage_count + 1 na mesma transacao (108-121). Mais o reforco de 20261209230000_redeem_coupon_revoga_execute_de_public.sql.

### `scripts/qa/simular-retry-status-inativo.py`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 157 · **Prioridade:** P2
- **Evidencia:** scripts/qa/simular-escopo-orcamento-ativo.py prova o mesmo cenario em Postgres descartavel: reproduz o bypass do retry por ator inativo ('retry_vendedor_inativo_antes_da_correcao': 'bypass reproduzido; nucleo chamado', linha 198), aplica a migration 20261030210000 (linhas 12,173-174) e exige a negacao ('usuarios ativos' in stderr, linha 182) mais a compatibilidade do ator ativo (185-190). Nao cobre o retry sobre orcamento excluido — esse caso e o item PERDIDO_UTIL da migration abaixo.

### `scripts/verify-supabase-function-deploy.mjs`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 157 · **Prioridade:** P2
- **Evidencia:** scripts/ci/verify-supabase-functions-published.mjs:193-219 (verifyPublishedFunctions) faz a mesma comparacao antes/depois: lista invalida, slug duplicado ('deve conter exatamente uma entrada'), versao malformada, regressao de versao, e ainda exige status ACTIVE, que a versao da PR nao checava. Unica nuance nao portada: a main aceita versao igual sem exigir o 'No change found' nominal da CLI — e decisao declarada, coberta pelo teste :13.

### `tests/components/CouponInput.desconto.test.tsx`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 701 · **Prioridade:** P2
- **Evidencia:** tests/components/cart/CouponInput.test.tsx:47 ('repassa ao chamador o desconto calculado pelo servidor') e :64 ('nao anuncia desconto quando o servidor recusa o resgate') sao os dois casos da PR; a main ainda adiciona um terceiro (:78, 'nao chama o resgate quando o cupom nao existe').

### `tests/hooks/useClientSeasonality.no-fallback.test.ts`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 157 · **Prioridade:** P2
- **Evidencia:** tests/hooks/useClientSeasonality.real-data.test.ts cobre os tres casos: :34 'mantem a amostra vazia quando nao ha historico', :72 'nao transforma um ou dois meses observados em previsao de pico', :90 'usa o historico real assim que a amostra e suficiente'. Complementado por tests/hooks/useClientSeasonality.errors.test.ts:129,153.

### `tests/scripts/validate-e2e-project.test.ts`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 157 · **Prioridade:** P2
- **Evidencia:** tests/scripts/e2e-target.test.ts cobre todos os casos da PR e mais: aceite do destino autorizado (:13), e it.each rejeitando configuracao incompleta, ref divergente da URL, ref fora da allowlist, os 6 projetos proibidos um a um, endpoint sem TLS, host diferente, path alternativo, porta customizada e chaves repetidas; alem do bloco 'falha fechado quando falta <campo>' para os 5 campos. A CLI tem cobertura propria em tests/scripts/e2e-destination-guards.test.ts:64.

### `tests/scripts/verify-supabase-function-deploy.test.ts`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 157 · **Prioridade:** P2
- **Evidencia:** tests/scripts/verify-supabase-functions-published.test.ts cobre os mesmos casos: :13 'aceita funcao inalterada quando o deploy informa que nao havia mudancas', :17 versao maior, :21 funcao ausente na lista atual, :30 versao invalida ou regressiva, :42 status inativo/ausente e duplicidade de slug, :61 coercao de tipo da versao. Nao reproduz so 'rejeita versao igual sem evidencia nominal da CLI', que a main decidiu nao exigir.

### `docs/execucao/auditoria-planejamento-2026-10-16/README.md`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 119 · **Prioridade:** P3
- **Evidencia:** É só o índice do pacote de 4 artefatos. Dois deles estão na main no MESMO diretório (`git ls-tree -r origin/main docs/execucao/auditoria-planejamento-2026-10-16/` devolve ESTRATEGIA_IMPLEMENTACAO.md, achados-consolidados.json, matriz-100-etapas.json) e a narrativa executiva está em docs/execucao/execucao-integrada-plano-2026-10-16.md:23-25, que aponta para a mesma matriz e a mesma estratégia. Nenhum arquivo da main referencia este README (git grep 'auditoria-planejamento-2026-10-16/README' em origin/main = vazio), então não há link quebrado.

### `docs/execucao/auditoria-planejamento-2026-10-16/RELATORIO.md`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 119 · **Prioridade:** P3
- **Evidencia:** docs/execucao/execucao-integrada-plano-2026-10-16.md (189 linhas, na main) é o relatório da MESMA data e da MESMA branch candidata `fix/hermes-h164991-simulacao-final` (linha 22-23) e cobre as mesmas frentes decisivas: Realtime com 12 tabelas (linha 51), scanner antimalware pendente (linha 69), gate de skips críticos (linha 99), contratos de Edge/Realtime/Storage/kit atômico (linha 102) e tabela de simulações (linha 118). Os dois artefatos quantitativos citados pelo RELATORIO (achados-consolidados.json, matriz-100-etapas.json) sobreviveram na main.

### `scripts/deploy-edge-functions.mjs`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 119 · **Prioridade:** P3
- **Evidencia:** A main faz o mesmo em 4 módulos: scripts/deploy/contrato-publicacao.mjs (pré-voo: `funcoesAusentes()` e `divergenciasDeVerifyJwt()` — o mesmo contrato verify_jwt vs config.toml), scripts/deploy/publicar-funcoes.mjs:17-33 (loop isolado por função, falha de uma não derruba as seguintes, relatório JSON com `{total, falhas}`), scripts/ci/verify-supabase-functions-published.mjs:195-230 (`verifyPublishedFunctions(antes, depois)` exige status ACTIVE e versão sem regressão — a mesma asserção de 'avanço de versão' do script da PR) e scripts/deploy/sonda-pos-deploy.mjs (prova que o endpoint responde, que a PR não tinha). Além disso o script da PR é inexecutável hoje: ele aborta se o inventário não for [...]

### `scripts/qa/simular-search-analytics-legado.py`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 112 · **Prioridade:** P3
- **Evidencia:** As 6 migrations que o script aplicaria estão todas na main (git cat-file -e origin/main:supabase/migrations/<cada uma> → OK) e as mesmas regras são afirmadas por origin/main:tests/migrations/search-analytics-reconciliation.test.ts:29-117 (expand/contract, autoria não confiável, RLS canônica, certificação de trigger/função/policies/ACL, remoção de privilégios herdados, consolidação da policy de leitura, índices dos cursores) e origin/main:tests/security/search-analytics-legacy-insert.spec.ts:69-155 (sobrescrita de user_id/seller_id por auth.uid(), SECURITY INVOKER com search_path fixo, limite de search_context em :135). Diferença de método, não de caso: a main confere o texto do .sql, a pr/11 [...]

### `scripts/qa/simular-storage-acl-hardening.py`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 119 · **Prioridade:** P3
- **Evidencia:** tests/migrations/storage-acl-hardening.test.ts existe na main (entrou pela #788, 71b9f74bc) e é o único arquivo de teste que referencia a migration — `git grep -ln '20261118130000|harden_storage_and_public_favorites' origin/main -- tests/ scripts/` devolve ele e scripts/db/apply-sicoob-migrations.mjs. O DDL foi reaplicado pela #305 como supabase/migrations/20261118130000_harden_storage_and_public_favorites_acl.sql, então nada ficou por aplicar no banco.

### `scripts/qa/supabase_postgres_container.py`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 112 · **Prioridade:** P3
- **Evidencia:** A função e a lista de registries foram absorvidas por origin/main:scripts/qa/postgres_ready.py — mesmas imagens em :89-90 ('public.ecr.aws/supabase/postgres:17.6.1.063' e 'supabase/postgres:17.6.1.063', com o comentário sobre cota por conta em :83) e `start_supabase_postgres` em :119, importado por todas as simulações de scripts/qa/.

### `scripts/qa/test_supabase_postgres_container.py`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 112 · **Prioridade:** P3
- **Evidencia:** origin/main:tests/scripts/qa/test_start_supabase_postgres.py cobre o mesmo caso ('Prova a queda para o espelho quando o registry estoura a cota', com `command` e `sleep` dublados), agora contra postgres_ready.start_supabase_postgres.

### `src/components/admin/CouponUsageHistory.tsx`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 701 · **Prioridade:** P3
- **Evidencia:** src/components/admin/CouponRedemptionsPanel.tsx:1-7 e :105-163 cobrem o mesmo caso (aba Historico do ADM-18 lendo coupon_redemptions, filtro por codigo, total de desconto concedido, estados loading/erro/vazio) e esta ligado em src/components/admin/CouponManager.tsx:16,207. `git show origin/main:src/components/admin/CouponRedemptionsPanel.tsx`

### `src/hooks/admin/useCouponRedemptions.ts`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 701 · **Prioridade:** P3
- **Evidencia:** A mesma consulta (select em coupon_redemptions ordenado por data desc, limit 200, leitura restrita pela RLS) esta inline em src/components/admin/CouponRedemptionsPanel.tsx:56-62. O unico extra do hook era o filtro opcional por couponId, que nenhum consumidor da main usa.

### `tests/components/AIChat.message-limit.test.ts`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 112 · **Prioridade:** P3
- **Evidencia:** O limite de janela virou lib compartilhada: origin/main:src/lib/assistant-message-window.ts:2-54 (EXPERT_CHAT_MAX_MESSAGES=30, preservação da saudação em :51-54, corte da janela recente), consumida por src/components/ai/AIChat.tsx:123 e src/components/expert/chat/useExpertChat.ts:127. Coberta por origin/main:tests/lib/assistant-message-window.test.ts:17-44 ('respeita o limite de mensagens da Edge', 'preserva a ultima pergunta do usuario', 'respeita o orcamento de caracteres').

### `tests/components/AIChat.sse.test.ts`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 112 · **Prioridade:** P3
- **Evidencia:** origin/main:src/lib/assistant-stream.ts:24-45 faz o buffer entre chunks (`buffer += decoder.decode(value, { stream: true })` + varredura por '\n'), que é exatamente o caso 'evento chega em blocos de rede separados'; a rejeição de stream vazio está em src/components/ai/AIChat.tsx:132-134 ('Resposta vazia do assistente') e é testada em origin/main:tests/components/ai/aichat-stream.test.tsx:67-75.

### `tests/hooks/useBIDossierExport.errors.test.tsx`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 112 · **Prioridade:** P3
- **Evidencia:** origin/main:src/hooks/bi/useBIDossierExport.ts:40-67 lista exatamente os mesmos 7 rótulos de fonte ('cadastro do cliente', 'histórico de pedidos do cliente', 'comparação com o setor', 'produtos já cotados pelo cliente', 'tendências do setor', 'categorias do cliente', 'categorias do setor'), bloqueia isReady quando há falha (:61) e emite a mesma mensagem com 'Tente novamente antes de exportar' (:65); o retry refaz todas as consultas em :114-123. Comportamento idêntico ao que o teste afirma.

### `tests/pages/GestorCompras.error-state.test.tsx`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 112 · **Prioridade:** P3
- **Evidencia:** origin/main:src/components/sicoob/GestorComprasMetrics.tsx:82-95 devolve `<Alert role="alert">` com 'SLA e totais do mês indisponíveis / A consulta falhou. Nenhum valor foi estimado.' e botão 'Tentar novamente' próprio da fila (comentário em :80-81), e o bloco de verba repete o padrão em :136-143. Casos cobertos por origin/main:tests/pages/GestorCompras.metrics.test.tsx:75 ('falha na consulta avisa e não inventa estimativa') e :147 ('falha das métricas da fila avisa e oferece retentativa própria'). A granularidade por consulta da pr/112 não se aplica: a main consolidou as três consultas em useManagerDashboardStats.

### `scripts/ci/validate-e2e-supabase-target.mjs`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 187
- **Evidencia:** Reimplementado com outro nome e estritamente mais forte em origin/main:scripts/e2e-target.mjs (`validateE2ETarget`), com CLI em scripts/validate-e2e-target.mjs. Cobre todos os casos da PR: configuração obrigatória ausente (:21-23 vs. os 3 push de erro da PR), HTTPS/domínio supabase.co/credenciais embutidas na URL (:33-44, e ainda port, pathname, search e hash, que a PR não checava), divergência entre project ref e URL (:41), bloqueio do banco canônico (FORBIDDEN_PROJECT_IDS, :4-11 — 6 refs proibidos contra 1 na PR: oficial, catálogo externo, CRM e 3 legados), formato do ref (:51) e exigência de chave publicável ≠ privilegiada (:55), que a PR não tinha. Plugado em origin/main:.github/workflow [...]

### `scripts/verify-edge-function-deploy.mjs`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 179
- **Evidencia:** Substituído por origin/main:scripts/ci/verify-supabase-functions-published.mjs, que cobre tudo e mais: status ACTIVE (:208), versão inteira positiva sem coerção permissiva (:184-192), regressão de versão (:213-215) e duplicidade de slug (:172-177, 'deve conter exatamente uma entrada'), que a PR não detectava além do primeiro conflito. A única exigência da PR ausente é a função `sicoob-artwork-register`, que não existe mais no produto: `git ls-tree -d --name-only origin/main supabase/functions | grep artwork` e `git grep artwork origin/main -- .github/workflows/deploy-sicoob-functions.yml` não retornam nada. Diferença deliberada: a main trata baseline anterior ausente como versão 0 (`optional [...]

### `src/components/cart/CartCompanyDirectoryResults.tsx`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** #119 (= #308, #318)
- **Evidencia:** src/components/cart/CartCompanyPicker.tsx:24-38 e src/components/cart/CartCompanyPickerDialog.tsx:38-52 trazem o mesmo trio erro/vazio/retry inline, com role="alert", a mensagem literalmente idêntica ('Não foi possível carregar o diretório. Seu perfil pode não ter acesso ou o serviço pode estar indisponível.') e o botão 'Tentar novamente' ligado a onRetry.

### `src/hooks/__tests__/useKitPersistenceCoordinator.test.tsx`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** #119 (= #308, #318)
- **Evidencia:** tests/hooks/useKitAutoSave.test.tsx tem 36 casos, superconjunto dos 10 da PR: debounce (linha 356), baseline do conteúdo carregado sem regravar (linhas 225/250), baselines independentes na navegação A→B→A (linha 700), CAS por updated_at (linhas 497/521), modo template sem gravar custom_kits (linha 610), erro repetível (linha 124), zero linhas como falha (linhas 144/481) e serialização de edição durante gravação (linhas 370/399).

### `src/hooks/useDirtyGuard.ts`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** #119 (= #308, #318)
- **Evidencia:** src/hooks/useScreenDirtyState.ts:11-28 — mesmo contrato (declara sujo/mensagem no registro central via declararEstadoDaRota e esquece a rota no unmount), chaveado por pathname em vez de scope livre.

### `src/hooks/useKitPersistenceCoordinator.ts`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** #119 (= #308, #318)
- **Evidencia:** src/hooks/useKitAutoSave.ts (607 linhas) cobre tudo o que o hook da PR fazia: debounce de 5s (AUTO_SAVE_DELAY_MS, linha 15), CAS por updated_at (knownUpdatedAtRef, linha 275), modo template sem gravar em custom_kits (linha 531), desvincularKitPessoal (linha 69), flushPending/gravarPendente (linhas 71-82) e registrarConflitoDeEdicao (linha 60).

### `src/lib/error-reporter-bootstrap.ts`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** #119 (= #308, #318)
- **Evidencia:** src/main.tsx:16-57 — mesma fila de erros precoces, mesma remoção dos listeners provisórios SÓ depois de o módulo definitivo assumir (linhas 53-55, dentro do .then) e mesmo dreno da fila para reportError (linha 56). Ou seja, a janela sem captura que o arquivo da PR evitava não existe na main. A única diferença é o retry com backoff da PR, que não muda o caso coberto: na falha do chunk os listeners provisórios permanecem.

### `src/lib/kit-builder/__tests__/persistence-coordinator.test.ts`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** #119 (= #308, #318)
- **Evidencia:** tests/hooks/useKitAutoSave.test.tsx cobre os mesmos 7 casos com os mesmos nomes de intenção: serialização de autosave + manual (linha 159 'serializa gravações concorrentes'), resposta antiga após troca (linha 700 'resposta que chega depois da troca nao readota o kit anterior'), falha que preserva sujeira (linha 436), edição durante gravação (linha 370 'edicao feita DEPOIS do clique em Salvar nao se perde') e adoção de ID recém-criado (linha 189).

### `src/lib/kit-builder/__tests__/persistence.test.ts`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** #119 (= #308, #318)
- **Evidencia:** Os 4 casos têm cobertura equivalente: estados canônicos de custom_kits em src/lib/kit-builder/custom-kit-payload.ts:17-26 + tests/hooks/useKitAutoSave.test.tsx:74 ('nao rebaixa para rascunho o kit que o montador considera valido'); identidade no payload em tests/hooks/useKitAutoSave.test.tsx:92; e 'não sobrescreve categoria nem ativação ao atualizar template existente' em src/hooks/useTemplateSnapshot.ts:42-58, onde a mesma regra está implementada e documentada.

### `src/lib/kit-builder/persistence-coordinator.ts`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** #119 (= #308, #318)
- **Evidencia:** src/hooks/useKitAutoSave.ts:277-355 — mesmo mecanismo: scopeGenerationRef (geração monotônica que descarta resposta atrasada, linhas 328/339/343/353), saveQueueRef (fila serializada, linhas 278/321-323), persistedSnapshotRef (baseline adotado só na geração ativa, linhas 271/303-304) e pendingSavesRef.

### `src/lib/kit-builder/persistence.ts`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** #119 (= #308, #318)
- **Evidencia:** buildCustomKitPayload está em src/lib/kit-builder/custom-kit-payload.ts:46-66 com os mesmos campos e o mesmo CUSTOM_KIT_STATUS.READY/DRAFT (linhas 24-26). O snapshot canônico para detecção de sujeira está em src/hooks/useKitAutoSave.ts:85+ (createSnapshot). A regra de buildKitTemplateUpdatePayload (não sobrescrever categoria nem is_active ao atualizar template) está em src/hooks/useTemplateSnapshot.ts:55-58, com a mesma desestruturação.

### `src/lib/navigation/filter-query.ts`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** #119 (= #308, #318)
- **Evidencia:** Mesmo comportamento inline nas 3 páginas que a PR serviria: src/pages/OrdersPage.tsx:226-270 (filtersFromSearchParams/filtersToSearchParams + sincronia bidirecional com ultimaUrlRef, inclusive a validação de página que a PR fazia em positiveInteger), src/pages/QuotesListPage.tsx:177-199 e src/pages/sicoob/orders/OrdersPage.tsx:89-99. Muda só o nome dos parâmetros (de/ate/pagina vs from/to/page), não o caso coberto.

### `src/lib/navigation/overlay-registry.ts`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** #119 (= #308, #318)
- **Evidencia:** src/lib/overlay.ts:7-57 — mesmos seletores Radix (dialog/alertdialog/menu/listbox + data-radix-popper-content-wrapper), mesma exclusão de tooltip, mesmo descarte por Escape sintético (hasOpenOverlay/dismissTopmostOverlay) e os mesmos consumidores (src/hooks/useSmartNavigation.ts, src/components/onboarding/OnboardingTour.tsx). A versão da main ainda marca o evento (OVERLAY_DISMISS_FLAG, linhas 38-43) para atalho destrutivo não disparar junto.

### `src/pages/kit-builder/useKitProductParam.ts`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** #119 (= #308, #318)
- **Evidencia:** src/pages/KitBuilderPage.tsx:303-317 — mesmo efeito inline: lê ?product=, faz o mesmo invokeExternalDb na tabela products com o mesmo `select` campo a campo, chama addItem(transformToKitItem(product)) + setKitName e emite o mesmo toast '"<nome>" adicionado ao kit!' com a mesma descrição; erro e produto inexistente também tratados (linhas 315-319). A PR só refinava a borda de trocar ?product= com a página montada (hasLoadedProductRef trava para sempre), caso não alcançável pelos links da UI.

### `src/routes/app-router.tsx`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** #119 (= #308, #318)
- **Evidencia:** src/App.tsx:104-183 — mesmo createBrowserRouter/createRoutesFromElements, mesmo RootLayout com AuthProvider + Toaster + Sonner + RouteScrollReset + RouteAnnouncer (linhas 85-96), mesma guarda global de saída montada na raiz (GlobalExitGuard na linha 91, no lugar do NavigationBlockerBridge), mesmo RouteSuspense com data-route-pending (linhas 50-57), mesmo lazyWithRetry e os mesmos 7 imports de src/routes/config/ (linhas 34-40).

### `src/stores/useNavigationGuardStore.ts`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** #119 (= #308, #318)
- **Evidencia:** src/lib/navigation/dirty-registry.ts:18-80 — mesmo registro de escopos sujos (declararEstadoDaRota/esquecerRota/rotaEstaSuja/mensagemDaRota) e mesma trava de requisição única (autorizarSaida/limparAutorizacaoDeSaida), com o extra de rótulo do botão e descarte de rascunho que a versão da PR não tinha.

### `supabase/migrations/20261106135500_fix_cleanup_old_notifications_drop.sql`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 201
- **Evidencia:** A PR tinha 1 linha (DROP FUNCTION IF EXISTS public.cleanup_old_notifications()). main tem supabase/migrations/20260301000000_fix_cleanup_old_notifications_drop.sql, que cita o mesmo A-028/42P13 e faz DROP + recria RETURNS VOID com timestamp ANTES da 20260312110229 que causava o erro — ordem correta, que a versao de 20261106 nao tinha. Producao: pg_proc => cleanup_old_notifications() -> void.

### `supabase/migrations/20261117164000_add_connections_hub_operational_evidence.sql`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 298
- **Evidencia:** A mesma RPC get_connections_hub_operational_evidence() e criada por origin/main:supabase/migrations/20261118130000_harden_storage_and_public_favorites_acl.sql (mesmo nome, mesmo retorno jsonb {cron_jobs,triggers}, mesmo REVOKE PUBLIC/anon/authenticated + GRANT service_role). Consumidor supabase/functions/connections-hub-audit/index.ts:142 busca job/trigger por nome, entao o contrato e o mesmo. Producao: a funcao existe e hoje nem filtra jobname (pg_get_functiondef sem 'jobname IN'), que e exatamente o comportamento amplo que a PR #298 queria.

### `supabase/migrations/20261216200000_plb13_campanha_vinculo_orcamento.sql`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 983
- **Evidencia:** origin/main:supabase/migrations/20261213030000_plb13_campanha_no_orcamento.sql:19-26 tem o mesmo ALTER TABLE public.quotes ADD COLUMN IF NOT EXISTS campaign_id uuid REFERENCES public.sicoob_campaigns(id) ON DELETE SET NULL, o mesmo CREATE INDEX quotes_campaign_idx WHERE campaign_id IS NOT NULL e o COMMENT, e ainda acrescenta o guard quote_campaign_ativa + trigger BEFORE INSERT OR UPDATE OF campaign_id. Producao: information_schema.columns confirma quotes.campaign_id.

### `tests/components/expert/useExpertChat.request-limits.test.ts`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 119
- **Evidencia:** src/components/expert/chat/useExpertChat.ts:119-127 monta o corpo aplicando selectExpertChatMessages (mesmo janelamento), e o contrato está testado em tests/lib/assistant-message-window.test.ts:22,27,34. buildExpertRequestBody segue privado na main (linha 119, sem `export`), por isso o arquivo não é restaurável como está.

### `tests/hooks/useCustomKitPersistence-concurrency.test.tsx`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 119
- **Evidencia:** tests/hooks/useCustomKitPersistence.test.tsx:85 ('recusa o "Salvar" quando outra aba gravou depois da abertura' — expõe o conflito) e :100 ('grava contra a versão conhecida e devolve a versão nova', asserção `filtrosDoUpdate(0)).toContainEqual(['updated_at','v1'])`) cobrem exatamente os dois casos do arquivo da #119.

### `tests/hooks/useCustomKitPersistence.status.test.ts`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 176
- **Evidencia:** A função que o teste importava (buildKitPayload) não existe mais — `git grep -n buildKitPayload origin/main -- src tests` não retorna nada; a main renomeou para buildCustomKitPayload (origin/main:src/lib/kit-builder/custom-kit-payload.ts:45, `status: customKitStatus(kitState)`). Os dois casos do teste estão cobertos em origin/main:tests/lib/custom-kit-status.test.ts:23 ('kit válido é gravado como "ready", nunca "complete"') e :28 ('kit inválido continua rascunho'), com a lista canônica em origin/main:src/lib/kit-builder/status.ts:9-14 amarrada ao gatilho trg_validate_kit_status.

### `tests/lib/error-reporter-bootstrap.test.ts`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 119
- **Evidencia:** A captura precoce com fila, a drenagem única e a remoção dos listeners estão inline em src/main.tsx:20-38 (fila de até 20 + addEventListener de error/unhandledrejection) e :51-56 (removeEventListener, installGlobalErrorHandlers, `earlyRuntimeErrors.splice(0).forEach(reportError)`). O módulo @/lib/error-reporter-bootstrap não existe (grep vazio); a única diferença é que a main não faz retry do import dinâmico — se o chunk falhar, listeners e fila continuam de pé (o 2º caso do teste), só a telemetria daquela sessão se perde.

### `tests/lib/navigation/filter-query.test.ts`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 119
- **Evidencia:** A main implementou o mesmo contrato por página, com teste: src/pages/OrdersPage.tsx:226-256 (filtersFromSearchParams/filtersToSearchParams, inclusive rejeição de `pagina=1.5`/Infinity nas linhas 241-244) coberto por tests/pages/orders-filtros-na-url.test.ts:20,31,43,52,58,63,75; e QuotesListPage.tsx:177-180 (sortFromParam) coberto por tests/pages/quotes-list-filtros-na-url.test.tsx:70,78,84,94,118 ('ordenação desconhecida na URL volta ao padrão'). src/lib/navigation/filter-query.ts não existe na main. Fica sem cobertura só a canonização dos filtros Sicoob de PA/Singular (src/pages/sicoob/orders/OrdersPage.tsx:96-110 lê pa/singular/sla sem validar) e a preservação de parâmetros desconhecidos.

### `tests/lib/navigation/overlay-registry.test.tsx`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 119
- **Evidencia:** src/lib/overlay.ts (hasOpenOverlay + dismissTopmostOverlay) é o mesmo detector, com os mesmos seletores Radix e a mesma exclusão de tooltip, e tests/lib/overlay.test.tsx:11 ('tooltip aberto NÃO conta como overlay'), :25 ('popover aberto conta como overlay') e :36 ('dialog Radix real fecha com dismissTopmostOverlay') cobrem 3 dos 5 casos. O contrato explícito `data-navigation-overlay="blocking"` da #119 não existe na main e nenhum componente da main o usa (grep vazio), então os 2 casos restantes não têm sujeito.

### `tests/navigation/NavigationBlockerBridge.test.tsx`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 119
- **Evidencia:** O bloqueio de navegação na main é o GlobalExitGuard (src/components/routing/GlobalExitGuard.tsx, único arquivo com useBlocker em src), testado em tests/components/GlobalExitGuard.test.tsx:120 ('segura a navegação quando a tela declarou trabalho pendente'), :132 ('"Sair sem salvar" completa a navegação' = cancelar e depois confirmar a mesma navegação), :200 ('tela limpa sai sem ser interrogada') e :325 ('salvamento sem edição pendente sai direto' = prosseguir quando o salvamento limpa a sujeira). O componente NavigationBlockerBridge não existe na main.

### `tests/scenarios/critical-test-skips.scenario.mjs`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 119
- **Evidencia:** A mesma catraca existe e é mais estrita na main: scripts/check-critical-test-skip-budget.mjs:29 (roots incluindo e2e/flows/p0), :33 (BASELINE_BY_FILE por arquivo), :66 (findSkips) e :81 (evaluate devolvendo over/under por arquivo) — qualquer skip novo em arquivo crítico reprova. docs/RECUPERACAO/testes-pr119.md registra a mesma conclusão ('a mesma regra já é fiscalizada por scripts/check-critical-test-skip-budget.mjs e pela PR #329'). collectCriticalSkips/compareCriticalSkips não existem; fica sem fiscal só a substituição de um skip por outro com a mesma contagem no mesmo arquivo.

### `tests/scenarios/e2e-supabase-target.mjs`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 187
- **Evidencia:** Substituído por origin/main:tests/scripts/e2e-target.test.ts, que testa a implementação vigente (scripts/e2e-target.mjs). Cobre os 4 casos da PR e mais: destino válido (:13), configuração incompleta e falha-fechado por campo faltante (:18 e :41-53, 5 campos), ref divergente da URL (:19), ref fora da allowlist (:20), projeto canônico (:21) e os outros 5 refs proibidos (:22-26), sem TLS (:27), host de outro projeto (:28), caminho alternativo (:29), porta customizada (:30) e chaves repetidas (:31). Lacuna anotada: não há caso explícito de URL com usuário/senha embutidos, embora scripts/e2e-target.mjs:37-38 rejeite (`parsedUrl.username || parsedUrl.password`).

### `tests/scenarios/public-health-contract.mjs`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 119
- **Evidencia:** tests/edge-functions/public-health-and-bi-share.test.ts cobre os dois casos, com mais rigor: :11 ('health-check responde liveness sem depender de serviços internos', status 200 + {status:"ok"} + no-store), :19 ('aceita preflight e recusa métodos que não são de leitura', 405 + Allow GET, OPTIONS) e :29 ('não usa a service role como fallback HMAC e falha fechada sem segredo próprio', resolveBiShareSecret devolvendo null para service-role e para segredo curto). Na main a lógica saiu do index.ts para supabase/functions/health-check/contract.ts e bi-share-dossier/contract.ts (index.ts:18 usa resolveBiShareSecret), por isso as asserções de texto da #119 falham sem que o comportamento falte.

### `tests/scenarios/sql/storage-acl-hardening-fixture.sql`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 119
- **Evidencia:** tests/migrations/storage-acl-hardening.test.ts cobre os mesmos pontos do harness: :12 ('revisa explicitamente apenas as assinaturas públicas por token'), :19 ('remove policies amplas e iguala DELETE ao escopo de SELECT'), :30 ('autoriza a quarentena pelo RBAC canônico sem e-mail ou JWT'), :39 ('agenda o health-check apenas com Vault válido e restringe RPCs operacionais'), :50 (dois crons de webhook e quatro triggers), :63 (migration na allowlist sob o nome renumerado) e :73 ('fecha buckets públicos e falha fechado no guard de exposição'). Diferença de método, não de caso: a main confere lendo o .sql da migration em vez de rodar o DDL em Postgres descartável.

### `tests/scripts/verifyEdgeFunctionDeploy.test.ts`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 179
- **Evidencia:** origin/main:tests/scripts/verify-supabase-functions-published.test.ts cobre os 7 casos da PR com os mesmos rótulos de intenção: no-op idempotente (:13), nova versão ativa (:17), função ausente (:21), versão inválida ou regressiva (:30), inativa/status ausente/slug duplicado (:42), paridade com a lista do workflow (:188), e dois que a PR não tinha — coerção de versão só por inteiro positivo (:61) e função que o teto do plano impede de criar (:81). O único caso não replicado ('recusa baseline incompleto') corresponde à decisão deliberada do verificador da main de tratar baseline ausente como versão 0.

### `tests/stores/useNavigationGuardStore.test.ts`

- **Veredito:** `EQUIVALENTE_NA_MAIN` · **PR de origem:** 119
- **Evidencia:** O registro de sujeira virou src/lib/navigation/dirty-registry.ts (declararEstadoDaRota/esquecerRota/limparRegistroDeRotas, :31-82), chamado no logout em src/contexts/AuthContext.tsx:444, e tests/lib/navigation/dirty-registry.test.ts:19 ('registra e remove rotas sujas') e :52 ('limpar o registro invalida sujeira e mensagem — é o que o logout faz') cobrem os mesmos casos. O caso do requestId antigo não tem sujeito: a main bloqueia navegação pelo useBlocker do GlobalExitGuard, sem fila de pedidos.

### `src/components/quotes/QuoteManagerApprovalBanner.tsx`

- **Veredito:** `OBSOLETO` · **PR de origem:** 157 · **Prioridade:** P2
- **Evidencia:** Removido de proposito pelo commit bbef329e3 ('chore: remove QuoteDetailPage e os 4 componentes que so ele usava (#499)'), que nomeia o substituto: 'QuoteManagerApprovalBanner -> DiscountManagementPanel (admin) + DiscountApprovalBanner (status na tela do orcamento)'. Ambos existem: src/components/admin/DiscountManagementPanel.tsx e src/components/quotes/QuoteDiscountApprovalActions.tsx, sobre o mesmo src/hooks/useDiscountApproval.ts.

### `src/pages/QuoteDetailPage.tsx`

- **Veredito:** `OBSOLETO` · **PR de origem:** 157 · **Prioridade:** P2
- **Evidencia:** `git log origin/main --oneline -- src/pages/QuoteDetailPage.tsx` devolve bbef329e3 (#499): 'A decisao de pagina canonica ja estava registrada no inventario (DOC-01/FE-001): /orcamentos/:id monta QuoteViewPage. O QuoteDetailPage ficou orfao'. src/pages/QuoteViewPage.tsx e a pagina viva.

### `docs/execucao/auditoria-github-supabase-2026-10-29.md`

- **Veredito:** `OBSOLETO` · **PR de origem:** 157 · **Prioridade:** P3
- **Evidencia:** O doc e um retrato datado de 29/10/2026 que afirma 'PR #157 aberta e sem merge' e 'PR #151 aberta e sem merge' e baseia tudo no SHA 2b8993d9 e na main e9d59026. As duas PRs ja foram descartadas (esta auditoria existe por isso) e a main avancou centenas de commits; o proprio doc registra que 'o diff da PR nao contem migrations, funcoes Edge ou mudancas de schema/dados', entao nao ha SQL a importar.

### `docs/execucao/auditoria-validacao-2026-10-16.md`

- **Veredito:** `OBSOLETO` · **PR de origem:** 112 · **Prioridade:** P3
- **Evidencia:** É o relatório de fechamento do próprio estado da pr/112 e certifica comportamentos que a main não tem: 'Caches remotos de favoritos são particionados por usuário e a troca direta de conta limpa a cópia local sensível' é falso contra origin/main:src/hooks/useFavoriteLists.ts:47, e 'Autosave ... não restaura dados opcionais da cotação anterior' é falso contra origin/main:src/hooks/quote/useQuoteInitialization.ts:214-242. Incorporá-lo hoje plantaria registro falso na main; o ledger de recuperação vivo é docs/RECUPERACAO/ (anexo-testes-orfaos.md, reauditoria.md).

### `docs/execucao/correcao-rota-instalacao-pwa-2026-10-29.md`

- **Veredito:** `OBSOLETO` · **PR de origem:** 157 · **Prioridade:** P3
- **Evidencia:** O registro descreve o conserto da rota /instalar, que ja esta na main: src/routes/config/tools.ts:17 declara path '/instalar'. O doc e o relato de uma execucao cujo resultado ja e o estado atual, sem informacao acionavel que a main nao tenha.

### `docs/execucao/correcoes-p0-2026-10-29.md`

- **Veredito:** `OBSOLETO` · **PR de origem:** 157 · **Prioridade:** P3
- **Evidencia:** Os tres pilares que o doc descreve estao na main: src/pages/trends/is-demo-mode.ts devolve false por padrao e so liga com ?demo=1/true; src/services/sicoob/managerStatsService.ts existe e e a fonte compartilhada de /gestor/compras; a sazonalidade sem tres meses reais nao projeta pico (tests/hooks/useClientSeasonality.real-data.test.ts:72). Relato historico cujo codigo ja e realidade.

### `docs/execucao/progresso-plano-2026-10-30.md`

- **Veredito:** `OBSOLETO` · **PR de origem:** 176 · **Prioridade:** P3
- **Evidencia:** `git show pr/176:docs/execucao/progresso-plano-2026-10-30.md` — retrato datado de 30/10/2026 da branch fix/ci-workflows-h369570: cita o run 41103727637 e o SHA 3096491 (que não existem na main) e afirma literalmente 'A PR continua aberta e bloqueada, sem merge'. A main não guarda nenhum progresso-plano-2026-10-3x.md (`git ls-tree -r --name-only origin/main docs/execucao | grep progresso` → só progresso-2026-10-29-logistica-paginacao.md) e tem o estado de CI atual em PENDENCIAS.md / RELATORIO_CI.md. A substância técnica que ele narra já está na main: lote de 100 IDs em src/services/sicoob/logisticsReportService.ts e as duas migrations renumeradas (ver linhas abaixo).

### `docs/execucao/progresso-plano-2026-10-31.md`

- **Veredito:** `OBSOLETO` · **PR de origem:** 187 · **Prioridade:** P3
- **Evidencia:** `git show pr/187:docs/execucao/progresso-plano-2026-10-31.md` — rodada da branch fix/hermes-61031-plan-lote sobre a base e9d5902679, com baseline de build/lint/vitest de 31/10 (5.839 testes), run 41175713780 do ledger, SHAs 24c8e674a/044ade862 e 'Zod 4.6.7 foi testado e descartado' — decisão revertida desde então (origin/main:package.json:237 está em ^4.6.7). É narrativa de rodada, não conhecimento ausente; o único entregável de código que ele descreve (estado de erro na timeline) está auditado na linha seguinte.

### `docs/execucao/realtime-negocio-2026-10-16.md`

- **Veredito:** `OBSOLETO` · **PR de origem:** 119 · **Prioridade:** P3
- **Evidencia:** Os fatos que ele fixa foram superados duas vezes na própria main. Ele afirma 12 tabelas publicadas, `integration_credentials` entre elas, e a migration `20261016190000`. Na main a migration virou supabase/migrations/20261118130100_enable_scoped_business_realtime.sql (trazida pela #305, eba624f7a), `integration_credentials` foi RETIRADA da publicação por supabase/migrations/20261201125000_remover_credenciais_do_realtime.sql e `quote_items` por 20261213050000_db25_quote_items_no_realtime.sql — tests/scenarios/business-realtime-contract.scenario.mjs:54 hoje audita 11 tabelas, não 12. O assunto está documentado atualizado em docs/execucao/validacao-integrada-2026-10-18.md:11-18.

### `docs/execucao/reconciliacao-edge-runtime-2026-10-16.md`

- **Veredito:** `OBSOLETO` · **PR de origem:** 119 · **Prioridade:** P3
- **Evidencia:** Todo o documento se apoia no inventário '106 fontes / 100 publicáveis / 6 source-only' e no limite rígido de 100. A main está em 115 funções, 102 na allowlist de publicação e 13 fora (AGENTS.md, seção Stack; allowlist em scripts/ci/verify-supabase-functions-published.mjs), e as vagas foram recicladas pela #966 (5cdf33f22). O conceito que ele defendia (runtime source-only como contrato fiscalizado) já foi recuperado e está vivo em tests/scenarios/edge-runtime-contract.scenario.mjs:1-9, que cita a PR #119 pelo nome.

### `docs/execucao/relatorio-progresso-plano-2026-10-31.md`

- **Veredito:** `OBSOLETO` · **PR de origem:** 179 · **Prioridade:** P3
- **Evidencia:** `git show pr/179:docs/execucao/relatorio-progresso-plano-2026-10-31.md` — relatório de rodada da branch fix/hermes-h393620-docs-audit-20261031 sobre a base e9d5902679: tabela de runs 40602983073/40772348102/37775702358, 'PR #178 segue aberto como rascunho no SHA 746f7d2' e pendências de dependência já fechadas (origin/main:package.json:237 declara zod ^4.6.7, exatamente o salto que o doc registrava como em teste). Nada de conhecimento operacional ausente: o trabalho de código que ele narra está auditado nas linhas de scripts/verify-edge-function-deploy.mjs e QuoteHistoryTimeline.tsx abaixo.

### `docs/execucao/revisao-plano-20261015/fechamento-tendencias-crm.md`

- **Veredito:** `OBSOLETO` · **PR de origem:** 112 · **Prioridade:** P3
- **Evidencia:** Mesmo caso: afirma 'O construtor de orçamento restaura e salva todo o rascunho (cliente, contato, validade, margem, pagamento, entrega, frete, itens, observações e tags), bloqueia controles por teclado em modo somente leitura', ambos verificados ausentes na main (origin/main:src/pages/QuoteBuilderPage.tsx:173-181 e :103). O único conteúdo durável do doc — a tabela de SHA-256 das 5 migrations — já está na main: `git grep -l df24ac086477a0672a305a7eca6a08603e1594faf870053a25c6ba5271d31f75 origin/main` → scripts/db/apply-sicoob-migrations.mjs e supabase/migrations_manifest.json. O diretório docs/execucao/revisao-plano-20261015/ nem existe na main.

### `scripts/critical-test-skips-baseline.json`

- **Veredito:** `OBSOLETO` · **PR de origem:** 119 · **Prioridade:** P3
- **Evidencia:** Foi substituído por um mecanismo melhor que a main já tem: scripts/check-critical-test-skip-budget.mjs:33-39 declara `BASELINE_BY_FILE` inline (4 entradas, orçamento POR ARQUIVO) e o cabeçalho do próprio script, linhas 13-15, rejeita explicitamente o modelo deste JSON: 'O orçamento é POR ARQUIVO... Um total agregado deixava trocar um skip antigo por outro novo sem ninguém ver'. Este arquivo é exatamente um total agregado (`"total": 26` + lista plana). A substituição entrou pela #1058 (aafbe4225) e o avanço dos skips de 26 para 4 confirma que a catraca apertou.

### `scripts/health-check-contract.mjs`

- **Veredito:** `OBSOLETO` · **PR de origem:** #150 · **Prioridade:** P3
- **Evidencia:** `git show origin/main:scripts/healthcheck.mjs` linha 52 (`if (response.ok && data?.status === 'ok')`, arquivo na main desde 02084a861, 2026-05-03) já cumpre o papel, e de forma MAIS estrita. O helper da PR aceitava também `'healthy'` (contrato antigo); a main trava isso de propósito: tests/scripts/healthcheck.test.ts:107-110 (`[405,{status:'healthy'}]`, `[200,{status:'healthy'}]`) → 'falha fechado para resposta HTTP %i ou contrato antigo'. Restaurar o helper reabriria o contrato que a main fechou.

### `src/components/auth/QuickTestLogin.tsx`

- **Veredito:** `OBSOLETO` · **PR de origem:** 579 · **Prioridade:** P3
- **Evidencia:** O arquivo foi apagado de proposito da main pelo commit 615d97d71, PR #589, 'chore(auth): apaga QuickTestLogin e encryption.ts, que tinham segredo no codigo do front' (git log origin/main --diff-filter=D -- src/components/auth/QuickTestLogin.tsx). Motivo tecnico no proprio arquivo da PR 579, linha 11: const TEST_PASSWORD = import.meta.env.VITE_SICOOB_TEST_USER_PASSWORD || 'password123' — fallback de senha em codigo VITE_* (publico). Era orfao: git grep -n QuickTestLogin 615d97d71^ -- src/ nao retorna nenhum import fora do proprio arquivo. A PR 579 era so chore de lint (remover import React nao usado) sobre um arquivo que a main decidiu nao ter mais; recuperar reintroduziria o segredo. Registr [...]

### `tests/e2e/auth-flow.test.tsx`

- **Veredito:** `OBSOLETO` · **PR de origem:** #148 · **Prioridade:** P3
- **Evidencia:** Teste tautológico, não testa o produto: redefine `loginSchema`/`signupSchema` dentro do próprio arquivo com zod (pr/148 linhas 48-69) em vez de importar de `src/`, e afirma sobre literais que ele mesmo acabou de criar — `const user = null; expect(!user).toBe(true)` (:119-124), `const currentRoute='/produtos'; expect(currentRoute).toBe('/produtos')` (:170-171). Pior, a regra de negócio está errada: `it('app has exactly 3 roles')` com `['admin','manager','vendedor']` (:129-131), enquanto o enum `app_role` da main tem 9 papéis (src/integrations/supabase/types.ts:14103-14112, inclui supervisor, dev, gestor_compras, gerente_pa, comprador_pac, comprador_singular). Cobertura real na main: tests/lib [...]

### `tests/e2e/profile-user.test.ts`

- **Veredito:** `OBSOLETO` · **PR de origem:** #148 · **Prioridade:** P3
- **Evidencia:** Mesmo padrão tautológico: define `profileSchema` com zod no próprio arquivo (pr/148:9-14) sem importar nada de `src/`, e afirma preferências contra o objeto literal declarado 6 linhas acima — `const defaults={theme:'dark',...}; it('default theme is dark', ()=>expect(defaults.theme).toBe('dark'))` (:84-95). Cobertura real na main: tests/pages/meu-perfil-initial-state.test.ts:2 (importa `deriveInitialState` de `@/pages/MeuPerfilPage`), tests/pages/meu-perfil-segundo-fator.test.tsx, tests/pages/meu-perfil-sessoes.test.tsx e tests/components/ui/Avatar.test.tsx.

### `tests/edge-functions/health-check-consumers.test.ts`

- **Veredito:** `OBSOLETO` · **PR de origem:** #150 · **Prioridade:** P3
- **Evidencia:** O arquivo existe só para fixar a leniência do helper descartado: `it('mantém compatibilidade com a resposta antiga de readiness', () => expect(isHealthcheckSuccessful(true,'healthy')).toBe(true))` (pr/150:12-14). A main decidiu o contrário em tests/scripts/healthcheck.test.ts:107-110 ('falha fechado ... contrato antigo'). O único caso ainda válido — consultar liveness sem token/segredo — está coberto em tests/scripts/healthcheck.test.ts:67 ('consulta liveness sem exigir nem enviar chave', `expect(fetchImpl.mock.calls[0][1].headers).toEqual({})`).

### `tests/scenarios/e2e-supabase-isolation.mjs`

- **Veredito:** `OBSOLETO` · **PR de origem:** #164 · **Prioridade:** P3
- **Evidencia:** Não roda contra a main e afirma o contrário do que a main decidiu. (1) Importa `../../scripts/qa/validate-e2e-supabase-target.mjs`, módulo que a main nunca teve (`git cat-file -e origin/main:scripts/qa/validate-e2e-supabase-target.mjs` → ausente). (2) Exige `step.run === 'node scripts/qa/validate-e2e-supabase-target.mjs'`, mas a main usa `node scripts/validate-e2e-target.mjs` (.github/workflows/e2e.yml:146,:341). (3) Exige `E2E_SUPABASE_PROJECT_ID: ${{ vars.… }}` e `VITE_SUPABASE_URL: ${{ secrets.E2E_SUPABASE_URL }}` no step, enquanto a main usa `secrets.E2E_SUPABASE_PROJECT_ID` (:131,:326). (4) Afirma `!JSON.stringify(job.env).includes('secrets.')`, e a main põe os secrets no env do job de [...]

### `tests/scenarios/sql/search-analytics-legacy-compatibility-fixture.sql`

- **Veredito:** `OBSOLETO` · **PR de origem:** 112 · **Prioridade:** P3
- **Evidencia:** A fixture só existia para alimentar scripts/qa/simular-search-analytics-legado.py (pr/112:scripts/qa/simular-search-analytics-legado.py:22 `FIXTURE = ROOT / "tests/scenarios/sql/search-analytics-legacy-compatibility-fixture.sql"`), que não foi incorporado. `git grep -ln 'search-analytics-legacy-compatibility-fixture' origin/main` só devolve docs de recuperação e tests/security/search-analytics-legacy-insert.spec.ts (menção em prosa) — nenhum runner a carrega. Sem o script, é arquivo órfão.

### `.github/workflows/zz-sonda-check.yml`

- **Veredito:** `OBSOLETO` · **PR de origem:** 741
- **Evidencia:** `git show pr/741:.github/workflows/zz-sonda-check.yml` devolve 8 linhas cujo unico step e `- run: echo sonda`: nao compila, nao testa e nao verifica nada. O proprio titulo da PR declara o descarte ('SONDA temporaria - medir fila da CI') e a medicao de fila que ela servia foi evento unico. Nao ha equivalente nem necessidade na main: `git ls-tree -r --name-only origin/main -- .github/workflows | grep -iE 'sonda|zz'` nao retorna nada. Recria-lo adicionaria um workflow que dispara em todo pull_request para main sem produzir sinal algum.

### `.impeccable/hook.cache.json`

- **Veredito:** `OBSOLETO` · **PR de origem:** 470
- **Evidencia:** Byte-identico ao da #459: `diff <(git show pr/459:.impeccable/hook.cache.json) <(git show pr/470:.impeccable/hook.cache.json)` sai vazio (246 bytes cada). Mesmo veredito e mesma prova: `.gitignore:105` ignora `.impeccable/`, o arquivo foi adicionado por engano em 18833012e (#473) e deletado em c5128f439 (#481), e nao ha nenhum arquivo .impeccable rastreado na main hoje. O trabalho funcional da #470 (SLA do pedido, SIC-043) esta na main: src/components/sicoob/orders/SLABadge.tsx e scripts/qa/simular-sla-pedido-sicoob.py.

### `scripts/revisao/gerar-revisao-2026-09-12.py`

- **Veredito:** `OBSOLETO` · **PR de origem:** 228
- **Evidencia:** Arquivo existe na main em docs/historico/scripts-revisao/gerar-revisao-2026-09-12.py (git ls-tree -r --name-only origin/main -- docs/historico/scripts-revisao). O delta exclusivo da PR foi rejeitado de proposito: `git show origin/main:docs/historico/scripts-revisao/gerar-revisao-2026-09-12.py | grep -n 'sys.exit|excepthook'` nao tem `sys.excepthook`; no lugar ha `_garantir_commit(sha)` (linhas 20-46, docstring: 'Clone raso (CI com fetch-depth=1) nao tem os commits historicos ... falso positivo de ambiente, nao de drift de codigo - chegando a abortar com sys.exit(1) por um motivo errado') e o check real preserva `print('Codigo mudou apos o candidato')` + `sys.exit(1)` (linhas 316-317, lidas c [...]

### `scripts/revisao/gerar-revisao-2026-09-24.py`

- **Veredito:** `OBSOLETO` · **PR de origem:** 228
- **Evidencia:** Existe na main em docs/historico/scripts-revisao/gerar-revisao-2026-09-24.py. `diff <(git show pr/228:scripts/revisao/gerar-revisao-2026-09-24.py) <(git show origin/main:docs/historico/scripts-revisao/gerar-revisao-2026-09-24.py)` mostra que o unico ganho da PR seria `sys.exit(0)` no lugar do `sys.exit(1)` da main (linha 15) mais `import subprocess` e `subprocess.CalledProcessError` na tupla do excepthook. O grep na versao da main (`grep -n 'sys.exit|excepthook|divergencia'`) confirma zero ocorrencias de `subprocess` no arquivo inteiro: o import e o ramo CalledProcessError seriam codigo morto. A main ainda esta a frente noutro ponto (tirou `.env.production` de REFS['segredos'] e aponta rascu [...]

### `scripts/revisao/gerar-revisao-2026-09-27.py`

- **Veredito:** `OBSOLETO` · **PR de origem:** 228
- **Evidencia:** Existe na main em docs/historico/scripts-revisao/gerar-revisao-2026-09-27.py. O diff PR->main e de uma linha a favor da main: `sys.exit(0)` na PR contra `sys.exit(1)` na main (linha 17), com `subprocess.CalledProcessError` ja na tupla dos dois lados. Alem disso a main soma duas correcoes que a PR nao tem: `csv.DictWriter(..., lineterminator='\n')` (linhas 41-49, comentario mede '1641 linhas de diff falso' por CRLF) e `_garantir_commit(sha)` (linhas 52-77), cuja docstring diz que sem ele git diff/show falham com exit 128 e o excepthook rotula erro de ambiente como 'divergencia historica esperada'. Restaurar o exit 0 seria regressao deliberada.

### `src/lib/storage-resilience.ts`

- **Veredito:** `OBSOLETO` · **PR de origem:** #119 (= #308, #318)
- **Evidencia:** Código morto na própria PR: `git grep -ln 'storage-resilience|resilientUpload' pr/119 -- src supabase scripts` devolve só o próprio arquivo. O bucket de fallback que ele usa foi deliberadamente fechado por supabase/migrations/20261201234000_fecha_bucket_personalizacao_secundario.sql:1-29, que mede em produção 0 objetos e registra 'nenhuma referência em src/, supabase/functions ou scripts/'. Reintroduzir o fallback silencioso contrariaria a quarentena de upload (SIC-072/PLC-40) citada nessa mesma migration.

### `tests/scenarios/freight-truthfulness-contract.scenario.mjs`

- **Veredito:** `OBSOLETO` · **PR de origem:** 119
- **Evidencia:** A main não baniu a tabela de frete: decidiu torná-la real/configurável (PLB-09). src/hooks/useFreightTable.ts lê `freight_table` de system_settings com fallback declarado, src/components/kit-builder/FreightEstimator.tsx:9 cota pela transportadora (cotarFreteNoEspelho/fetchCarriersForUf) e a mesma preocupação de fundo — não inventar valor — está testada em tests/sicoob-frete-tarifa-real-plb09.test.ts:41 ('sem tarifa util devolve null em vez de inventar valor'), :31 (fator da UF) e :36 (valor mínimo), além de tests/lib/freight-estimate.test.ts e tests/migrations/plb09-freight-table.test.ts. As asserções da #119 proíbem justamente as strings que a main mantém de propósito (FREIGHT_TABLE, SEDEX/ [...]

### `tests/scenarios/real-indicators-contract.scenario.mjs`

- **Veredito:** `OBSOLETO` · **PR de origem:** 119
- **Evidencia:** O mecanismo que o cenário fiscaliza foi substituído: em vez das views e de `duplicatedSkus: null`, a main faz varredura paginada com contagem real e marca o que não foi aferido — src/lib/external-db/catalog-quality.ts:128-149 (auditCatalog + flag `partial` via isPartial, :118-122), testado em tests/lib/external-db-catalog-quality.test.ts:48 ('conta problemas reais e duplicatas ignorando caixa'), :67 ('não apaga o total quando a página seguinte não informa count') e :114 ('respeita o teto de páginas e marca resultado parcial'). O 3º caso (dado fictício só em modo demo explícito) é cumprido na main: src/pages/trends/is-demo-mode.ts:9-12 (`demo=1`/`true`) e src/hooks/bi/useClientBI.ts:155,167,2 [...]

