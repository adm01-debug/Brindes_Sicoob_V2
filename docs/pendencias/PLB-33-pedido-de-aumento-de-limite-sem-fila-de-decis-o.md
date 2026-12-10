# PLB-33 — Pedido de aumento de limite sem fila de decisão

- Origem: Verba (Plano original, benchmark e backlog)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: M
- Impacto no negocio: o PA pede mais verba e nunca recebe resposta.

## Estado real conferido

Fila do gestor implementada: GestorApprovalsPage.tsx:201 renderiza LimitIncreaseApprovalsCard.tsx, que lista via approvalService.listPendingLimitIncreaseRequests (linha 164) e decide via approveLimitIncreaseRequest/rejectLimitIncreaseRequest (linhas 214-233), chamando a RPC decide_limit_increase_request. A migration supabase/migrations/20261126121000_limit_increase_decision.sql aplica o valor em pa_budgets (UPDATE linha 162 / INSERT linha 172), atualiza o status em limit_increase_requests com trilha (linha 177) e chama send_notification (linha 189) avisando o PA. O PA solicita via PAWalletPage.tsx (createLimitIncreaseRequest, linha 339) e acompanha pelo histórico (RequestHistory, linha 120). Validação em produção não executada nesta sessão (só leitura de código/migration).

## O que falta (auditoria)

nada — fluxo de ponta a ponta encontrado no código. Falta só confirmar em produção (execução real), não medido nesta auditoria.

## Camadas afetadas

- 

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- 

## Estado final

- NAO INICIADO
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): Fluxo completo: PAWalletPage.tsx cria o pedido (createLimitIncreaseRequest, approvalService.ts:239), LimitIncreaseApprovalsCard.tsx + GestorApprovalsPage.tsx:201 mostram a fila de decisão do gestor, approveLimitIncreaseRequest/rejectLimitIncreaseRequest (approvalService.ts:214-233) chamam a RPC decide_limit_increase_request, que em supabase/migrations/20261126121000_limit_increase_decision.sql faz UPDATE/INSERT em pa_budgets (linhas 162-177), atualiza limit_increase_requests (trilha, linha 177) e chama send_notification (linha 189) para avisar o PA.
