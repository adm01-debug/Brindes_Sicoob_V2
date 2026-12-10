# SIC-023 — budgetService.updateBudget grava consumo absoluto pelo cliente

- Origem: 3. Verba/orçamento por PA e competência (Fluxos Sicoob)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: código pronto para zerar o consumo de verba pelo navegador.

## Estado real conferido

RESOLVIDO. `updateBudget` foi removido de budgetService.ts (commit 483b647ae, #106); hoje o arquivo só tem leituras (getBudgets, getBudgetByPa, listBudgetAudit, getLatestBudgetAuditPeriod). A migration 20261013115605 revogou o GRANT de escrita em verba_consumida para o papel authenticated, então o cliente não tem mais caminho de zerar/gravar consumo. Ajuste de verba hoje só acontece por RPC server-side (decide_limit_increase_request, pa_budget_apply_state etc.).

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): src/services/sicoob/budgetService.ts (lido por completo) não tem mais updateBudget — grep 'updateBudget' em src/ retorna 0 ocorrências. O arquivo só exporta getBudgets, getBudgetByPa, listBudgetAudit e getLatestBudgetAuditPeriod, todos leitura. `git log -p` confirma a remoção (diff com '-  async updateBudget(...)') no commit 483b647ae 'Corrige autoridade de verbas e governança de orçamentos (#106)'. supabase/migrations/20261013115605_harden_sicoob_budget_authority.sql retira GRANT de verba_consumida para authenticated. Não há nenhum outro UPDATE client-side em pa_budgets fora da tela admin (AdminVerbasPage, que é o cadastro, não o consumo).
