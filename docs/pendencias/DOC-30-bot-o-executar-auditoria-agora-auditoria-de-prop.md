# DOC-30 — Botão "Executar auditoria agora" (auditoria de propriedade) sempre falha

- Origem: Tema D — Rotinas agendadas (memórias .lovable, manifesto e documentos) (Documentação funcional)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: a tela de auditoria de registros órfãos fica sempre vazia ou com erro.

## Estado real conferido

A edge `ownership-audit` aceita tanto o segredo interno (chamado pelo cron) quanto o JWT de um usuário com papel `dev` (chamado pelo botão "Executar auditoria agora" em OwnershipAuditAdminPage.tsx), exatamente a autorização mista descrita no gap. O cron `sicoob-ownership-audit` dispara a mesma função periodicamente.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): supabase/functions/ownership-audit/index.ts:27-31 implementa exatamente a autorização mista pedida: tenta `requireInternalService` (segredo interno, para o cron) e, se falhar, `authorize(req, {requireRole: "dev"})` (JWT de admin/dev), com comentário "o botao 'Executar auditoria agora' chega com o JWT de um admin/dev". Cron: supabase/migrations/20261202013000_agenda_followup_e_auditoria_de_dono.sql cria `dispatch_sicoob_ownership_audit()` (linha 85) e registra o job `sicoob-ownership-audit` (linha 137), chamando a mesma edge. UI: src/pages/admin/OwnershipAuditAdminPage.tsx:434 invoca `supabase.functions.invoke('ownership-audit', ...)`.
