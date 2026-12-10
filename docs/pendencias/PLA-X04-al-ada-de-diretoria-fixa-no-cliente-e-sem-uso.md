# PLA-X04 — Alçada de diretoria fixa no cliente e sem uso

- Origem: Itens adicionais descobertos na verificação (sem etapa própria no plano) (Plano de encerramento (100 etapas))
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: regra de negócio escondida no código, sem dono nem aprovação.

## Estado real conferido

isBoardApprovalRequired e os tetos fixos (150%/R$50.000) não existem mais em src/hooks/usePaBudget.ts nem em nenhum outro arquivo (grep vazio). Removidos no commit ee56b7fbb (PR #469, SIC-028). A alçada passou a vir de política lida do servidor: useApprovalThreshold.ts (sicoob_approval_policies/approval_threshold) e useBoardCeiling.ts (cooperativas.alcada_superior_threshold).

## O que falta (auditoria)

a tela de gestão dessas políticas de alçada no servidor, que é o item PLA-T052 (fora deste item).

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): grep -rn 'isBoardApprovalRequired' em src/: 0 ocorrências (função e tetos fixos de 150%/R$50.000 removidos). git log mostra o commit ee56b7fbb ('fix: verba e alçada usam a competência do pedido (SIC-028) (#469)') que fez essa remoção. A alçada hoje vem do servidor: src/hooks/admin/useApprovalThreshold.ts lê sicoob_approval_policies/approval_threshold, e src/hooks/sicoob/useBoardCeiling.ts:13-19 lê cooperativas.alcada_superior_threshold.
