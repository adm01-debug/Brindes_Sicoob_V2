# Runbook — Deploy de Edge Function

> Use quando: precisa publicar função nova ou atualizar uma existente em produção.

## Topologia

Há **117 funções** em `supabase/functions/`. O deploy canônico é o workflow
`Publicar funções Sicoob` (`.github/workflows/deploy-sicoob-functions.yml`), que faz, nesta
ordem: baixa a fonte versionada → valida credenciais → retira funções obsoletas do Bitrix24 →
publica → confirma as publicadas (`verify-supabase-functions-published.mjs`) → roda smoke
pós-deploy (`smoke-tests.mjs`).

Deploy manual por CLI **não** é o caminho: pularia a confirmação e o smoke, e a função pode
subir viva mas quebrada.

## Antes de publicar

| Verificação | Comando |
|---|---|
| Tipagem das edges | `node scripts/edge/typecheck-edge-functions.mjs` (ou `scripts/typecheck-edge-functions.mjs`) |
| Autorização declarada | `node scripts/check-edge-authorization.mjs` |
| CORS na allowlist | `node scripts/fix-edge-cors-allowlist.mjs` (gera a lista; revisar o diff) |
| Log estruturado | `node scripts/check-edge-structured-logging.mjs` |
| `request_id` propagado | `node scripts/check-edge-request-id-propagation.mjs` |

## Armadilhas que já custaram caro

1. **Laço de notificação.** `send-notification` é chamada só pelo trigger
   `enqueue_notification_push()` em `AFTER INSERT` de `workspace_notifications`. Se a função
   inserir de novo na mesma tabela, abre ciclo — em 01/12 isso escreveu 52.061 linhas e
   seguia a 88 por minuto. A trava está em `_shared/notification-loop-guard.ts`; não remova.

2. **CORS liberado demais.** Origem nova entra na allowlist explicitamente. `*` com
   credencial é bug de segurança.

3. **A função existe mas não responde.** `verify-supabase-functions-published.mjs` compara
   fonte publicada com a do repositório. Se divergir, a publicação falhou **sem** rollback —
   republique, não edite pelo painel.

4. **Teto do plano.** `function.max_count` (402, `entitlement_required`) bloqueia função
   nova mesmo com código pronto. `NOV-001` está aberto por isso. Não é bug do deploy:
   resolva o teto ou remova uma função obsoleta antes.

## Publicar

1. PR com a função + registro no allowlist de publicação.
2. CI verde → **regra 8: workflow é do dono, o agente não mergeia.**
3. Merge → o workflow `Publicar funções Sicoob` roda em produção.

## Depois de publicar

- `node scripts/check-edge-functions-health.mjs` → todas respondendo
- Smoke do workflow verde (o job já falha se não estiver)
- Se a função grava em `workspace_notifications`, confira o volume por uma hora: é o sintoma
  de laço.

## Reverter

Não existe rollback automático. Reverter = PR que restaura a versão anterior da função e
novo deploy. Por isso a confirmação pós-deploy existe: descobrir em 2 minutos é diferente de
descobrir no dia seguinte.
