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
