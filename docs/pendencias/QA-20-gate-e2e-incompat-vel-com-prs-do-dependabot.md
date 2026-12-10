# QA-20 — Gate E2E incompatível com PRs do Dependabot

- Origem: B. E2E (Playwright) (Testes, CI e infraestrutura)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: atualizações de segurança de dependências ficam sempre vermelhas e acabam mescladas por bypass ou ignoradas.

## Estado real conferido

e2e.yml confirma a separacao: job 'e2e' em PR (linhas 34-73) roda sem secrets, com VITE_SUPABASE_URL placeholder e so specs publicos/p0; job 'e2e-authenticated' (linha 82-83) so dispara em workflow_dispatch, usando os secrets reais. O gate do Dependabot nao depende de secrets e nao ha incompatibilidade comprovada hoje.

## O que falta (auditoria)

nada -- manter apenas se uma falha real do Dependabot aparecer; sem necessidade de replicar secrets.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): O proprio corpo do doc ja descreve com precisao o estado atual (nao e mais um placeholder 'NAO IMPLEMENTADO' generico): .github/workflows/e2e.yml confirma que o job 'e2e' (linhas 34-73) roda em pull_request sem secrets reais, com VITE_SUPABASE_URL=https://e2e-public.invalid e so os projects chromium-public/routes-public/chromium-p0; o job 'e2e-authenticated' (linha 82-83) esta condicionado a 'github.event_name == workflow_dispatch', usando secrets.E2E_* so nesse modo restrito. Bate com o que o doc ja registrou (:34-46 e :81-84, deslocamento de poucas linhas por edicoes posteriores). So os campos de status/prioridade/estado final do template ficaram desatualizados (ainda diziam PARCIAL/NAO INICIADO mesmo com a secao 'Estado real conferido' ja descrevendo resolucao).
