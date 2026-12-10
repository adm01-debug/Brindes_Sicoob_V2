# PLA-T052 — Políticas e alçadas versionadas

- Origem: Fase 6 — Governança entre cooperativas, catálogo e verba (Plano de encerramento (100 etapas))
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: M
- Impacto no negocio: mudar uma alçada exige SQL manual, sem trilha.

## Estado real conferido

Alçada de verba de PA já tem tela de edição com trilha de auditoria (AdminVerbasPage.tsx, aba Histórico) e fluxo formal de aprovação de aumento (limit_increase_decision.sql), com vigência mensal (pa_budgets por ano/mes). Não é uma tela unificada de 'políticas' versionadas cobrindo todos os tipos de alçada (ex.: markup/desconto no orçamento, que vive em trigger separado — sic026).

## O que falta (auditoria)

Unificar as alçadas hoje espalhadas (verba de PA com tela própria, markup/desconto do orçamento só em trigger) numa única tela de políticas versionadas, se o negócio quiser essa consolidação.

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
- PARCIAL em 2026-12-10 (varredura automatizada, verificado adversarialmente): src/pages/admin/AdminVerbasPage.tsx tem tela com aba 'Histórico de Alterações' (linha 310, 437-466) lendo admin_audit_log (linha 125) e exportando para Excel (linha 105-116) — muda o limite_alcada por formulário, não por SQL manual. supabase/migrations/20261126121000_limit_increase_decision.sql implementa fluxo de aprovação de aumento de limite (can_decide_limit_increase + RPC auditável). Vigência mensal existe via pa_budgets chaveado por ano/mes.
