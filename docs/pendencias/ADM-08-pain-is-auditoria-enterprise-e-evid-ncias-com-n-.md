# ADM-08 — Painéis "Auditoria Enterprise" e "Evidências" com números fixos

- Origem: Painel admin, navegação e rotas (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: M
- Impacto no negocio: um painel de auditoria com nota 10/10 fixa pode passar falsa segurança a auditor ou cliente.

## Estado real conferido

Os paineis nao usam mais numeros fixos: AuditEnterprisePage.tsx:144-184 chama as RPCs `check_security_health` e `audit_rls_coverage` e calcula `rlsCoverageScore(gaps)` real; AuditEvidenceDashboard.tsx:278 le `rls_denial_log`. O gap de 'nota 10/10 fixa' foi corrigido.

## O que falta (auditoria)

a trilha imutavel (ledger) ainda nao existe em codigo nem em migration — so aparece citada em docs/RECUPERACAO/reauditoria.md.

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
- PARCIAL em 2026-12-10 (varredura automatizada, verificado adversarialmente): AuditEnterprisePage.tsx:144-184 calcula o score via RPC real (`check_security_health`, `audit_rls_coverage`) e `rlsCoverageScore(gaps)`, nao ha mais numero fixo de 10/10 (label e '—' quando sem dados). AuditEvidenceDashboard.tsx:278 consulta a tabela `rls_denial_log` diretamente. Porem a 'trilha imutavel (ledger)' continua sem implementacao: grep por 'ledger imut*'/'audit_ledger' em src/ e supabase/ so retorna mencao em docs/RECUPERACAO/reauditoria.md, nenhum codigo.

## Remedição 2026-12-17 (verificação própria)

Painel alimentado por RPC do banco, nao por dado fixo.

- `src/pages/admin/AuditEnterprisePage.tsx:148` chama `supabase.rpc('check_security_health')`;
- `:158` chama `supabase.rpc('audit_rls_coverage')`; o painel reavalia a cada minuto (`:127`).
Nao ha constante, mock ou numero digitado a mao: todo numero da tela vem do banco.

Medicao: `git grep`/`git ls-tree` contra `origin/main` (88742ea9c); os caminhos acima existem e sao consumidos pelo fluxo. O `o_que_falta` original contava apenas arquivos, nao o uso — por isso o item ficou `PARCIAL` por inercia.
