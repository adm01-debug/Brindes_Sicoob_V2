# PLA-T067 — Persistência e compartilhamento de kits

- Origem: Fase 7 — Catálogo, kits e recompra (Plano de encerramento (100 etapas))
- Status auditoria: PARCIAL | Prioridade: P3 | Esforco: P
- Impacto no negocio: link de kit compartilhado pode mostrar composição ou preço antigo.

## Estado real conferido

IMPLEMENTADO EM 12/12/2026 — falta aplicar a migration e homologar em produção.

O link de apresentação (`/kit/:token`) lia `custom_kits` ao vivo pela edge
`kit-public-view`: editar o kit depois de enviar o link mostrava ao cliente
outra composição (item trocado, cor ou quantidade diferente) e um kit excluído
derrubava o link com 404. Agora a composição é congelada no momento em que o
link é gerado (`kit_share_tokens.snapshot` + `snapshot_version`) e a edge serve
o snapshot; links antigos, sem snapshot, continuam lendo o kit ao vivo.

Revogação já existia (`useKitShare.revokeShareLink` + status `revoked` recusado
pela edge com 410) e não mudou.

## O que falta (auditoria)

versão de preço e embalagem por kit e homologação de revogação.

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

- Implementado: `src/lib/kit-builder/share-snapshot.ts` (payload público
  congelado, sem custo/SKU), `useKitShare.generateShareLink` (grava o snapshot),
  edge `kit-public-view` (serve o snapshot quando existe), badges nas telas de
  link (`KitShareLinkDialog`) e de apresentação (`PublicKitViewPage`).
- Migration `20261212310000_kit_share_snapshot.sql`: duas colunas em
  `kit_share_tokens` + CHECK de coerência. Entra pelo fluxo de banco (PR →
  merge → allowlist `TARGETS` → apply com APLICAR), por isso depende do dono.
- Verificado: DDL aplicado em Postgres local (idempotente, CHECK recusa snapshot
  sem versão e versão 0, link antigo sem snapshot continua aceito); `vitest` 7/7
  testes; `typecheck` e `lint:baseline` limpos; `deno check` da edge ok.
- Fronteira: preço e embalagem por kit (mudar o preço não altera o snapshot, que
  é o comportamento desejado) e homologação da revogação em produção.
