# SIC-046 — Consolidação de orçamentos sem desdobramento

- Origem: 5. Carrinho/pedido (Fluxos Sicoob)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: M
- Impacto no negocio: o gestor "consolida" orçamentos e nada acontece depois.

## Estado real conferido

RESOLVIDO. A RPC dispatch_sicoob_quote_consolidation (migration 20261207450000, confirmada aplicada em produção) converte os orçamentos de uma consolidação em pedidos de fato e atualiza o status (pending → aguardando_destinos/consolidated). A UI já aciona isso: ConsolidationHistoryColumn.tsx (em OrderConsolidationPanel.tsx, usado em GestorCompras.tsx e GestorOrcamentos.tsx) tem o botão 'Gerar pedidos' que chama quoteConsolidationService.dispatchQuoteConsolidation e mostra o resultado (pedidos gerados, falhas por orçamento).

## O que falta (auditoria)

nada.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): supabase/migrations/20261207450000_sic046_desdobrar_consolidacao_redesenhada.sql cria dispatch_sicoob_quote_consolidation, que converte cada orçamento da consolidação em pedido (via convert_quote_to_sicoob_order) e muda o status (pending/aguardando_destinos/consolidated). Confirmado aplicada em produção via MCP (supabase_migrations.schema_migrations tem 20261207450000; a anterior 20261207270000 NÃO está, foi substituída). src/services/quoteConsolidationService.ts chama a RPC; src/components/orders/ConsolidationHistoryColumn.tsx (usado em OrderConsolidationPanel.tsx) tem o botão 'Gerar pedidos' que a aciona e mostra o status resultante.
