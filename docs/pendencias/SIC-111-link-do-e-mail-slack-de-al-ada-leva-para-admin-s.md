# SIC-111 — Link do e-mail/Slack de alçada

- Origem: 12. Notificações (Fluxos Sicoob)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: nenhum.

## Estado real conferido (09/12/2026)

IMPLEMENTADO. `supabase/functions/_shared/approval-delivery.ts:22` já usa
`APPROVER_QUEUE_PATH = '/gestor/aprovacoes'` (não `/admin/sicoob`). O próprio comentário do código
documenta a correção: "O e-mail e o botão do Slack de aprovação levavam para /admin/sicoob, rota
restrita... dando 403 em tela proibida. Passa a usar APPROVER_QUEUE_PATH = /gestor/aprovacoes".
`grep -rn "admin/sicoob" supabase/functions/` não encontra mais nenhuma referência.

## O que falta (auditoria)

nada.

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
- FECHADO em 09/12/2026: correção já em `main`, ficha não refletia.
