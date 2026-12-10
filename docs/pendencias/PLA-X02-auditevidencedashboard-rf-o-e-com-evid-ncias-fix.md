# PLA-X02 — `AuditEvidenceDashboard` órfão e com evidências fixas no código

- Origem: Itens adicionais descobertos na verificação (sem etapa própria no plano) (Plano de encerramento (100 etapas))
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: código morto que, se exposto, mostraria "evidências" inventadas.

## Estado real conferido

AuditEvidenceDashboard.tsx:190 lê a tabela real `audit_evidence` (migration 20261207250000_plax02_evidencias_de_auditoria.sql), com coluna reviewed_by/reviewed_at e constraint exigindo revisão para status 'validado'. Rota registrada em src/routes/config/admin.ts:126-127 (/admin/auditoria/evidencias). O array fixo EVIDENCES do código antigo não existe mais.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): src/pages/admin/AuditEvidenceDashboard.tsx:190 agora faz .from('audit_evidence'), tabela real criada pela migration supabase/migrations/20261207250000_plax02_evidencias_de_auditoria.sql (com reviewed_by/reviewed_at e constraint que exige revisão para status 'validado'). A rota está registrada em src/routes/config/admin.ts:126-127 (/admin/auditoria/evidencias). O array fixo EVIDENCES não existe mais no arquivo.
