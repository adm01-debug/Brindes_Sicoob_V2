# SIC-131 — Recebimento e conferência de pedido avulso

- Origem: 14. Logística/entrega (Fluxos Sicoob)
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: M
- Impacto no negocio: o PA não registra que recebeu menos do que pediu.

## Estado real conferido

Implementado no código (26/12/2026), ainda **não aplicado em produção**: card "Conferência de recebimento"
na aba Logística do pedido (`src/components/sicoob/orders/OrderReceiptCard.tsx`) e RPC
`sicoob_record_order_receipt` (`supabase/migrations/20261226131000_sic131_conferencia_recebimento_pedido_avulso.sql`).
Avaria e falta abrem ocorrência (PLB-27). A conferência não muda o status do pedido. Enquanto as
tabelas não existirem no banco, o card não aparece.

## O que falta (auditoria)

conferência por item no pedido avulso (recebido, avariado, faltante) com comprovante.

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

- PARCIAL: falta aplicar a migration (já na allowlist; dispatch do `apply-sicoob-migrations.yml`) e confirmar os secrets
  `SICOOB_MALWARE_SCANNER_URL`/`SICOOB_MALWARE_SCANNER_TOKEN`, sem os quais nenhum comprovante sobe.
