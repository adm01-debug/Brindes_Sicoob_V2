# DB-16 — Política de aprovação versionada por cooperativa sem gestão

- Origem: Aprovação (Banco e migrations)
- Status auditoria: PARCIAL | Prioridade: P3 | Esforco: M
- Impacto no negocio: as regras de alçada por cooperativa só mudam por SQL manual, e os pedidos registram "política não registrada" na auditoria.

## Estado real conferido

Commit 6f109c44e ("feat: tela de gestão das políticas de aprovação por Singular (#461)") entregou approvalPolicyService (leitura de versões por escopo, sugestão de próxima versão, publicação imutável, encerramento de vigência) e a aba 'Políticas' em /admin/sicoob (ApprovalPolicyTab), testada em tests/components/sicoob/ApprovalPolicyTab.test.tsx. A tela de cadastro/versionamento pedida pelo doc existe e está em produção.

## O que falta (auditoria)

carga inicial de política por cooperativa: o próprio commit registra sicoob_approval_policies vazia em produção (2 Singulares sem política própria, caindo no padrão do sistema) — falta alguém usar a tela nova para cadastrar a política de cada cooperativa.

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
- PARCIAL em 2026-12-10 (varredura automatizada, verificado adversarialmente): Commit 6f109c44e ("feat: tela de gestão das políticas de aprovação por Singular (#461)") entregou a tela de cadastro/versionamento de política por cooperativa em /admin/sicoob (aba Políticas / ApprovalPolicyTab), testada em tests/components/sicoob/ApprovalPolicyTab.test.tsx. Falta a carga inicial por cooperativa: o próprio commit registra sicoob_approval_policies vazia em produção.

## Fechamento (2026-12-27)

**O que a ficha chama de falta não é código — é cadastro. Mas o cadastro dava para automatizar.**

Medido no código:

- A tela existe: `src/pages/admin/sicoob/tabs/ApprovalPolicyTab.tsx` consome
  `src/services/sicoob/approvalPolicyService.ts` (publicar, encerrar versão, escopo por cooperativa).
- A degradação é segura: com a tabela vazia, o resolvedor cai em `BASELINE_POLICY`
  (`version: "baseline-tecnica-v1"`, `forbidSelfApproval: true`, `requireActiveMembership: true`).
  Nenhum pedido passava sem controle.
- O que faltava era **registro**: a regra aplicada não existia em lugar consultável, então a tela
  mostrava "sem versão vigente" e ninguém conseguia auditar quando a regra mudou.

Migration `supabase/migrations/20261227093000_db16_semente_da_politica_global.sql`: insere a versão global
(`cooperative_id IS NULL`) `baseline-tecnica-v1` com exatamente os valores que o resolvedor já aplica —
comportamento efetivo não muda, o registro passa a existir. Idempotente.

**Medido em `pg-descartavel` (PostgreSQL real, tabela com o DDL do baseline e PK):**

| Execução | Resultado |
| --- | --- |
| 1ª | `INSERT 0 1` |
| 2ª | `INSERT 0 0` (idempotente) |
| estado final | 1 linha, versão `baseline-tecnica-v1`, `forbid_self_approval = t` |

**Continua sendo do dono:** cadastrar a política *própria* de cada Singular pela tela — a versão global
é o piso, não a política comercial de cada cooperativa.
