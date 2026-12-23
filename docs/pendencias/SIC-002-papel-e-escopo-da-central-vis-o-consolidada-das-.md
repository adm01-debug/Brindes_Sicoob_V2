# SIC-002 — Papel e escopo da Central (visão consolidada das Singulares)

- Origem: 1. Cadastro de cooperativa/organização e hierarquia Central→Singular→PA (Fluxos Sicoob)
- Status auditoria: NAO_INICIADA | Prioridade: P2 | Esforco: G
- Impacto no negocio: a Central não acompanha as compras das suas Singulares; qualquer visão regional depende de um admin da Promo.

## Estado real conferido

IMPLEMENTADO na main (PR #1183, migration 20261222210000) e com UI nesta entrega.
A RPC original referenciava `cooperativas.singular_id`, coluna que nao existe — corrigida para
`cooperativas.id` (a linha de `cooperativas` E a Singular; ver `v_sicoob_hierarchy` em 20260517131757).

## O que falta (auditoria)

- Aplicar a migration em producao pelo dispatch `apply-sicoob-migrations` (entrou no allowlist nesta entrega).
- Vincular os usuarios das Centrais em `profiles.central_id` (admin/dev) para a visao deixar de vir vazia.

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

- Backend: `profiles.central_id`, `get_user_central_id()`, `vincular_usuario_central()`, `central_visao_consolidada()`.
- UI: rota `/central` (`src/pages/sicoob/CentralDashboardPage.tsx`), servico `src/services/sicoob/centralService.ts`,
  item "Visao da Central" no menu (dev/supervisor).
- Pendente: dispatch em producao + vinculo dos usuarios.
