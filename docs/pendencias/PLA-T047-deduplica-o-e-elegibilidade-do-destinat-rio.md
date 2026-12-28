# PLA-T047 — Deduplicação e elegibilidade do destinatário

- Origem: Fase 5 — Rascunhos e notificações (Plano de encerramento (100 etapas))
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: P
- Impacto no negocio: ex-funcionário continua recebendo aviso de orçamento da cooperativa.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

filtro de usuário ativo e vigente e chave evento + versão + destinatário.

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

## Remédido em 2026-12-24 — elegibilidade do destinatário

**Causa raiz medida:** nenhum dos dois caminhos de notificação olhava se o destinatário ainda
trabalha na cooperativa. `dispatch-notification-queue/queue-runner.ts` `entregar()` ia direto de
`buscarPreferencias` para `inserirNoApp` e para os três canais externos; `send-notification/index.ts`
`sendImmediate()` idem. Quem era desligado (`profiles.is_active = false`) continuava recebendo
e-mail, WhatsApp e SMS com o orçamento da cooperativa.

O helper SQL `sicoob_actor_is_active` **não podia ser reusado**: ele começa com
`auth.role() = 'service_role' OR …` e as duas edges rodam justamente como service_role — diria
"ativo" para todo mundo. Por isso a regra é aplicada em TypeScript, com o mesmo critério:
`profiles.is_active IS TRUE AND profiles.deleted_at IS NULL`.

**O que mudou:**

- `queue-runner.ts` — nova dep opcional `destinatarioAtivo`. A guarda fica **antes** do sino, do
  Não Perturbe e do kill switch de canal, e devolve `status: "skipped"` com
  `motivo: "destinatario_inativo"` (a agendada/resumo é marcada como enviada, sem ficar presa
  na fila para sempre).
- `dispatch-notification-queue/index.ts` — implementação da dep consultando `profiles` por
  `user_id` ou `id` (as duas formas existem na base). Perfil ausente = usuário de auth sem
  cadastro no portal, tratado como ativo para não calar ninguém por engano.
- `send-notification/index.ts` — a mesma checagem no caminho imediato.
- Ausência da dep = comportamento anterior, para não quebrar chamadas antigas.

**Verificado:** `tests/edge-functions/hub-notificacoes-edge.test.ts` ganhou o bloco
"PLA-T047: destinatário desligado não recebe aviso" (3 casos: inativo não dispara nada e não
grava no sino; ativo e sem-dep seguem normais; a checagem vem antes do kill switch).
**Prova de mutação:** trocando a guarda por `if (false)` → **2 failed | 15 passed**; restaurada →
**17 passed**. A suíte de notificações inteira (4 arquivos) segue em **36/36**.

**Falta (decisão de negócio):** o segundo critério da ficha — "chave evento + versão +
destinatário". Hoje a idempotência é `scheduled:<id>` / digest / `imediato-<id-do-sino>`, única por
linha e por destinatário, então não há reenvio duplicado. Incluir uma **versão** explícita só faz
sentido se você quiser *reemitir* o mesmo evento depois (ex.: "o orçamento mudou de novo"); isso
muda a semântica do que o usuário considera um aviso novo e fica para sua decisão.
