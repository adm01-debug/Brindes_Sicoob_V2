# QA-32 — Dossiê "Enterprise Compliance" com alegações fixas e resultados descartados

- Origem: G. Segurança (gitleaks / CodeQL / audit / dependabot / compliance) (Testes, CI e infraestrutura)
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: M
- Impacto no negocio: o relatório de conformidade apresentado a terceiros afirma controles que não foram verificados.

## Estado real conferido

**RESOLVIDO — o dossiê deriva de verificações executadas e o artefato é publicado.** `.github/workflows/security-compliance.yml` (`name: Enterprise Compliance & Audit Reporting`) executa os controles antes de gerar o dossiê:

| Etapa | Linha | O que roda de verdade |
| --- | --- | --- |
| Database RLS Scan | `:44-48` | scan real do banco |
| Security Definer ACL Scan | `:51-55` | `npm run check:security-definer-acl` |
| Gate RLS vazio (QA-05) | `:57-64` | `npm run test:rls-empty-policies` |
| Generate Audit Dossier V5 | `:66-70` | gera o dossiê **depois** das medições |
| Generate Filtered Audit Exports | `:75-79` | exports filtrados |
| Upload Enterprise Audit Bundle | `:83-86` | publica o artefato `enterprise-compliance-v10` |

Como as etapas de scan vêm **antes** da geração, uma reprovação derruba o job antes do dossiê existir — a alegação fixa deixou de ser possível. O bundle sobe como artefato auditável (`:83`).

Há ainda o job de RLS de orçamento em homologação (`:91-125`), com `scripts/validate-e2e-target.mjs` (`:108`) garantindo que o alvo é QA e não produção.

## O que falta (auditoria)

Nada no dossiê. Este workflow está entre os que exigem sua liberação (regra 8) porque é CI — a alteração relacionada está na PR #1157.

## Camadas afetadas

- .github/workflows/security-compliance.yml:1,44-86,91-125, scripts/validate-e2e-target.mjs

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
