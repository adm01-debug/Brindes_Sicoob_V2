# Reconciliação de status: `indice-lacunas.csv` × anexos

> Medido em 10/12/2026 sobre a `main` (`7fe537103`). Vale para as fatias 02 a 10 deste diretório.
> Este documento não muda veredito: ele registra **onde** o texto do anexo e o CSV divergem, com a data
> mais recente que cada bloco carrega, para que ninguém leia o anexo e conclua pendência que já foi entregue
> — ou o contrário.

## Regra

O `indice-lacunas.csv` é a **fonte canônica** do status de cada lacuna: é a coluna que as sessões de
recuperação reconciliaram contra o código e contra o banco, e a que alimenta as contagens de pendência.

Os nove anexos (`02` a `10`) guardam o **texto do levantamento de 11/10/2026** (HEAD `dc08200`), com o método,
as limitações daquela data e o raciocínio de cada achado. Eles não foram reescritos em massa porque:

- reescrever 148 blocos sem medir cada um no código hoje seria trocar uma divergência por uma afirmação sem prova;
- o texto histórico tem valor: diz por que o item foi considerado pendente e qual limitação de acesso existia na data.

Cada anexo agora abre com um aviso apontando para cá. **Ao usar um bloco do anexo, consulte o CSV pelo ID.**

## Medição

Cruzamento automático dos 663 registros do CSV com os blocos `### PREFIXO-NNN` dos nove anexos, normalizando
o vocabulário (`RESOLVIDA`→`RESOLVIDO`, `COMPLETO`→`COMPLETA`, `ORFAO`→`ORFA`). Resultado bruto:
**204 divergências**. Destas:

| Grupo | Itens | Situação |
|---|---:|---|
| Corrigidas no texto pela PR #862 | 21 | status do anexo alinhado ao CSV, com prova `arquivo:linha` |
| Corrigidas no texto pela PR #863 | 2 | `ADM-33` e `FE-083`, ambos sobre componentes órfãos |
| Tratadas nesta rodada | 13 | tabela abaixo, cada uma medida no código |
| Histórico preservado | 148 | tabela abaixo; o texto é anterior à entrega |
| IDs só no anexo | 22 | tabela abaixo; não existem no CSV |

## Integridade de leitura do CSV — fechada em 13/12/2026

`indice-lacunas.csv` tinha **686 linhas físicas** e **663 registros** legíveis por `csv.reader`
(delimitador `;`). **23 itens da fila não eram vistos por nenhuma ferramenta que lesse o arquivo como CSV**:
a linha trazia `;` dentro de texto sem as aspas corretas, ou aspas soltas, e o parser engolia a linha
seguinte. Enquanto estivessem assim, esses itens não apareciam em contagem, filtro ou painel de pendências.

Estado agora: **686 registros, todos com 12 colunas, nenhum invisível**. O reparo não descartou texto: a
contagem de caracteres do arquivo, ignorando `;`, aspas e espaços, é **idêntica** antes e depois (325.236).

Visíveis desde este ciclo: `PLA-T012`, `PLA-T095`, `QA-16`, `PLB-34`, `DOC-54`, `FE-082`, `ADM-04`,
`ADM-05`, `ADM-07`, `ADM-09`, `SIC-013`, `SIC-015`, `DOC-14`, `DOC-17`, `FE-091`, `ADM-12`, `ADM-16`,
`ADM-17`, `ADM-20`, `DB-20`, `DB-27`, `DB-28`, `DB-33`.

| Defeito | Ocorrências | Tratamento |
|---|---:|---|
| `;` dentro de texto sem aspas (registros de 13 a 23 campos) | 101 | reparse tolerante, âncora em `prioridade` + `esforço`, reemissão dos 12 campos citados; excedente do cabeçalho vai para `funcionalidade`, excedente da cauda entra em `o_que_falta` ou `evidência` conforme o veredito encontrado |
| aspas soltas que faziam o parser engolir a linha seguinte | 15 | as aspas passaram a texto literal (`""`) — nada foi descartado |
| `status` descritivo fora do domínio (`RESOLVIDO - ...`, `PARCIAL - botao ...`) | 7 | `status` volta a ser o valor do domínio; a explicação foi para `o_que_falta` |

Registros fora de 12 colunas: **96 → 0**; registros legíveis: **662 → 686**; IDs invisíveis: **23 → 0**.

Corrigidos no ciclo anterior (dois registros que quebravam o parse em cascata):

| Registro | Defeito | Correção |
|---|---|---|
| `DOC-05` | 11 campos: `status` descritivo consumia `prioridade`, `esforço` e o campo de impacto; a linha engolia o início de `DOC-06` | reestruturado em 12 campos; `status` = `RESOLVIDO`; o detalhe do deploy foi para `o_que_falta`; impacto restaurado da versão íntegra de 04/12/2026 (`4336dc138`) |
| `DOC-06` | cauda com aspas soltas (`repo"""`), engolida pelo registro anterior | 12 campos, com `veredito` e `evidência` de volta em colunas próprias |

## Os 23 itens que o CSV escondia — reconciliados em 13/12/2026

A medição de 10/12 comparou **663** registros com os anexos; os 23 registros ilegíveis do CSV nunca entraram
nesse cruzamento. Fechada a integridade do arquivo, os 23 foram conferidos contra o anexo e contra o código.
Dois deles nunca tiveram bloco (`FE-082`, `FE-091` é `####` no anexo 05); os outros 21 têm bloco.

`indice-lacunas-complemento.csv` (criado em 10/12, último commit `2c42db11b`) indexou 22 desses IDs com o
status **do anexo**, antes da medição no código. Ele fica como registro histórico: o status dele é o do anexo,
não o medido. Onde os dois divergem, vale o `indice-lacunas.csv` — e a diferença está medida abaixo.

| ID | Complemento (anexo, 10/12) | CSV canônico | Prova medida no código em 13/12/2026 |
|---|---|---|---|
| `ADM-04` | ORFA | **RESOLVIDO** | `src/routes/config/dev.ts:56` (`/admin/qa/preflight`) e `:64` (`/admin/qa/release-evidences`); `src/routes/config/admin.ts:130` (`/admin/qa/run/:id`); `PreflightPage.tsx:174` navega para `/admin/qa/run/${run.id}` |
| `ADM-07` | ORFA | **RESOLVIDO** | `routes/config/admin.ts:115` monta `AdminAuditPage`; `SidebarReorganized.tsx:408,411` menu "Auditoria de dados → Trilha de auditoria" |
| `ADM-09` | NAO_INICIADA | **RESOLVIDO** | `AdminSegurancaChavesPage.tsx:11,67` monta `FullScopeGrantsPanel`; hook `useFullScopeGrants.ts:47` lê `v_full_scope_grants` |
| `ADM-16` | ORFA | **RESOLVIDO** | `routes/config/admin.ts:106,122` (`/admin/kit-templates` e `/metricas`); `SidebarReorganized.tsx:428,432` no menu |
| `ADM-20` | STUB/MOCK | **RESOLVIDO** | migrations `20261207160000_passkeys_webauthn.sql` e `20261209240000_webauthn_challenges_rls.sql`, edge `webauthn`, `useWebAuthn.ts`; aba em `SecurityDashboardSections.tsx:681,710` |
| `DB-20` | STUB/MOCK | **RESOLVIDO** | `20261203030000_db20_performance_report_real_explain.sql:8,67,87` (EXPLAIN real, `REVOKE`/`GRANT`); `PerformanceReportPanel.tsx:76` chama a RPC, montado em `AdminPerformancePage.tsx:274` |
| `DB-28` | STUB/MOCK | **RESOLVIDO** | `20261207220000_calcular_status_saude_seguranca_db28.sql` deriva o status em vez de fixar `SECURE` |
| `DOC-17` | RESOLVIDO | **ORFA** → **RESOLVIDO** | anexo 04 ("COBERTOS", verificado em 03/12): `MainLayout.tsx:219` monta `QuickQuoteFAB` → `ExpertChatDialog`; `ProductDetail` usa `SmartRecommendations`. O componente do barrel `components/ai` não tem importador, mas as duas funções estão no ar |
| `FE-091` | COMPLETA | **RESOLVIDO** | `OrderFilters.tsx` com popover controlado e "Aplicar" que confirma e fecha; `tests/components/orders/order-filters-apply.test.tsx` |
| `PLB-34` | STUB/MOCK | **RESOLVIDO** | não há mais R$ 50.000 fixo em `src/`; a única menção é comentário em `approvalService.ts:238` |

Os outros 13 (`PLA-T012`, `PLA-T095`, `QA-16`, `PLB-34`, `DOC-54`, `FE-082`, `ADM-05`, `SIC-013`, `SIC-015`,
`DOC-14`, `ADM-12`, `ADM-17`, `DB-27`, `DB-33`) já batiam com o anexo ou com o veredito registrado.

Ajustes feitos no `indice-lacunas.csv` por esta reconciliação: **`DOC-17`** passa de `ORFA` para `RESOLVIDO`
(ele continua órfão como *componente*, mas a funcionalidade está entregue por outras duas superfícies). Os
demais nove ficam como estavam — o CSV já estava medido e o complemento é que estava no status do anexo.

## Tratadas nesta rodada (13)

Cada linha foi conferida no código desta `main`, não só no texto.

| ID | CSV antes → depois | Anexo antes → depois | Prova medida em 10/12/2026 |
|---|---|---|---|
| `PLC-47` | RESOLVIDO → **PARCIAL** | PARCIAL (mantido) | `useTecnicaMutations.ts:23,42,60,79` grava `personalization_techniques` pelo `external-db-bridge`, que responde 403 `CATALOG_READ_ONLY`; `EngravingRegistrationPage.tsx:67` monta `TechniquesManager readOnly={false}`. A tabela local `public.personalization_techniques` existe (`20251214194907_*.sql:5`) e não é usada por mutation nenhuma. |
| `DOC-19` | ORFA → **RESOLVIDO** | COMPLETA → RESOLVIDO | `ProductDetail.tsx:33` (import) e `:393` (render). |
| `DOC-52` | STUB/MOCK → **RESOLVIDO** | RESOLVIDO (mantido) | `routes/config/tools.ts:10` registra `/ajuda`. |
| `FE-121` | RESOLVIDO (mantido) | PARCIAL → RESOLVIDO | `StepComparison.tsx:20,109` monta `ScenarioComparePanel` com `scenarioA`/`scenarioB`; `SimuladorWizard.tsx:17,189` registra o passo `comparison`. |
| `FE-131` | RESOLVIDO (mantido) | COMPLETA → RESOLVIDO | bloco já traz `tsc --noEmit` = 0 e teste de URL navegada. |
| `FE-132` | STUB/MOCK → **RESOLVIDO** | COMPLETA → RESOLVIDO | bloco traz `useCandidatosDaCategoria` e dois arquivos de teste. |
| `ADM-18` | RESOLVIDO → **PARCIAL** | COMPLETA → PARCIAL | `20261207120000_cupom_resgate_atomico.sql` existe no repositório e **não** foi aplicada: sem ela `coupon_redemptions` e `redeem_coupon` não existem em produção. |
| `ADM-19` | RESOLVIDO (mantido) | COMPLETA → RESOLVIDO | `src/lib/system-features.ts` e `src/contexts/SystemFeaturesContext.tsx` existem. |
| `EDG-14` | ORFA → **RESOLVIDO** | RESOLVIDA → RESOLVIDO | `_shared/credentials.ts:554` (`resolveBitrixWebhookBase`); geolocalização em `https://ipwho.is` (`validate-access/index.ts:24`, `get-visitor-info/index.ts:36`). ORFA não se aplica: não é componente de UI. |
| `EDG-37` | ORFA → **PARCIAL** | PARCIAL (mantido) | troca do provedor de geolocalização está aplicada; despublicar as quatro funções depende de release. |
| `DB-14` | PARCIAL (mantido) | RESOLVIDA → PARCIAL | `DROP` do enum pendente = parcial. |
| `DB-21` | PARCIAL (mantido) | RESOLVIDA → PARCIAL | `DROP` das três tabelas legadas pendente = parcial. |
| `QA-54` | PARCIAL (mantido) | RESOLVIDA → PARCIAL | desregistro dos runners pendente = parcial. |

## Medido contra o banco em 13/12/2026 — 1 registro

| ID | CSV antes → depois | Anexo | Prova medida em produção (`cfmzkthhgliqelozlmwu`) |
|---|---|---|---|
| `SIC-022` | PARCIAL → **RESOLVIDO** | RESOLVIDO (já estava) | Ledger com `20261122120000_pa_budget_full_lifecycle`; `public.pa_budget_entries` com 6 linhas; `pa_budget_close_competence` e `pa_budget_reconcile` presentes — o reconciliador confronta o agregado de `pa_budgets` por estado (reservado/comprometido/consumido) contra o livro; `trg_pa_budget_entries_competencia`, `trg_pa_budget_entries_imutavel` e `trg_recalc_pa_budget_states` com `tgenabled = O`. A tabela citada no texto do anexo (`pa_budget_audit`) **não existe**; a trilha auditável é `public.sicoob_budget_audit`, que existe. |

O CSV já trazia o veredito `RESOLVIDO` e a prova de 05/12/2026; o que faltava era a coluna `status`, que continuava `PARCIAL` e por isso contava como pendência na fila.

## Os P1 medidos em 13/12/2026 — 4 status corrigidos e 3 bloqueados por migration

A fila de P1 tinha 23 registros `PARCIAL`. Cada um foi aberto e conferido contra o código da `main` e contra o banco de
produção. Quatro tinham a palavra `RESOLVIDO` escrita **dentro** da coluna `funcionalidade` (resíduo de uma medição
anterior que não chegou à coluna `status` — o mesmo defeito do `SIC-022`) e três estão com o código na `main` e a
migration fora do banco.

### Os 4 que voltaram a `RESOLVIDO`

| ID | CSV antes → depois | Prova medida no código |
|---|---|---|
| `FE-005` | PARCIAL → **RESOLVIDO** | `src/routes/config/admin.ts:26` declara `/admin/cadastros`, com criacao em `:30` e edicao em `:34`; a sidebar aponta em `SidebarReorganized.tsx:293` e abre as abas `?tab=products/suppliers/personalizacao/ramos` em `:296-299`. |
| `FE-010` | PARCIAL → **RESOLVIDO** | `SidebarReorganized.tsx:73` importa `canAccessSicoobPath`/`hasRequiredRole`; o grupo Sicoob declara `allowedRoles` a partir de `:96`; o filtro por rota usa `canAccessSicoobPath` em `:476`; `hasDeclaredAccess` (`:469`) mantém `adminOnly`/`devOnly` só no painel admin, onde é correto. |
| `FE-110` | PARCIAL → **RESOLVIDO** | `src/lib/kit-builder/status.ts` define `draft/ready/shared/archived` (lista canônica do gatilho `trg_validate_kit_status`); `useCustomKitPersistence.ts:146` grava `archived`/`ready`; `useKitShare.ts:68` grava `shared`. |
| `PLC-47` | PARCIAL → **RESOLVIDO** | Banner `catalog-read-only-alert` em `AdminProductFormPage.tsx`; prop `readOnly` em `components/admin/products/ProductFormFullscreen.tsx:34,42` desabilita o salvar (`:211`) e rotula `Somente leitura` (`:198`). |

Nenhum texto foi descartado: a palavra `RESOLVIDO` que estava na coluna errada saiu de `funcionalidade` e o conteúdo
de `o_que_falta` foi anexado à evidência, junto com a medição.

### Os 3 que seguem `PARCIAL` — código na `main`, tabela fora do banco

| ID | PR mergeada | Migration | Medido em produção |
|---|---|---|---|
| `PLB-13`/`SIC-031` | #882 (`7b132cf89`, 11/12) | `20261211080000_plb13_campanha_institucional` | ausente do ledger e `public.sicoob_campaigns` não existe |
| `PLB-23`/`SIC-023` | #885 (`ed5dcbf4d`, 11/12) | `20261211130000_plb23_distribuicao_manual_destino` | ausente do ledger e `public.sicoob_order_item_destinations` não existe |
| `PLB-27` | #880 (`884d96e4b`, 11/12) | `20261210120000_plb27_ocorrencias_de_pedido` | ausente do ledger e `public.sicoob_order_incidents` não existe |

O ledger `supabase_migrations.schema_migrations` tem **248 versões** e nenhuma das três está nele. Ou seja: a tela existe
na `main`, mas qualquer chamada à RPC da feature falha em produção. Elas não viram `RESOLVIDO` enquanto a migration não
estiver aplicada — e é exatamente isso que a **#907** autoriza em `scripts/db/apply-sicoob-migrations.mjs`
(regra 8: migration em produção só com liberação explícita).

Com isso, a fila de P1 `PARCIAL` cai de **23 para 19**. Os 19 que restam estão em homologação (`PLA-T005`, `T018`,
`T024`, `T040`, `T058`, `T088`) ou dependem de PR aberta neste stack (`SIC-026` #915, `SIC-051` #913, `EDG-12` #916,
`PLB-43` #914, `DB-01`/`PLC-24` #907, `PLA-T097` #911).

## Segunda varredura — os 18 itens que diziam "resolvido" sem estar

A varredura anterior achou o defeito por inspeção manual. Agora ele foi procurado pela causa em todo o CSV: qualquer
registro cujo **texto livre** (funcionalidade, o que falta, veredito ou evidência) afirmasse `RESOLVIDO`, `Corrigido:` ou
`já existe` e cuja coluna `status` NÃO fosse resolvida. Deu **18 registros**. Cada um foi aberto e conferido contra o código
da `main` e, quando cabível, contra produção.

### Os 11 que estavam resolvidos de fato

| ID | Antes → depois | Prova medida em 13/12/2026 |
|---|---|---|
| `QA-62` | NAO_INICIADA → **RESOLVIDO** | migrations `20261204120000` e `20261206233000` no repo e **no ledger de produção**; `cron.job` `sicoob-error-monitor` ativo a cada 10 min; `supabase/functions/error-monitor/index.ts:5,27` recusa chamada externa via `requireInternalService`. |
| `ADM-18` | PARCIAL → **RESOLVIDO** | `CouponRedemptionsPanel.tsx:46` exporta o painel e `CouponManager.tsx:207` o monta; `public.redeem_coupon` **em produção** usa `FOR UPDATE` e atualiza `usage_count`. |
| `ADM-30` | PARCIAL → **RESOLVIDO** | nenhum arquivo de `supabase/functions` cita `OPENAI_API_KEY`/`GEMINI_API_KEY`/`ANTHROPIC_API_KEY` fora de `_shared/ai-usage`; 18 módulos importam esse wrapper. |
| `EDG-25` | PARCIAL → **RESOLVIDO** | `quote-followup-reminders/index.ts:94` grava `workspace_notifications`, `:112` chama `enqueue_notification_push` e só em `:130` marca `is_sent`. |
| `DOC-03` | ORFA → **RESOLVIDO** | `ClientDetailPage.tsx:277` tem o botão "Perguntar ao Flow sobre este cliente" que abre `ExpertChatDialog` com `clientId`/`clientName`; teste em `tests/pages/ClientDetailPage.falha-de-consulta.test.tsx`. A tela existe e está ligada — o registro estava órfão por engano. |
| `ADM-32` | STUB/MOCK → **RESOLVIDO** | `src/lib/external-db/catalog-quality.ts` faz varredura paginada **real** (foto, categoria, descrição, SKU duplicado); rota `/admin/qualidade-catalogo` em `routes/config/admin.ts:42`, menu em `SidebarReorganized.tsx:304` e matriz RBAC em `:162` (role `admin`, `mfaAal2`). |
| `DOC-59` | PARCIAL → **RESOLVIDO** | `ClientsPage.tsx:294-299` importa `exportToExcel` + `buildClientExportRows` e exporta o recorte filtrado/ordenado; botão em `:398`. |

### O gate de RLS que é verde só de aparência (`PLA-T024`)

O job `seller-quote-rls-test` existe (`security-compliance.yml:90`) e parece fechar a lacuna, mas ele só roda em
`workflow_dispatch` na `main` — em push ele é **pulado**. Disparei o workflow nesta auditoria (run `48970709176`):
falhou no primeiro passo com `Configuração obrigatória do destino E2E ausente`, porque `E2E_SUPABASE_URL`,
`E2E_SUPABASE_PROJECT_ID`, `E2E_SUPABASE_PUBLISHABLE_KEY`, `E2E_SUPABASE_SERVICE_ROLE_KEY` e a var
`E2E_ALLOWED_PROJECT_ID` estão **vazios**. Ou seja: a matriz negativa de RLS de `sicoob_orders`
(`scripts/test-rls-compliance.mjs:71-158`) nunca rodou contra homologação. O registro continua `PARCIAL` — e a correção
é configuração de segredo, não código.

### Os 7 que seguem com pendência real

`SIC-054` (exige a regra de negócio de quando um orçamento é PA — decisão), `DB-29` (onda de remoção de `admin`/`manager`),
`SIC-052` (trilha de exclusão de itens), `QA-54` (runner `vps-runner-GGYUs4ONWUmSZ` segue **online** no repositório),
`PLA-X05`, `DOC-44`, `DB-14`, `DB-21`, `SIC-006`, `QA-55` — todos com falta nomeada e artefato incompleto.

Depois desta passagem: `RESOLVIDO` **237 → 248**, `PARCIAL` **201 → 193**, fila P1 `PARCIAL` **23 → 19**.

## Histórico preservado (148)

Status canônico à esquerda; à direita, o que o texto do anexo ainda diz. Nenhuma linha aqui é pendência nova:
a coluna de data mostra que o bloco não recebeu atualização depois de 22/11/2026, data do veredito do CSV.

| ID | Anexo | Status no CSV (canonico) | Texto do anexo (11/10/2026) | Data mais recente no bloco |
|---|---|---|---|---|
| `PLB-04` | 02-plano-original-benchmark.md | RESOLVIDO | STUB/MOCK | - |
| `PLB-29` | 02-plano-original-benchmark.md | RESOLVIDO | NAO_INICIADA | - |
| `PLB-31` | 02-plano-original-benchmark.md | RESOLVIDO | STUB/MOCK | - |
| `PLB-32` | 02-plano-original-benchmark.md | RESOLVIDO | NAO_INICIADA | - |
| `PLB-33` | 02-plano-original-benchmark.md | RESOLVIDO | ORFA | - |
| `PLB-49` | 02-plano-original-benchmark.md | RESOLVIDO | STUB/MOCK | - |
| `PLC-02` | 03-planos-melhorias-correcoes.md | RESOLVIDO | NAO_INICIADA | - |
| `PLC-03` | 03-planos-melhorias-correcoes.md | RESOLVIDO | NAO_INICIADA | - |
| `PLC-29` | 03-planos-melhorias-correcoes.md | RESOLVIDO | PARCIAL | - |
| `PLC-34` | 03-planos-melhorias-correcoes.md | BLOQUEADA_EXTERNA | STUB/MOCK (código pronto, mas inerte por falta de DSN no build; depend | - |
| `PLC-35` | 03-planos-melhorias-correcoes.md | RESOLVIDO | NAO_INICIADA | 2026-10-08 |
| `PLC-38` | 03-planos-melhorias-correcoes.md | RESOLVIDO | PARCIAL | 2026-10-02 |
| `PLC-39` | 03-planos-melhorias-correcoes.md | RESOLVIDO | PARCIAL | 2026-10-02 |
| `PLC-48` | 03-planos-melhorias-correcoes.md | RESOLVIDO | STUB/MOCK | - |
| `PLC-49` | 03-planos-melhorias-correcoes.md | RESOLVIDO | ORFA | 2026-09-14 |
| `DOC-01` | 04-docs-funcionais.md | RESOLVIDO | ORFA | - |
| `DOC-02` | 04-docs-funcionais.md | RESOLVIDO | STUB/MOCK | - |
| `DOC-08` | 04-docs-funcionais.md | RESOLVIDO | STUB/MOCK | - |
| `DOC-11` | 04-docs-funcionais.md | ORFA | COMPLETA — `ExportDossierButton` está montado no cabeçalho do BI (`Bus | - |
| `DOC-13` | 04-docs-funcionais.md | RESOLVIDO | STUB/MOCK | - |
| `DOC-16` | 04-docs-funcionais.md | RESOLVIDO | ORFA | - |
| `DOC-20` | 04-docs-funcionais.md | RESOLVIDO | STUB/MOCK | - |
| `DOC-21` | 04-docs-funcionais.md | RESOLVIDO | ORFA | - |
| `DOC-27` | 04-docs-funcionais.md | RESOLVIDO | STUB/MOCK | - |
| `DOC-28` | 04-docs-funcionais.md | RESOLVIDO | STUB/MOCK | - |
| `DOC-29` | 04-docs-funcionais.md | RESOLVIDO | ORFA (agendamento remoto não verificável: MCP 401) | - |
| `DOC-30` | 04-docs-funcionais.md | RESOLVIDO | STUB/MOCK | - |
| `DOC-34` | 04-docs-funcionais.md | RESOLVIDO | STUB/MOCK | - |
| `DOC-37` | 04-docs-funcionais.md | RESOLVIDO | STUB/MOCK | - |
| `FE-001` | 05-frontend-nucleo.md | RESOLVIDO | PARCIAL | - |
| `FE-002` | 05-frontend-nucleo.md | COMPLETA | PARCIAL | - |
| `FE-003` | 05-frontend-nucleo.md | RESOLVIDO | PARCIAL | - |
| `FE-004` | 05-frontend-nucleo.md | RESOLVIDO | ORFA | - |
| `FE-005` | 05-frontend-nucleo.md | RESOLVIDO | ORFA | - |
| `FE-006` | 05-frontend-nucleo.md | RESOLVIDO | ORFA | - |
| `FE-007` | 05-frontend-nucleo.md | RESOLVIDO | PARCIAL — destinos do ⌘K religados; ações mortas removidas. | - |
| `FE-008` | 05-frontend-nucleo.md | NAO_INICIADA | COMPLETA — `/ajuda` serve `HelpCenterPage` (`src/routes/config/tools.t | - |
| `FE-010` | 05-frontend-nucleo.md | RESOLVIDO | PARCIAL | - |
| `FE-011` | 05-frontend-nucleo.md | RESOLVIDO | PARCIAL | - |
| `FE-012` | 05-frontend-nucleo.md | RESOLVIDO | COMPLETA — `getDefaultRouteByRole("supervisor")` devolve `/admin/usuar | - |
| `FE-013` | 05-frontend-nucleo.md | NAO_INICIADA | COMPLETA — página `/perfil` com nome, telefone, foto e senha (PR #523) | - |
| `FE-015` | 05-frontend-nucleo.md | RESOLVIDO | PARCIAL | - |
| `FE-016` | 05-frontend-nucleo.md | RESOLVIDO | ORFA | - |
| `FE-020` | 05-frontend-nucleo.md | RESOLVIDO | PARCIAL | - |
| `FE-021` | 05-frontend-nucleo.md | RESOLVIDO | COMPLETA — nome do chip vem de `useExternalCategoriesQuery` via `resol | - |
| `FE-030` | 05-frontend-nucleo.md | RESOLVIDO | COMPLETA — o hook e `IntelligenceBadges` não chamam mais `generateMock | - |
| `FE-041` | 05-frontend-nucleo.md | RESOLVIDO | PARCIAL | - |
| `FE-042` | 05-frontend-nucleo.md | RESOLVIDO | COMPLETA — `VisualSearchButton` já é montado em `GlobalSearchPaletteVi | - |
| `FE-043` | 05-frontend-nucleo.md | RESOLVIDO | STUB/MOCK | - |
| `FE-050` | 05-frontend-nucleo.md | RESOLVIDO | ORFA | - |
| `FE-060` | 05-frontend-nucleo.md | RESOLVIDO | PARCIAL | - |
| `FE-081` | 05-frontend-nucleo.md | RESOLVIDO | COMPLETA — limite vem de `seller_discount_limits` via `useSellerDiscou | - |
| `FE-085` | 05-frontend-nucleo.md | RESOLVIDO | COMPLETA — `onClick` chama `setActiveItemIndex(index)`, abrindo o item | - |
| `FE-086` | 05-frontend-nucleo.md | RESOLVIDO | STUB/MOCK | - |
| `FE-087` | 05-frontend-nucleo.md | RESOLVIDO | PARCIAL | - |
| `FE-090` | 05-frontend-nucleo.md | RESOLVIDO | COMPLETA — `FinancialPanel.tsx` deixou de exibir margem inventada e pa | - |
| `FE-092` | 05-frontend-nucleo.md | RESOLVIDO | ORFA | - |
| `FE-097` | 05-frontend-nucleo.md | RESOLVIDO | ORFA | - |
| `FE-100` | 05-frontend-nucleo.md | RESOLVIDO | COMPLETA — KPIs vindos de `useClientsPortfolioKpis` com "—" quando nao | - |
| `FE-110` | 05-frontend-nucleo.md | RESOLVIDO | COMPLETA — `customKitStatus` grava `ready`/`draft` (`lib/kit-builder/c | - |
| `FE-111` | 05-frontend-nucleo.md | RESOLVIDO | STUB/MOCK | - |
| `FE-120` | 05-frontend-nucleo.md | RESOLVIDO | STUB/MOCK | - |
| `FE-140` | 05-frontend-nucleo.md | RESOLVIDO | STUB/MOCK | - |
| `FE-141` | 05-frontend-nucleo.md | RESOLVIDO | ORFA | - |
| `FE-142` | 05-frontend-nucleo.md | RESOLVIDO | STUB/MOCK | - |
| `FE-143` | 05-frontend-nucleo.md | RESOLVIDO | ORFA | - |
| `FE-150` | 05-frontend-nucleo.md | NAO_INICIADA | PARCIAL — Web Push concluído: o handler `push` do SW agora lê o JSON d | - |
| `FE-160` | 05-frontend-nucleo.md | RESOLVIDO | COMPLETA — a decisão de provedor já foi tomada e implementada: **SSO S | - |
| `FE-161` | 05-frontend-nucleo.md | RESOLVIDO | PARCIAL — bloqueio real medido em produção. `select to_regclass('publi | - |
| `FE-170` | 05-frontend-nucleo.md | RESOLVIDO | PARCIAL | - |
| `FE-171` | 05-frontend-nucleo.md | RESOLVIDO | STUB/MOCK | - |
| `FE-191` | 05-frontend-nucleo.md | RESOLVIDO | STUB/MOCK | - |
| `FE-192` | 05-frontend-nucleo.md | NAO_INICIADA | COMPLETA — botão "Exportar Excel" em `ClientsPage.tsx` usa `exportToEx | - |
| `ADM-01` | 06-frontend-admin-bi-ia.md | RESOLVIDO | ORFA | - |
| `ADM-03` | 06-frontend-admin-bi-ia.md | RESOLVIDO | ORFA | - |
| `ADM-06` | 06-frontend-admin-bi-ia.md | RESOLVIDO | ORFA | - |
| `ADM-08` | 06-frontend-admin-bi-ia.md | RESOLVIDO | STUB/MOCK | - |
| `ADM-10` | 06-frontend-admin-bi-ia.md | RESOLVIDO | ORFA | - |
| `ADM-11` | 06-frontend-admin-bi-ia.md | RESOLVIDO | ORFA | - |
| `ADM-14` | 06-frontend-admin-bi-ia.md | RESOLVIDO | PARCIAL | - |
| `ADM-15` | 06-frontend-admin-bi-ia.md | RESOLVIDO | COMPLETA | - |
| `ADM-21` | 06-frontend-admin-bi-ia.md | RESOLVIDO | ORFA | - |
| `ADM-26` | 06-frontend-admin-bi-ia.md | RESOLVIDO | ORFA | - |
| `ADM-27` | 06-frontend-admin-bi-ia.md | RESOLVIDO | ORFA | - |
| `ADM-29` | 06-frontend-admin-bi-ia.md | RESOLVIDO | STUB/MOCK | - |
| `ADM-30` | 06-frontend-admin-bi-ia.md | PARCIAL | COMPLETA | - |
| `ADM-31` | 06-frontend-admin-bi-ia.md | RESOLVIDO | STUB/MOCK | - |
| `ADM-34` | 06-frontend-admin-bi-ia.md | RESOLVIDO | PARCIAL — o "fictício como real" acabou; falta só a categoria real. `u | - |
| `ADM-35` | 06-frontend-admin-bi-ia.md | RESOLVIDO | BLOQUEADA_EXTERNA (a parte que dava para resolver foi resolvida) | - |
| `ADM-36` | 06-frontend-admin-bi-ia.md | RESOLVIDO | ORFA | - |
| `ADM-37` | 06-frontend-admin-bi-ia.md | RESOLVIDO | PARCIAL | - |
| `ADM-38` | 06-frontend-admin-bi-ia.md | RESOLVIDO | COMPLETA | - |
| `ADM-40` | 06-frontend-admin-bi-ia.md | RESOLVIDO | PARCIAL | - |
| `ADM-41` | 06-frontend-admin-bi-ia.md | RESOLVIDO | STUB/MOCK | - |
| `ADM-43` | 06-frontend-admin-bi-ia.md | RESOLVIDO | STUB/MOCK | - |
| `ADM-45` | 06-frontend-admin-bi-ia.md | RESOLVIDO | ORFA | - |
| `ADM-46` | 06-frontend-admin-bi-ia.md | NAO_INICIADA | PARCIAL | - |
| `ADM-47` | 06-frontend-admin-bi-ia.md | RESOLVIDO | STUB/MOCK | - |
| `ADM-48` | 06-frontend-admin-bi-ia.md | PARCIAL | COMPLETA | - |
| `ADM-49` | 06-frontend-admin-bi-ia.md | RESOLVIDO | ORFA | - |
| `ADM-50` | 06-frontend-admin-bi-ia.md | RESOLVIDO | ORFA | - |
| `ADM-51` | 06-frontend-admin-bi-ia.md | RESOLVIDO | COMPLETA | - |
| `ADM-57` | 06-frontend-admin-bi-ia.md | RESOLVIDO | COMPLETA | 2026-10-08 |
| `EDG-02` | 07-edge-functions-integracoes.md | RESOLVIDO | STUB/MOCK | - |
| `EDG-03` | 07-edge-functions-integracoes.md | RESOLVIDO | PARCIAL | - |
| `EDG-05` | 07-edge-functions-integracoes.md | RESOLVIDO | PARCIAL | - |
| `EDG-06` | 07-edge-functions-integracoes.md | PARCIAL | COMPLETA — verificado em 30/11 contra `main`. `grep -rn "Deno.env.get( | - |
| `EDG-09` | 07-edge-functions-integracoes.md | RESOLVIDO | COMPLETA — as três funções ativas expõem o snapshot. | - |
| `EDG-11` | 07-edge-functions-integracoes.md | RESOLVIDO | COMPLETA — despublicada logicamente: `QUOTE_SYNC_DISABLED = true` faz  | - |
| `EDG-15` | 07-edge-functions-integracoes.md | RESOLVIDO | COMPLETA — trigger e cron leem `webhook_dispatcher_secret` do Vault (` | - |
| `EDG-16` | 07-edge-functions-integracoes.md | RESOLVIDO | COMPLETA — `resolverSegredoDeAssinatura` (`webhook-dispatcher/index.ts | - |
| `EDG-20` | 07-edge-functions-integracoes.md | RESOLVIDO | STUB/MOCK | - |
| `EDG-22` | 07-edge-functions-integracoes.md | RESOLVIDO | STUB/MOCK | - |
| `EDG-24` | 07-edge-functions-integracoes.md | PARCIAL | ORFA | - |
| `EDG-26` | 07-edge-functions-integracoes.md | RESOLVIDO | STUB/MOCK | - |
| `EDG-31` | 07-edge-functions-integracoes.md | ORFA | RESOLVIDA (07/12/2026) — a premissa da ficha estava vencida. `grep -rn | - |
| `EDG-32` | 07-edge-functions-integracoes.md | RESOLVIDO | PARCIAL — a brecha de segurança **não existe mais no código**; resta s | - |
| `EDG-41` | 07-edge-functions-integracoes.md | RESOLVIDO | COMPLETA — as 13 têm veredito escrito. 7 rodam: `send-scheduled-report | - |
| `EDG-45` | 07-edge-functions-integracoes.md | RESOLVIDO | ORFA | - |
| `EDG-46` | 07-edge-functions-integracoes.md | RESOLVIDO | STUB/MOCK | - |
| `EDG-47` | 07-edge-functions-integracoes.md | RESOLVIDO | STUB/MOCK | - |
| `DB-05` | 08-banco-migrations.md | RESOLVIDO | ORFA | - |
| `DB-06` | 08-banco-migrations.md | RESOLVIDO | ORFA | - |
| `DB-09` | 08-banco-migrations.md | RESOLVIDO | ORFA | - |
| `DB-19` | 08-banco-migrations.md | RESOLVIDO | PARCIAL | - |
| `DB-30` | 08-banco-migrations.md | RESOLVIDO | STUB/MOCK | - |
| `DB-40` | 08-banco-migrations.md | RESOLVIDO | PARCIAL | - |
| `QA-02` | 10-testes-ci-infra.md | RESOLVIDO | STUB/MOCK | - |
| `QA-03` | 10-testes-ci-infra.md | RESOLVIDO | STUB/MOCK | - |
| `QA-09` | 10-testes-ci-infra.md | RESOLVIDO | ORFA | - |
| `QA-11` | 10-testes-ci-infra.md | RESOLVIDO | PARCIAL | - |
| `QA-12` | 10-testes-ci-infra.md | RESOLVIDO | ORFA | - |
| `QA-13` | 10-testes-ci-infra.md | RESOLVIDO | NAO_INICIADA | - |
| `QA-14` | 10-testes-ci-infra.md | RESOLVIDO | NAO_INICIADA | - |
| `QA-15` | 10-testes-ci-infra.md | RESOLVIDO | NAO_INICIADA | - |
| `QA-18` | 10-testes-ci-infra.md | RESOLVIDO | STUB/MOCK | - |
| `QA-21` | 10-testes-ci-infra.md | RESOLVIDO | ORFA | - |
| `QA-31` | 10-testes-ci-infra.md | RESOLVIDO | BLOQUEADA_EXTERNA | - |
| `QA-32` | 10-testes-ci-infra.md | RESOLVIDO | STUB/MOCK | - |
| `QA-33` | 10-testes-ci-infra.md | RESOLVIDO | NAO_INICIADA | - |
| `QA-38` | 10-testes-ci-infra.md | RESOLVIDO | PARCIAL | 2026-10-08 |
| `QA-40` | 10-testes-ci-infra.md | RESOLVIDO | NAO_INICIADA | - |
| `QA-44` | 10-testes-ci-infra.md | RESOLVIDO | PARCIAL | 2026-10-08 |
| `QA-51` | 10-testes-ci-infra.md | RESOLVIDO | ORFA | - |
| `QA-56` | 10-testes-ci-infra.md | RESOLVIDO | NAO_INICIADA | - |
| `QA-57` | 10-testes-ci-infra.md | RESOLVIDO | BLOQUEADA_EXTERNA | - |
| `QA-62` | 10-testes-ci-infra.md | RESOLVIDO | NAO_INICIADA | 2026-10-08 |
| `QA-63` | 10-testes-ci-infra.md | RESOLVIDO | ORFA | - |

## IDs que existem no anexo e não têm linha no CSV (22)

Estes não entram na contagem de pendência do CSV. Nenhum foi removido: o texto e a evidência continuam no anexo.

Eles foram indexados em `indice-lacunas-complemento.csv` (mesmas 12 colunas de `indice-lacunas.csv`,
22 registros, `grupo` = seção `## Itens` do anexo porque os blocos não declaram grupo próprio). O
`indice-lacunas.csv` fica intacto: ele é o snapshot da auditoria de 11/10/2026 e inflá-lo quebraria a
reprodução de `docs/execucao/auditoria-planejamento-2026-10-13/reproducao/sicoob_relatorio_20261013.py`, que
assere `len(originais)==682`. Para contar pendência total do projeto, some os dois arquivos.

| ID | Anexo | Texto do anexo |
|---|---|---|
| `PLB-34` | 02-plano-original-benchmark.md | STUB/MOCK |
| `DOC-06` | 04-docs-funcionais.md | BLOQUEADA_EXTERNA (requer acesso administrativo ao projeto ` |
| `DOC-14` | 04-docs-funcionais.md | PARCIAL |
| `DOC-17` | 04-docs-funcionais.md | RESOLVIDO |
| `DOC-54` | 04-docs-funcionais.md | DOC_DIVERGENTE |
| `FE-082` | 05-frontend-nucleo.md | RESOLVIDO |
| `FE-091` | 05-frontend-nucleo.md | COMPLETA — popover controlado; "Aplicar" confirma e fecha (` |
| `ADM-04` | 06-frontend-admin-bi-ia.md | ORFA |
| `ADM-05` | 06-frontend-admin-bi-ia.md | PARCIAL |
| `ADM-07` | 06-frontend-admin-bi-ia.md | ORFA |
| `ADM-09` | 06-frontend-admin-bi-ia.md | NAO_INICIADA |
| `ADM-12` | 06-frontend-admin-bi-ia.md | RESOLVIDO |
| `ADM-16` | 06-frontend-admin-bi-ia.md | ORFA |
| `ADM-17` | 06-frontend-admin-bi-ia.md | COMPLETA |
| `ADM-20` | 06-frontend-admin-bi-ia.md | STUB/MOCK |
| `DB-20` | 08-banco-migrations.md | STUB/MOCK |
| `DB-27` | 08-banco-migrations.md | PARCIAL |
| `DB-28` | 08-banco-migrations.md | STUB/MOCK |
| `DB-33` | 08-banco-migrations.md | RESOLVIDO |
| `SIC-013` | 09-fluxos-sicoob.md | PARCIAL |
| `SIC-015` | 09-fluxos-sicoob.md | NAO_INICIADA |
| `QA-16` | 10-testes-ci-infra.md | BLOQUEADA_EXTERNA |

## Regra de leitura

**CSV para status, anexo para raciocínio.** Se um bloco do anexo contradisser o CSV e a data do bloco for
anterior a 23/11/2026, o CSV vale.
