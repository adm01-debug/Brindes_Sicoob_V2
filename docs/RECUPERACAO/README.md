# Ledger de recuperação — trabalho de agentes fora da `main`

Levantamento de 18/11/2026, **revisado no mesmo dia**. Mede, arquivo por arquivo, o que
existe nas branches e nas PRs fechadas sem merge e **não** existe na `main`, dá veredito a
cada uma e registra o que já voltou. É a condição para apagar qualquer branch ou PR.

## Reauditoria de 02/12/2026 — o backlog deste ledger está fechado

Medição nova, do zero, contra `origin/main` de 02/12/2026. Método: repositório des-encurtado
(`git fetch --unshallow`, necessário porque a re-raiz de 11/11 deixa `merge-base` vazio em 498
branches), e para cada ref `merge-base` → arquivos que ela mudou → `git diff --quiet origin/main
<ref> -- <esses arquivos>`. Diff vazio = conteúdo igual ao da `main`, byte a byte.

**603 branches remotas e 577 PRs** (459 mergeadas, 110 fechadas sem merge, 8 abertas). Das 110
fechadas sem merge, **só 26 adicionaram arquivo que a `main` não tem hoje** — 143 arquivos, dos
quais 39 em `src/`/`supabase/` e ~65 de teste.

As capacidades que este ledger listava como perdidas em 19/11 **foram entregues depois**:

| capacidade (tabela de `capacidades.md`) | estado em 02/12 | evidência |
|---|---|---|
| UX Onda 1 e 2: guarda de saída, confirmação unificada, scroll | **entregue** | `src/` tem **0** chamadas de `confirm()` nativo (eram 20 em 19 arquivos); `askConfirm` em 24 arquivos; `useSmartNavigation.precisaConfirmarSaida` decide por `rotaEstaSuja`, não mais por pathname; `GlobalExitGuard` com `useBlocker`; `useScrollRestoration.ts` + `RouteScrollReset.tsx` |
| Kit Builder: persistência e coordenador de concorrência | **entregue** | veredito de 23/11 em [`kit-builder.md`](kit-builder.md): 13/13 fechadas; CAS do salvamento manual na #428 |
| Copiloto Sussurro (pr/116) | **obsoleto** | o fechamento da #116 registra escopo de outro repositório (`Zapp_Web_V2`, que já tem `ai-conversation-analysis`/`ai-suggest-reply`); o banco oficial não tem nenhuma tabela `copilot%` |
| Scripts de QA e verificação de deploy | **entregue com outros nomes** | `scripts/check-edge-functions-health.mjs`, `scripts/healthcheck.mjs`, `scripts/validate-e2e-target.mjs`, `scripts/e2e-target.mjs`, `scripts/ci/verify-supabase-functions-published.mjs` |
| Hardening de `bi-share-dossier` e `health-check` público | **entregue** | 401 em `supabase/functions/bi-share-dossier/index.ts:131,144`; `tests/edge-functions/public-health-and-bi-share.test.ts` cobre liveness, preflight e o fallback de HMAC |
| `sicoob-document-ingest`: estado de registro e escape de ILIKE | **entregue** | `supabase/functions/sicoob-document-ingest/registration-state.ts` e seu teste; `_shared/ilike-pattern.ts` e `_shared/pgrest-filter.ts` usados em 8 funções |
| Busca global, favoritos e cota de IA (pr/145) | **entregue** | `src/components/search/GlobalSearch.tsx`, `src/hooks/useAiUsage.ts` |
| Suíte de testes perdida | **entregue em parte, resto superado** | os 8 de [`testes-pr119.md`](testes-pr119.md) que passavam já estão na `main`. Os 65 arquivos de teste restantes das PRs fechadas foram materializados sobre a `main` de hoje e executados um por um: **63 falham** por export ou módulo que a `main` não tem (foram escritos contra a implementação da PR fechada, que a `main` resolveu por outro desenho) e 2 passam |

### O bloqueio de arquitetura caiu

[`anexo-testes-orfaos.md`](anexo-testes-orfaos.md) registra que recuperar a pilha de guarda de
navegação exigiria trocar `BrowserRouter` por `createBrowserRouter`, "decisão de arquitetura
pendente de autorização". **Essa troca já aconteceu**: `src/App.tsx:9,101,193` usa
`createBrowserRouter` + `RouterProvider`. O bloqueio não existe mais — mas os módulos daquela
pilha seguem obsoletos, porque a `main` resolveu o mesmo problema com `dirty-registry` +
`GlobalExitGuard` + `useConfirmDialogStore`, com teste.

### O que a reauditoria achou de genuinamente perdido

Um item, e ele foi terminado: a **PR #148**. O setup de E2E criava o `storageState` global só com
`E2E_USER_EMAIL/PASSWORD` (`e2e/fixtures/auth.setup.ts`), enquanto `loginAs('user')` resolvia
`E2E_VIEWER_EMAIL || E2E_USER_EMAIL` (`e2e/helpers/auth.ts`). Com o par viewer configurado, a
sessão global e o login do fluxo eram contas diferentes — a `main` só mitigava o sintoma, não
restaurando um `storageState` de outra conta — e email e senha caíam de volta de forma
independente, de modo que viewer sem senha produzia email do viewer com senha do user. O helper
`getUserCredentials` da #148 resolve o par inteiro e agora é usado nos dois lados.

## A regra

> **Nada é apagado sem estar neste documento com veredito.** Só pode ser apagado o que está
> marcado como incorporado à `main` (comparação por conteúdo, não por histórico) ou como
> obsoleto com a justificativa escrita. Trabalho parcial não é descartado: é terminado.

Por que comparação por conteúdo: a `main` foi **re-enraizada** em 11/11/2026. `git merge-base`
entre a `main` e as branches antigas volta vazio, e `git log` não prova incorporação nenhuma.
O que prova é comparar as árvores (`git ls-tree` + hash de blob) e ler o código dos dois lados.

**Nenhuma justificativa aqui é truncada.** A primeira versão deste documento resumia cada
veredito numa célula de tabela cortada com reticências — 52 delas. Veredito cortado não
sustenta exclusão. Agora cada item tem a justificativa inteira no anexo correspondente.

## Onde está cada coisa

| arquivo | o que traz |
|---|---|
| [`reauditoria.md`](reauditoria.md) | os 16 descartes derrubados na segunda rodada, um a um |
| [`branches.md`](branches.md) | veredito de cada branch sem PR, as 6 re-medidas pelos commits próprios e a prova das liberadas |
| [`prs.md`](prs.md) | as 32 PRs fechadas sem merge, com intenção, veredito e itens a recuperar |
| [`capacidades.md`](capacidades.md) | as 11 capacidades perdidas, com plano e crítica ao plano |
| [`kit-builder.md`](kit-builder.md) | as 13 lacunas de persistência do Kit Builder confirmadas contra a PR #119 |
| [`itens.md`](itens.md) | o inventário arquivo a arquivo: cada caminho fora da `main` e em quais refs aparece |
| [`testes-pr119.md`](testes-pr119.md) | a suíte de 106 arquivos da PR #119, executada contra a `main`: 8 entram sem mexer em `src/`, 52 são lacuna medida |
| [`cobertura-refs.md`](cobertura-refs.md) | as 89 branches remotas, uma por uma: onde está o veredito de cada e o que ainda falta nelas |
| [`handoff-sessao-261202.md`](handoff-sessao-261202.md) | a passagem de bastão de 01–02/12: o que entrou na `main`, o que ficou aberto, as medições que não precisam ser refeitas, as decisões com motivo e as armadilhas de fila |
| [`evidencias.md`](evidencias.md) | a medição bruta e as refutações, sem corte |
| [`veredito-41-prs-sem-registro-2026-12-18.md`](veredito-41-prs-sem-registro-2026-12-18.md) | as 41 PRs fechadas sem merge **depois** de 02/12 que não tinham veredito nenhum aqui: 41 de 41 já cobertas na `main`, zero refutada pelo cético — e a armadilha de medir diff contra a `main` de hoje em vez do merge-base |
| [`veredito-arquivos-apagados-2026-12-18.md`](veredito-arquivos-apagados-2026-12-18.md) | os 42 arquivos de código apagados da `main` por 14 commits mergeados e nunca devolvidos: 1 `PERDA_REAL`, 1 lacuna, 8 que dependem do dono |
| [`veredito-arquivos-de-prs-fechadas-2026-12-18.md`](veredito-arquivos-de-prs-fechadas-2026-12-18.md) | os 135 arquivos de maior peso entre os 301 criados por 33 PRs fechadas sem merge: 13 `PERDIDO_UTIL`, 6 deles P1 |
| [`veredito-11-prs-ci-docs-2026-12-18.md`](veredito-11-prs-ci-docs-2026-12-18.md) | as 11 PRs que cairam **entre** os recortes de data das duas varreduras anteriores (#137–#188, #911, #912): 9 `JA_COBERTO`, 2 `OBSOLETO`, zero perda — e por que reaplicar o pin do CodeQL de 3 delas seria downgrade |

## O que a segunda rodada mudou

Cada "nada a recuperar" foi entregue a um agente novo, **sem ver a justificativa original**,
com a instrução de derrubá-la. Onde o primeiro não achou nada, um segundo olhou de outro ângulo.

| medida | valor |
|---|---|
| descartes reauditados | 29 |
| **descartes derrubados** | **16** |
| descartes confirmados | 13 |
| branches re-medidas pelos commits próprios | 6 |
| perdas achadas nessas branches | 4 |
| lacunas do Kit Builder apontadas / confirmadas | 26 / 13 |

A primeira medição das branches comparava a árvore inteira contra a `main`, o que produz
ruído: branch antiga carrega milhares de arquivos da linhagem velha que nada têm a ver com o
trabalho dela. A segunda isola **só os commits que existem naquela branch e em mais nenhuma
ref**. Foi assim que apareceu a remoção do selo "dados ilustrativos" (`fix/sicoob-trust-data`),
que a primeira rodada deu como incorporada.

## Decisões revistas

**`docs/RUNBOOKS/CREDENTIAL_ROTATION.md` da `docs/plano150-20260927` não volta para a `main`.**
Eu tinha concluído o contrário. O arquivo é o runbook de incidente de **outro projeto**
(`adm01-debug/Promo_Gifts`, Supabase `allrjhkpuscmgbsnmjlv`, não o oficial
`cfmzkthhgliqelozlmwu`) e traz identificadores de credencial em texto puro — um webhook
Bitrix24 e um app OAuth. Este repositório é **público**. Trazê-lo para cá publicaria
credencial de outro sistema e substituiria a política de rotação correta que a `main` já tem.
O arquivo não é trabalho próprio daquela branch (veio do commit compartilhado `e5c13fb45`) e
continua existindo em outras cinco refs antigas: apagar a branch não o perde.

**A exposição de CORS era menor do que o achado dizia.** São 19 funções com curinga de
verdade, nenhuma na allowlist de publicação, e das 19 só 3 têm chamador no navegador — uma
delas a página pública de kit, onde o curinga é correto. O defeito real eram dois *fallbacks*
que abriam em vez de fechar (`external-db-bridge`, `mcp-server`), corrigidos na PR #328.

## O que já voltou nesta sessão

| PR | o que recupera |
|---|---|
| #305, #306 | migrations de RLS e a Onda 1 de UX (guardas de navegação) |
| #310 | intervalo do teste automático de conexões, que rodava de hora em hora |
| #313 | kit concluído volta a gravar status que o banco aceita; identidade do kit no autosave |
| #314 | KPIs da carteira de clientes medidos, não digitados |
| #316 | caminho de dado real do BI deixa de devolver categoria fictícia |
| #319 | fechar um diálogo deixa de limpar o formulário de mockup |
| #320 | chave `autoprefixer` duplicada no `package.json` |
| #321 | selo "dados ilustrativos" que nunca podia aparecer, removido |
| #323 | selo de prazo de entrega volta a aparecer, com o dado do catálogo |
| #324 | plano e motor do Copiloto "Sussurro" preservados antes de apagar 4 branches |
| #325 | "Atualizar template" deixa de apagar a categoria e reativar template desligado |
| #326 | BI deixa de carimbar "Dados reais" sobre número inventado |
| #327 | abrir um kit salvo deixa de regravá-lo no banco |
| #328 | fallback de CORS deixa de abrir para qualquer origem |
| #329 | catraca de skip crítico passa a cobrir os 23 cenários P0 de E2E |
| #330 | rota `/instalar` registrada e o convite de instalação do app volta a funcionar fora do cabeçalho |
| #331 | salvar orçamento deixa de manter o aviso de "alterações não salvas" |
| #332 | **mergeada** — indicadores reais do Gestor de Compras dentro da própria tela (PR #157) |
| #333 | SLA de aprovação em 24h medido do histórico, com recorte por cooperativa |
| #334 | trava otimista: duas abas no mesmo kit param de se sobrescrever em silêncio |
| #335 | contrato de runtime das edge functions ganha fiscal no CI (da PR #119) |
| #336 | auditoria de planejamento de 13/10 recuperada: 75 dos 87 arquivos da PR #105 |
| #337 | modelos de e-mail transacional da PR #4 preservados, sem o "enviado" falso |
| #338 | **mergeada** — Ctrl+K deixa de roubar o foco de quem está digitando |
| #339 | guarda do catálogo externo no E2E e caminhos de teste renomeados |
| #340 | três causas de falha de CI que só existiam nas PRs #149 e #158 |
| #341 | salvar durante o autosave de um kit novo para de criar dois kits |

## O que falta, em ordem

1. ~~**KPIs de primeira compra e retenção da carteira**~~ — **RESOLVIDO em 19/11/2026.**
   Este item estava desatualizado e mandava preservar uma ref cujo trabalho já havia
   entrado. Medido antes de corrigir: `origin/main:src/hooks/useClientsPortfolioKpis.ts`
   exporta `primeiraCompraNoMes` (`:41`) e `retencaoPercentual` (`:49`), calcula os dois
   (`:222` e `:226`), `src/pages/ClientsPage.tsx:53` e `:55` levam ambos à tela, e
   `tests/hooks/useClientsPortfolioKpis.test.ts` os cobre. A `main` está **à frente** da
   ref: tem uma guarda de paginação (`:156-185`) que a ref não tinha, contra contar como
   primeira compra o cliente cujos pedidos ficaram de fora da página.
   A ref foi arquivada em `arquivo/claude-feat-kpis-primeira-compra-retencao-261118-1800`
   e a branch, apagada — recuperável com
   `git fetch origin refs/tags/arquivo/claude-feat-kpis-primeira-compra-retencao-261118-1800`.
2. **Suíte de testes da PR #119** — triagem **executada** em 18/11/2026
   ([`testes-pr119.md`](testes-pr119.md)). A condição de exclusão da ref é **a lista fechada
   abaixo**, não "todos os arquivos da PR":
   - os **8 arquivos Vitest que passam contra a `main` como estão** (PR própria, sem tocar em
     `src/`);
   - os **3 cenários `.mjs` aprovados**: `manager-approval-delegation-route` como está, mais
     `access-log-marketing-acl` e `view-notification-hardening`, que só precisam do caminho
     corrigido da migration;
   - o cenário `business-realtime-contract` **junto da correção de uma linha** que ele cobre
     (`commonService.ts:18`, PR #342).

   Fora dessa lista, nada prende a ref: os **52 Vitest que falham** medem comportamento que a
   `main` não tem e ficam registrados como lacuna ligada a `capacidades.md` (recuperar o teste
   exige recuperar antes a capacidade, e é ela que fica na fila, não o arquivo);
   `edge-runtime-contract.test.mjs` fica **descartado como obsoleto** — o contrato foi
   reimplementado por outro caminho na PR #335 — e `critical-test-skips.scenario.mjs` também,
   porque a `main` já fiscaliza a mesma regra por `scripts/check-critical-test-skip-budget.mjs`.
   Os 7 simuladores `.py` exigem Docker, não rodam neste ambiente e seguem pendentes de
   medição, sem bloquear a ref.
3. ~~**`crm-db-bridge` na allowlist de publicação**~~ — **RESOLVIDO em 26/11/2026**:
   `.github/workflows/deploy-sicoob-functions.yml` lista `crm-db-bridge` no laço de
   `supabase functions deploy` (com `connections-auto-test` e `send-transactional-email`).
4. **`WEBHOOK_DISPATCHER_SECRET`** — provisionamento pendente, bloqueado por classificador.
5. **13 testes de BI e o tour de onboarding da branch de produção pré-re-raiz** —
   `claude/fix-prod-cors-audit-261118-1034` tem 138 arquivos ausentes da `main`; 19 não
   estavam no ledger. Os 13 de teste foram executados contra a `main` (28 falham, 1 passa):
   cobram a mesma regra das PRs #323 e #326 — nenhum selo de dado real sobre dado ausente —
   em 11 pontos do BI que ninguém cobriu, mais `Escape` no tour e paridade de rotas. Lista,
   motivo de cada falha e comando de origem em [`cobertura-refs.md`](cobertura-refs.md).
   **Medido em 26/11/2026:** a branch já estava apagada; o head está preservado na tag
   `arquivo/claude-fix-prod-cors-audit-261118-1034` (`eaf70aca1`) e na PR #318. Dos 46 arquivos
   de teste ausentes na `main`, 5 dependem de módulo que não existe mais, 3 de módulo renomeado
   e 38 apontam para módulo existente — nos adjudicados, a `main` cobre o mesmo contrato com
   outro nome. Os não adjudicados um a um são a razão de a tag ficar em vez da branch.
6. **`connections-auto-test`: allowlist resolvida, divergência de código ainda aberta** — a
   função entrou na allowlist do workflow (`deploy-sicoob-functions.yml:59`), o que a torna
   publicável; mas a publicação é manual (`workflow_dispatch` com `PUBLICAR`) e a última
   comparação de artefatos, em 18/11/2026, mediu **2 de 20** strings ausentes em produção
   (`RELATORIO_CI.md:956`), sem nova medição desde então. Continua pendente até a função ser
   publicada e remedida. A sonda de 26/11/2026 mediu outra coisa: que as funções referenciadas
   pelo front **existem** (nenhum `NOT_FOUND` de gateway) — não comparou o código publicado com
   a `main`.

Saíram desta lista por terem PR aberta ou mergeada: métricas do Gestor de Compras (#332
mergeada, #333), trava otimista e fila única do Kit Builder (#327, #334, #341), auditoria da
PR #105 (#336) e contrato de runtime das edge functions (#335).

## Recuperações de dezembro/2026 (registro)

| PR | estado | o que recupera |
|---|---|---|
| #1121 | mergeada | aviso ao fechar/recarregar a aba com trabalho pendente (`NavigationBlockerBridge`, item P1 do veredito de arquivos) |
| #1124 | mergeada | veredito dos arquivos apagados e criados por PRs fechadas |
| #1125 | mergeada | tela do orçamento sem esqueleto eterno (`isLoadingQuote`/erro/retry) |
| #1127 | mergeada | somente leitura do orçamento passa a barrar o teclado (`<fieldset disabled>`) |
| #1130 | mergeada | lista de clientes corrige página fora de faixa |
| #1138 | mergeada | CRM nativo substitui o Bitrix24 (PLC-42) |
| #1142 | mergeada | 5 parciais de front, edge e docs (`PLB-04` custo total do comparador, `FE-030` selo "Mais vendido" por `is_bestseller`, `PLA-T095` rate limit das edges do catálogo, `FE-140` telemetria de busca) + o veredito das 11 PRs fechadas sem registro (`veredito-11-prs-ci-docs-2026-12-18.md`) |
| #1143 | aberta (DDL) | SIC-054 (aval da Singular fora do próprio PA) e PLA-T056 (verba mensal do PA no servidor) |
| #1145 | aberta | finaliza os 10 `PERDIDO_UTIL` ainda em aberto no veredito de arquivos |
| #1139 | aberta (CI) | registro do simulador `scripts/qa/simular-cotas-ia.py` no job `transacoes` (depende da #1145) |
| #1140 | fechada (resgatada pela #1151) | PLC-43: remove colunas legadas do Bitrix24 de `quotes` |
| #1144 | mergeada | corrige o contrato de idempotência do apply (volta a esperar 16 índices cobertos) |
| #1148 | aberta (DDL + CI) | resgata a PR #1105: 35 commits (QA-51, VAR-102, VAR-159, VAR-162, VAR-185, FE-499, trim-canvas da assinatura, métricas do webhook-dispatcher) adaptados ao CRM nativo — a fila de reenvio agora usa `sync_quote_to_crm`, a edge `sync-quote-bitrix` não volta; revisada em 21/12: `mcp_api_keys` declarada no manifesto Realtime (VAR-162) e o spec `03-quote-blocked` volta a `fixme` (o gate público não monta o seletor) |
| #1149 | aberta (DDL) | resgata a PR #1132: `auth.uid()` por linha nas policies de `sicoob_order_comments` e `art_file_attachments` (migration + teste estático, 7 casos passando) |
| #1150 | aberta (deps) | atualiza `jsdom` de 20.0.3 para 31.3.0 e fecha o CVE high do `parse5` (GHSA-wp8c-jm64-5g84) que derrubava o security gate herdado da `main` (`npm run check:npm-audit`); 276 arquivos / 2512 testes passando |
| #1151 | aberta (DDL) | resgata a PLC-43 da #1140 com a correção que faltava no simulador: `guard_quote_governance_write` passa a ler a reescrita vigente (sem as colunas `bitrix_*`) em vez da migration antiga — `simular-salvamento-orcamento-atomico.py` aprovado e os 5 simuladores seguintes exit=0 |

Vereditos sem trabalho pendente na `main`:

- `edg41` — incorporada em `supabase/migrations/20261202013000_agenda_followup_e_auditoria_de_dono.sql` (#576).
- `tests/pages/QuoteBuilderPage.behavior.test.tsx` — coberto na `main` por `tests/pages/quote-builder-rascunho-completo.test.ts` e `tests/pages/quote-builder-somente-leitura.test.tsx`.
- `tests/pages/ClientsPage.pagination.test.tsx` — coberto na `main` por `tests/pages/ClientsPage.pagina-fora-de-faixa.test.tsx` (clamp de `pageIndex` em `src/pages/ClientsPage.tsx:434-444`).
## Quando uma branch pode ser apagada

Só quando **todos** os itens que a citam neste documento estiverem com PR **mergeada**, ou
marcados obsoletos com a justificativa escrita. Enquanto houver item pendente, a branch fica.

`origin/contexto` **não** se apaga em nenhuma hipótese: é a branch de contexto gerado,
regerada a cada 10 minutos pelo `contexto.yml` e lida pelos agentes
(`docs/agentes/contexto-ia.md`).

## Como atualizar este documento

1. Toda recuperação entra com o número da PR na seção do item correspondente.
2. Branch só sai da lista quando a PR que recupera o trabalho dela estiver **mergeada**
   (não aberta, não aprovada: mergeada).
3. Veredito novo exige a mesma prova dos outros: comparação por conteúdo e leitura dos dois
   lados, com arquivo e linha. Branch, commit e PR não provam nada.
4. Nenhuma justificativa pode ser truncada. Se não couber na tabela, vai para o anexo do item.
