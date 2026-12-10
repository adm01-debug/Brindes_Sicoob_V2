# PLB-37 — Delegação restrita (sem arte e só no painel admin)

- Origem: Aprovação e governança (Plano original, benchmark e backlog)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: nas férias do aprovador, alguém do suporte técnico precisa intervir.

## Estado real conferido

Totalmente implementado: migration supabase/migrations/20260927203000_sicoob_approval_delegations.sql restringe competências delegáveis a approve_order/reject_order (sem arte, linha ~138-139) e escopa a autoridade do gestor por cooperativa/PA (linhas 148-168); há painel admin (src/pages/admin/sicoob/tabs/ApprovalDelegationsTab.tsx, PR #52) e rota de autoatendimento do gestor em /gestor/delegacoes (src/pages/sicoob/GestorDelegationsPage.tsx, PR #295 'rota /gestor/delegacoes para o gestor'). Revogação formal com justificativa é testada em tests/pages/ApprovalDelegationsTab.test.tsx:65-80.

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
- FECHADO/RESOLVIDO em 2026-12-10 (triagem automatizada dos itens P2/P3 restantes, verificado por leitura de codigo e grep): Totalmente implementado: migration supabase/migrations/20260927203000_sicoob_approval_delegations.sql restringe competências delegáveis a approve_order/reject_order (sem arte, linha ~138-139) e escopa a autoridade do gestor por cooperativa/PA (linhas 148-168); há painel admin (src/pages/admin/sicoob/tabs/ApprovalDelegationsTab.tsx, PR #52) e rota de autoatendimento do gestor em /gestor/delegacoes (src/pages/sicoob/GestorDelegationsPage.tsx, PR #295 'rota /gestor/delegacoes para o gestor'). Revogação formal com justificativa é testada em tests/pages/ApprovalDelegationsTab.test.tsx:65-80.
