# ADM-31 — "Workflows IA": canvas só em memória

- Origem: Dev tools, telemetria e IA (administração) (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: G
- Impacto no negocio: o recurso anunciado no menu não faz nada e perde o trabalho ao recarregar.

## Estado real conferido

RESOLVIDO — implementado por agente anterior e conferido no codigo

## O que falta (auditoria)

modelo de dados, motor de execução e integração com IA ou n8n, ou retirar do menu.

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

- RESOLVIDO

## Verificação (dev sênior, branch copilot/chore-stub5-241223-2000)

A ficha dizia "canvas só em memória". O trabalho já foi terminado e ligado:

- **Modelo de dados**: `supabase/migrations/20261207010000_workflows_ia_persistidos.sql` cria `public.ai_workflows`.
- **Persistência**: `src/hooks/useWorkflowPersistence.ts` lê, faz `update` com `id` existente ou `insert` com
  `owner_id` na criação (`:32-83`) e remove. O `WorkflowCanvas` chama `save` ao salvar e ao alternar status,
  e avisa "Salve o workflow antes de executar" quando a definição ainda não existe no banco.
- **Motor de execução**: `src/services/AiWorkflowRunner.ts` (158 linhas) executa etapa a etapa; `agent` e `tool`
  chamam a edge `ai-workflow-step`, `condition` decide por resultado e falha de etapa não derruba o fluxo:
  o resultado sai como `partial` com a mensagem (`:148-152`). O canvas grava o histórico com `recordRun`.
- **Menu**: `/admin/workflows` está em `routes/config/dev.ts:47`, na sidebar com `devOnly` e no RBAC como
  `DevRoute` + `mfaAal2` — é ferramenta de dev, coerente com o recurso.

Nada a construir. O recurso anunciado faz o que anuncia.
