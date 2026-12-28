# ADM-31 — "Workflows IA": canvas só em memória

- Origem: Dev tools, telemetria e IA (administração) (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: G
- Impacto no negocio: o recurso anunciado no menu não faz nada e perde o trabalho ao recarregar.

## Estado real conferido

**RESOLVIDO.** O canvas "Workflows IA" deixou de viver só em memória; as três peças existem e estão ligadas:

| Peça | Onde | O que faz |
| --- | --- | --- |
| Modelo de dados | `supabase/migrations/20261207010000_workflows_ia_persistidos.sql` | tabela `ai_workflows` (nome, descrição, `steps` jsonb, `status`, `updated_at`) |
| RLS | mesma migration, `:22-39` | RLS habilitada com 4 policies próprias (leitura, escrita, atualização e exclusão do dono) |
| Persistência | `src/hooks/useWorkflowPersistence.ts` | listar, salvar e recarregar; consumido por `WorkflowCanvas.tsx` |
| Motor | `src/services/AiWorkflowRunner.ts` | executa etapas em ordem (condition / agent / tool / output); falha parcial vem como `partial` com a lista do que falhou |
| Execução de IA | `supabase/functions/ai-workflow-step` | edge que fala com o provedor, com cota (`_shared/ai-usage.ts`) |

Recarregar a página não perde mais o trabalho: o que o admin montou volta do banco.

## O que falta (auditoria)

Nada. Nada pendente. O recurso do menu deixa de ser tela que não faz nada.

## Camadas afetadas

- supabase/migrations/20261207010000_workflows_ia_persistidos.sql, src/hooks/useWorkflowPersistence.ts, src/services/AiWorkflowRunner.ts, supabase/functions/ai-workflow-step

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
