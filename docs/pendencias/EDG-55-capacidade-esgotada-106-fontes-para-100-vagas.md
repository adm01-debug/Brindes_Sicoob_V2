# EDG-55 — Capacidade esgotada: teto de funções do plano Supabase batido

- Origem: Governança (documentação, segredos, capacidade) (Edge Functions e integrações)
- Status auditoria: AUDITADA (14/12/2026) | Prioridade: P1 | Esforco: P
- Impacto no negocio: 8 funcionalidades reais ficam fora do ar (passkey, Magic Up share público, canvas
  Workflows IA, monitor de erros agendado, roteador de webhooks de entrada, reenvio Bitrix de orçamento
  com falha, bloqueio de IP no login do DOC-05 e vigia de bloqueios de QA). **4 já têm caminho de custo
  zero preparado** (reciclagem de vaga); as outras 4 dependem de upgrade de plano.

## Estado real conferido (09/12/2026)

NAO IMPLEMENTADO. Medido em produção, 5 runs de `deploy-sicoob-functions.yml` hoje (07:05, 13:30, 17:36,
18:14, 18:28), todos `failure` na mesma causa:

```
unexpected create function status 402: {"message":"Max number of functions reached for project",
"error":{"code":"entitlement_required","feature":"function.max_count",
"upgrade_url":"https://supabase.com/dashboard/org/nvitzmpgluwjntwgcwcg/billing"}}
```

Falham ao **criar** (não ao atualizar) exatamente 4 funções da allowlist, todas com uso real:

- `webauthn` — servidor de passkey; `src/components/security/PasskeyManager.tsx` (montado em
  `SecurityDashboardSections.tsx`) chama via `useWebAuthn.ts:79`. A doc `ADM-20` dizia "manter desligado";
  está desatualizada — a implementação real chegou (PLC-48/DOC-13/FE-161) e só falta a vaga.
- `magic-up-public-share` — `magicUpPublicShareService.ts` / `useMagicUpCollaboration.ts`.
- `ai-workflow-step` — canvas "Workflows IA" (ADM-31), `src/services/AiWorkflowRunner.ts:67`; o botão
  "Ativar" roda a versão antiga porque a edge nunca foi criada.
- `error-monitor` — chamada por `dispatch_error_monitor()` (migration `20261206233000`) a cada 10 minutos
  desde 06/12/2026; o `net.http_post` aponta para um endpoint que não existe em produção.

As outras ~98 funções da allowlist são **atualizações** (já ACTIVE) e publicam normalmente a cada run —
não é um problema de código ou de CI, é o teto de função do plano Supabase atual.

## O que falta (auditoria)

Uma das duas, só o dono decide (custo/arquitetura):

1. **Upgrade do plano** na URL acima — libera vaga sem tocar em nada que já está no ar.
2. **Despublicar função ACTIVE comprovadamente obsoleta** para abrir espaço — exige certeza byte a byte
   de que nada a invoca (produto, cron, outra edge) antes de remover; não auditado ainda nesta pendência.

## Auditoria de vagas — CONCLUÍDA em 14/12/2026

A opção 2 acima exigia "certeza byte a byte de que nada a invoca ... não auditado ainda nesta pendência".
A auditoria foi executada sobre as 100 funções ACTIVE de produção (`cfmzkthhgliqelozlmwu`).

**Método.** Para cada slug ACTIVE, varredura de invocação real — `.invoke('slug')`, `/functions/v1/slug` e
slug literal em posição de chamada — em `src/`, `supabase/functions/` (exceto o próprio diretório),
`supabase/migrations/` (cron, dispatch, `net.http_post`), `.github/workflows/`, `scripts/` e `e2e/`.
Menção em documentação, allowlist de CI e `edge-authz-manifest.ts` **não** conta como chamador: é
contabilidade, não uso.

**Resultado: 96 das 100 têm chamador real. 4 são inertes** — nenhum produto, cron, outra edge ou
função do banco as chama. A prova de cada uma é medida, não deduzida (`pg_proc` inteiro, `cron.job`
inteiro, varredura de invocação no repo):

| Função ACTIVE | Chamadores reais | Prova de inércia |
|---|---|---|
| `verify-email` | 0 | `supabase/functions/verify-email/index.ts` responde **410** em todo método diferente de OPTIONS (lido no código; `OPTIONS` em produção devolve o código de CORS, não 410); as únicas menções restantes são o comentário e a lista do próprio `despublicar-funcoes-inertes.yml` |
| `cleanup-notifications` | 0 | O próprio efeito é `supabase.rpc('cleanup_old_notifications')` (`index.ts:35`), e o job **`cleanup-old-notifications`** (`30 3 * * *`, presente em `cron.job`) executa essa RPC direto no banco — a edge é uma segunda porta para o mesmo trabalho. Medido: **0** das 628 funções do banco citam o slug, **0** dos 40 jobs citam o slug; a única menção no repo é `supabase/cron/cron-config.sql:56`, config que nunca foi aplicada |
| `quote-sync` | 0 | `QUOTE_SYNC_DISABLED = true` no topo de `index.ts` — o handler só responde desativado; o manifesto já a descreve como "Função desativada: responde só HTTP 410". Zero chamador no app, zero no n8n, zero no banco, zero em cron |
| `sicoob-artwork-register` | 0 | Substituída por **SIC-072** (`20261205110000_sicoob_artwork_through_quarantine.sql`): `sicoob-document-ingest` passou a aceitar `artwork`/`artwork_pdf`, inspecionar a assinatura e exigir parecer do scanner. Zero chamador no front; a única menção restante é o rótulo `verifier: 'sicoob-artwork-register'` gravado em `create_sicoob_order_artwork_version`, que é **dado**, não invocação |

**Consequência:** despublicar as 4 rende **4 vagas** — metade das 8. As 4 restantes (`webauthn`,
`magic-up-public-share`, `ai-workflow-step`, `error-monitor`, `inbound-webhook-processor`,
`pre-login-ip-check`, `retry-quote-bitrix-sync`, `qa-block-monitor`) **têm chamador real e não podem ser
removidas**; para elas só upgrade de plano ou consolidação de handler.

**Já preparado no repositório** (esta PR): as 4 viraram `runtime: "source-only"` em
`_shared/edge-authz-manifest.ts` (contrato de runtime que o `check-edge-authorization.mjs:237` fiscaliza),
saíram da allowlist `requiredFunctions` (102 restantes) e do laço de `deploy-sicoob-functions.yml`, e as 3
que faltavam entraram na lista `INERTES` de `despublicar-funcoes-inertes.yml`. **Nada foi apagado**: a fonte
das quatro continua no repositório, só deixa de subir.

### Lista atualizada de bloqueadas: era 4, hoje são 8

Medido em 14/12/2026: `scripts/ci/verify-supabase-functions-published.mjs` exige **105** funções;
produção tem **100** (97 exigidas publicadas + 3 publicadas fora da allowlist). As 8 ausentes já estão
todas no laço de `deploy-sicoob-functions.yml` e todas falham com o mesmo 402 `function.max_count`.

| Função | Chamador e efeito de negócio | Evidência |
|---|---|---|
| `inbound-webhook-processor` | cron homônimo a cada 2 min via `dispatch_inbound_webhook_processor()` | **404 real** em `net._http_response` a cada execução; URL em `20261212030000:202` |
| `error-monitor` | `dispatch_error_monitor()` a cada 10 min | 404 real em `net._http_response`; URL em `20261204120000:54` |
| `retry-quote-bitrix-sync` | EDG-12: reenvia ao Bitrix o orçamento com `bitrix_sync_status=failed` | cron `sicoob-quote-bitrix-retry` ativo; 404 real; URL em `20261212020000:57` |
| `pre-login-ip-check` | DOC-05: consultado antes do `signInWithPassword` | `src/pages/Auth.tsx:586` → `src/lib/preLoginIpCheck.ts:18` |
| `webauthn` | login por passkey (6 arquivos citam) | `src/hooks/useWebAuthn.ts:79` |
| `magic-up-public-share` | link público do Magic Up | `src/services/magic-up/magicUpPublicShareService.ts:9` |
| `ai-workflow-step` | canvas "Workflows IA" | `src/services/AiWorkflowRunner.ts:67` |
| `qa-block-monitor` | vigia de bloqueios de QA na telemetria | `src/pages/admin/telemetry/useQaBlockMonitor.ts:8` |

As quatro novas (`inbound-webhook-processor`, `retry-quote-bitrix-sync`, `pre-login-ip-check`,
`qa-block-monitor`) nasceram de migrations de 12/12 e nunca entraram neste documento — por isso ele
dizia "4".

### Caminhos possíveis, do mais barato ao mais caro

1. **Ciclo de reciclagem de vaga (custo zero) — pronto para executar.** Rodar
   `despublicar-funcoes-inertes.yml` com `confirmar=DESPUBLICAR` abre as **4 vagas** provadas acima; depois
   `deploy-sicoob-functions.yml` com `confirmar=PUBLICAR` publica os 4 primeiros do laço, que foram
   reordenados para o maior impacto no produto: `webauthn` (passkey), `magic-up-public-share` (link público
   do Magic Up), `ai-workflow-step` (canvas Workflows IA) e `error-monitor` (monitor de erros do cron).
   Sobram 4 bloqueadas para o plano.
2. **Upgrade do plano** em `https://supabase.com/dashboard/org/nvitzmpgluwjntwgcwcg/billing` — único
   caminho que abre as 8 vagas de uma vez. Decisão de custo do dono.
3. **Dobrar handlers em funções já ACTIVE**, como já foi feito com o atesto de preço em
   `sicoob-kit-quote` (`src/services/QuoteService.ts:283-289`, `op: 'price-attestation'`) — resolve sem
   custo de plano, mas é arquitetura para os handlers que sobrarem depois do ciclo do item 1.

## Como reconferir a auditoria

```sh
export SUPABASE_ACCESS_TOKEN=$(cat ~/.supabase/access-token.bak)
curl -s -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  "https://api.supabase.com/v1/projects/cfmzkthhgliqelozlmwu/functions" | jq -r '.[].slug' | sort > /tmp/pub.txt
# exigidas pela allowlist:
node -e "import('./scripts/ci/verify-supabase-functions-published.mjs').then(m=>console.log(m.requiredFunctions.join('\n')))" \
  | sort > /tmp/req.txt
comm -13 /tmp/pub.txt /tmp/req.txt   # ausentes em produção
comm -23 /tmp/pub.txt /tmp/req.txt   # publicadas fora da allowlist
```

## Camadas afetadas

- `supabase/functions/{webauthn,magic-up-public-share,ai-workflow-step,error-monitor}` (criadas no
  repositório, nunca criadas em produção), `.github/workflows/deploy-sicoob-functions.yml`,
  `scripts/ci/verify-supabase-functions-published.mjs`.

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- Login por passkey, compartilhamento público do Magic Up, canvas Workflows IA e o monitor de erros
  agendado ficam indisponíveis em produção até a vaga abrir — sem regressão de código, sem mock.

## Dependencias

- Decisão do dono (opção 1 ou 2 acima).

## Criterio de aceite

- `deploy-sicoob-functions.yml` roda `PUBLICAR` com `0` falhas e as 4 funções respondem em produção.

## Estado final

- AUDITORIA CONCLUÍDA em 14/12/2026 (ver seção nova). Decisão de vaga pendente do dono.

## Atualização 26/12/2026 (EDG-43)

A migration `20261226134300` (pendente de aplicação) troca o monitor de erros por uma função em SQL.
`error-monitor` e `qa-block-monitor` ficam sem chamador (nem cron, nem tela): publicá-las deixa de ser
necessário. Retirá-las da allowlist e do laço de deploy é decisão do dono.
