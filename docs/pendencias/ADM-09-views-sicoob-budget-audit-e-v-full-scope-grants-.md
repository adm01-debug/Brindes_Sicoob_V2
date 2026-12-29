# ADM-09 — Views `sicoob_budget_audit` e `v_full_scope_grants` sem tela

- Origem: Painel admin, navegação e rotas (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: M
- Impacto no negocio: não há rastreio visual de quem movimentou verba ou recebeu escopo amplo.

## Estado real conferido

**RESOLVIDO.** As duas views ganharam tela; não eram consultáveis só por SQL:

| View | Componente | Página |
| --- | --- | --- |
| `sicoob_budget_audit` | `BudgetAuditCard` | `src/pages/sicoob/GestorAuditPage.tsx` |
| `v_full_scope_grants` | `FullScopeGrantsPanel` | `src/pages/admin/AdminSegurancaChavesPage.tsx` (`/admin/seguranca/chaves`) |

Os quatro arquivos estão idênticos na `main` (`git rev-parse HEAD:arquivo` = `origin/main:arquivo`). O
`NAO IMPLEMENTADO` que sobrava era resíduo de geração; o índice `_ordem.md` já registrava `RESOLVIDA`.

## O que falta (auditoria)

Nada. Nada pendente. Quem movimentou verba e quem recebeu escopo amplo são consultáveis por tela.

## Camadas afetadas

- src/components/sicoob/BudgetAuditCard.tsx, src/pages/sicoob/GestorAuditPage.tsx, src/components/admin/security/keys/audit/FullScopeGrantsPanel.tsx, src/pages/admin/AdminSegurancaChavesPage.tsx

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- 

## Estado final

- RESOLVIDO
