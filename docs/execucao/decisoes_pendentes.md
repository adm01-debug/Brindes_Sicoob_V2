# Decisões pendentes — reconciliação Sicoob (atualizado em 24/12/2026)

> **PLC-55.** Até 22/09/2026 esta página era um depósito: 14 assuntos, nenhum com
> responsável nem data, e o cabeçalho não dizia quem precisava decidir o quê. Nada
> andava porque nada era cobrável. Agora cada item tem **dono**, **prazo** e
> **estado**. Revise o prazo vencido toda segunda — um item sem prazo é um item
> que não existe.

## Painel — quem decide o quê

| Dono | Papel | Itens |
|---|---|---|
| **Dono do negócio** | Decide escopo, remove dado, aprova custo | 8 |
| **Engenharia (agente)** | Executa, mede, aplica migration | 4, 5, 7, 10, 11, 13 |
| **Acesso administrativo** | Precisa de credencial que a sessão não tem | 2, 3, 12 |

Nenhum item aberto exige decisão de negócio: o único que pede o dono é a **8**
(apagar tabela e bucket com zero linha), e mesmo ela está esperando a data, não a
resposta.

## Itens abertos

| # | Assunto | Dono | Prazo | Estado |
|---|---|---|---|---|
| 2 | RPCs `check_rls_enabled`/`get_enum_values` | Acesso administrativo | 31/01/2027 | Migration escrita, não aplicada |
| 3 | `set_config` em `mcp-keys-revoke` — publicação remota | Acesso administrativo | 31/01/2027 | Código pronto |
| 4 | `error_logs` → `telemetry_events` — entrega real no Sentry | Engenharia | 31/01/2027 | Código pronto, config remota não conferida |
| 5 | `sicoob_budgets` → homologação de verba por período | Engenharia | 28/02/2027 | Referência corrigida |
| 7 | `roles`, `user_2fa_settings`, `personalization_techniques` | Engenharia | 28/02/2027 | Sem mudança desde 16/09 |
| 8 | DROP de `pontos_atendimento`/`singulares`/`pa_singularidades`, `blog_posts`, buckets órfãos | Dono do negócio | 31/03/2027 | Painel de conferência pronto |
| 10 | Views de auditoria → tela (`AuditEvidenceDashboard`) | Engenharia | 31/01/2027 | Tela existe, migration não aplicada |
| 11 | Rastreabilidade histórica de commits por PR | Engenharia | 28/02/2027 | Ver `branch-protection-sentinel` |
| 12 | Aplicar `create_quote_version_atomic` no banco de construção | Acesso administrativo | 31/01/2027 | Pacote pronto |
| 13 | Novas referências encontradas por AST | Engenharia | 28/02/2027 | Inventariado |

## Itens fechados nesta revisão (24/12/2026)

| # | Assunto | Por quê fechou |
|---|---|---|
| 1 | Sync com Bitrix24 | Resolvido em 21/12/2026 pela PLC-42 (CRM nativo). Texto preservado abaixo como registro. |
| 6 | `whitelabel-comparison.ts` é código morto? | **Não é.** Tem importador real: `src/components/compare/ExportComparisonButton.tsx:11`. Saiu da lista de candidatos a remoção. |
| 9 | "Magic Up" — terminar ou remover? | **Já foi terminado** — por outro agente, sem que esta página soubesse. `src/pages/MagicUp.tsx` + 21 componentes em `src/components/magic-up/` + 4 hooks (`useMagicUp*`) + página pública de compartilhamento (`MagicUpPublicSharePage.tsx`) + 4 tabelas (`magic_up_campaigns`, `magic_up_generations`, `magic_up_comments`, `magic_up_reactions`, `magic_up_public_shares`). |
| 14 | Cupom na alçada do carrinho | Decidido em 09/12/2026 e implementado. Texto preservado abaixo. |

---

O projeto está em construção. Há escolhas de produto, implementação pendente e
dependências de acesso administrativo; não são todas decisões de arquitetura.
O [relatório de execução](correcoes-reconciliacao-20260922.md) distingue correções
locais testadas, aplicação remota e aceite funcional ainda abertos.

## 1. `bitrix_clients`/`bitrix_deals`/`bitrix_sync_logs` — a sync com Bitrix24 ainda é ativa?

> **RESOLVIDA em 21/12/2026 (PLC-42):** a sync foi abandonada. As 3 tabelas (0 linhas em produção,
> medido em 21/12/2026) foram dropadas pela migration `20261221120000_plc42_crm_nativo_substitui_bitrix24.sql`,
> as edge functions de Bitrix foram removidas do repositório e o CRM passou a ser nativo
> (`crm_companies`, `crm_deals`, `seller_crm_map`). Ver `docs/adr/0011-crm-nativo-substitui-bitrix24.md`.
> Texto original preservado abaixo como registro histórico.

**Pergunta:** a integração `bitrix-sync` (edge function, webhook real com Bitrix24) ainda é usada? Se sim, ela precisa de tabelas de sync-cache próprias — mas **não** deve ressuscitar `bitrix_clients` como fonte de cliente do resto do app, porque 2 migrations (`20260213151101`, `20260301143055`) já documentam a migração pra `companies`/CRM externo.
**Se "sim, ainda ativa":** desenhar as 3 tabelas do zero (RLS correta, não o `USING(true)` original) e corrigir `QuotesKanbanPage.tsx`/`personalization_simulations` pra não depender delas como cliente genérico.
**Se "não, abandonada":** remover a edge function `bitrix-sync` e o código morto associado; fechar como código morto.
**Evidência:** `docs/execucao/evidencias/auditoria_tripla_20260917.md` §3.

## 2. RPCs `check_rls_enabled`/`get_enum_values` — implementadas localmente
Helpers restritos ao servidor na migration `20260922151000`; health-check exige
dev e não aprova resultado com erro/RLS desligado. Simulações SQL e testes passaram.
**Pendente:** aplicar a migration e publicar/testar a função no banco de construção.

## 3. `set_config` em `mcp-keys-revoke` — chamada morta removida
Uma RPC separada com `SET LOCAL` não propaga o ator para a transação de UPDATE.
Foi preservado o registro explícito de ator em `writeAuditEntry`. **Pendente:**
publicação remota e eventual garantia atômica entre revogação e trilha.

## 4. `error_logs` — substituída por telemetria existente
`error-reporter` agora grava em `telemetry_events`, mantém Sentry e remove tokens
de query/fragmento da URL enviada. Teste de envio passou. **Pendente:** verificar
entrega real e configuração remota de Sentry; nenhuma configuração foi presumida.

## 5. `sicoob_budgets` — referência corrigida em trabalho anterior
A base desta execução já usa `cooperativa_budgets`/`pa_budgets`, sem criar tabela
homônima. **Pendente:** homologação de verba por período; ausência no verificador
de nomes não comprova as regras financeiras.

## 6. `companies` (`whitelabel-comparison.ts`)

> **FECHADO em 24/12/2026.** Não é código morto: `ExportComparisonButton.tsx:11` o importa.

**Pergunta:** o módulo de white-label é código morto de verdade (zero importadores hoje) — remover, ou é feature planejada pra reativar? Se reativar, precisa da mesma correção de client da tabela `products`.

## 7. `roles`, `user_2fa_settings`, `personalization_techniques` — sem mudança desde 16/09/2026
Decisões de arquitetura já registradas na Etapa 26 original (`docs/execucao/evidencias/sicoob_referencias_runtime_20260916.md`), continuam pendentes.

## 8. Candidatos a remoção (baixo risco, mas ainda é decisão de alguém aprovar)
- Família `pontos_atendimento`/`singulares`/`pa_singularidades` (0 linhas, nome quase-duplicado de `postos_atendimento`/`cooperativas`, que são as usadas). Em 09/12/2026 ganhou o painel de leitura `/admin/estrutura-legada` (RPC `reconciliar_estrutura_legada`, migration `20261209220000`) que mostra linhas, dependentes e divergências; o DROP segue pendente do dono, com backup `_backup_<tabela>_AAAAMMDD` antes.
- `blog_posts` (0 linhas, zero rota)
- Buckets `order-documents`, `component-media` (0 objetos armazenados)
- **Evidência:** `docs/execucao/evidencias/etapa22_pontos_atendimento_20260917.md`, `etapa23_blog_posts_20260917.md`, `etapa28_buckets_orfaos_20260917.md`

## 9. "Magic Up" colaborativo — terminar ou remover?

> **FECHADO em 24/12/2026.** Já implementado por outro agente — ver tabela acima.

3 tabelas (comentários, compartilhamento público, reações) com schema pronto, UI nunca iniciada. **Evidência:** `docs/execucao/evidencias/etapa24_magic_up_20260917.md`

## 10. Views de auditoria prontas pra virar tela
`sicoob_budget_audit` e `v_full_scope_grants` têm proposta de UI para
`AuditEvidenceDashboard.tsx`. A view de concessões falhou na leitura real por
depender de `auth.users`; a migration `20260922150000` corrige a dependência e o
join com profiles, com simulação RLS. Aplicação remota e aceite da tela pendem.

## 11. Rastreabilidade dos commits e regras de branch
A cobertura de commits históricos por PR precisa ser reconciliada. A auditoria
de 22/09 identificou bypass administrativo e ausência de checks obrigatórios.
O lote atual será enviado por branch/PR próprio; isso não revisa retroativamente
DDL anterior nem comprova que os checks foram executados.

## 12. Aplicação no banco de construção da RPC `create_quote_version_atomic`
Pacote existente: `docs/execucao/evidencias/pacote_aplicacao_quote_versioning_20260920.md`.
A RPC não apareceu na API de 22/09. Nesta sessão falta acesso administrativo ao
projeto para validar dependências, simular/aplicar e conferir ledger. Chave da
Data API não substitui esse acesso. A aplicação não foi executada nem certificada.

## 13. Novas referências encontradas por AST
O relatório de execução lista grupos/componentes/locais de personalização,
`user_passkeys`, `color_nuances` e dois usos de `products` em mockups. Não basta
criar tabelas vazias para aprovar o verificador: autenticação exige validação
no servidor, e mockups precisam preservar as referências externas sem violar FKs.

## 14. O cupom entra na conta da alçada de aprovação do carrinho? — DECIDIDO (09/12/2026): mede com desconto
**Decisão do dono:** a barra de alçada do carrinho mede o total **com desconto** (`subtotal − cupom`).
**Por quê é coerente:** o servidor já compara `NEW.total` com a alçada
(`20261205180000_sic026_alcada_do_pa_na_transicao_do_orcamento.sql`) e `quoteHelpers.ts` calcula
`total = subtotal − discountAmount + frete`; a tela agora promete o mesmo que a aprovação aplica.
**Implementado:** `CartHeaderButton.tsx` passa `appliedCoupon.discountAmount` a
`CartApprovalThresholdNotice` (prop `discountAmount`); teste em
`tests/components/cart/cart-approval-threshold-notice.test.tsx`.
**Origem:** a branch `claude/feat-adm18-historico-de-cupom-261205-1537` (PR #701, fechada) já mudava o
antigo `MiniCart` para medir `subtotal − desconto`; esta era a única regra dela que faltava.
