# PLA-X03 — `sicoobBudgetService.updateBudget` órfão que grava verba pelo cliente

- Origem: Itens adicionais descobertos na verificação (sem etapa própria no plano) (Plano de encerramento (100 etapas))
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: se alguém religar, a verba pode ser sobrescrita pelo navegador.

## Estado real conferido

budgetService.ts expõe só leitura (getBudgets, getBudgetByPa, listBudgetAudit, getLatestBudgetAuditPeriod); updateBudget não existe mais — 0 ocorrências em src/, tests/ e supabase/. Removido no commit 483b647ae (PR #106). A verba só muda por trigger/RPC no servidor, como o item pedia.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): src/services/sicoob/budgetService.ts (lido na íntegra) expõe hoje só getBudgets, getBudgetByPa, listBudgetAudit e getLatestBudgetAuditPeriod — updateBudget não existe no arquivo. grep -rn 'updateBudget' em src/, tests/ e supabase/ não retorna nenhuma ocorrência de chamada `.updateBudget(`. Removido no commit 483b647ae (PR #106, 'Corrige autoridade de verbas e governança de orçamentos'), confirmado também em docs/execucao/lacunas-funcionalidades-2026-11-29/itens-implementados.csv.
