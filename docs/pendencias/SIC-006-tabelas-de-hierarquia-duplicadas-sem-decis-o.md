# SIC-006 — Tabelas de hierarquia duplicadas sem decisão

- Origem: 1. Cadastro de cooperativa/organização e hierarquia Central→Singular→PA (Fluxos Sicoob)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: P
- Impacto no negocio: risco de alguém cadastrar PA na tabela errada.

## Estado real conferido

MEDIDO EM PRODUÇÃO (14/12/2026):

- `singulares`, `pa_singularidades` e `pontos_atendimento` estão vazias, sem leitor nem escritor no código.
- As três ainda aceitavam INSERT/UPDATE/DELETE de `authenticated` — cadastro na tabela errada era possível.
- O modelo vivo é `cooperativas` + `postos_atendimento` (RPC `reconciliar_estrutura_legada` já compara os dois modelos).

## O que foi entregue

- `supabase/migrations/20261216210000_db12_rotacao_chave_evidencia_e_travas_legadas.sql`, seção 3:
  - `REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ... FROM authenticated` nas três tabelas;
  - policies `legado_somente_leitura`, `legado_sem_update`, `legado_sem_delete` substituindo `"Admins can manage singulares"`;
  - `COMMENT ON POLICY` explicando o motivo (evita alguém reabrir a escrita sem saber).
- Leitores administrativos (`is_supervisor_or_above`) continuam funcionando: a leitura não foi tocada.

## Camadas afetadas

- Banco (grants + policies), leitura reconciliada (`reconciliar_estrutura_legada`), tela `/admin/estrutura-legada` (somente leitura).

## Regras de negocio

- ver `docs/agentes/regras-dominio.md` — hierarquia Central→Singular→PA usa `cooperativas`/`postos_atendimento`.

## Raio de impacto

- Escrita nas tabelas legadas bloqueada para `authenticated`; nenhum fluxo vivo depende dela (medido: zero escritores no código).

## Dependencias

- Decisão do dono sobre o DROP definitivo das 3 tabelas (ainda pendente — não é bloqueio desta trava).

## Criterio de aceite

- ✅ Escrita de `authenticated` negada nas três tabelas.
- ✅ Leitura administrativa preservada.
- ✅ `tests/migrations/db12-rotacao-chave-evidencia.test.ts` verifica os REVOKEs e as policies.

## Estado final

- RESOLVIDA POR TRAVA — risco de cadastro na tabela errada eliminado sem apagar dado. O `DROP` continua pendente de decisão do dono.
