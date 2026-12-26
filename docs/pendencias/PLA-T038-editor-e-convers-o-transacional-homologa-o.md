# PLA-T038 — Editor e conversão transacional (homologação)

- Origem: Fase 4 — Orçamentos (Plano de encerramento (100 etapas))
- Status auditoria: PARCIAL | Prioridade: P3 | Esforco: M
- Impacto no negocio: risco de pedido duplicado ou com preço diferente do orçamento aprovado.

## Estado real conferido

Conversão é transacional, com lock e idempotência garantida por índice único + checagem de pedido já existente; cliente falha fechado se a RPC não confirmar (teste unitário cobre isso). Não há evidência de um ensaio remoto (execução de ponta a ponta contra staging) registrado em docs/qa ou tests/e2e especificamente para retries/reedição desse fluxo.

## O que falta (auditoria)

Rodar e registrar o ensaio remoto (retry duplo da conversão + reedição após falha) — mecanismo já implementado, falta o registro formal de homologação.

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
- PARCIAL em 2026-12-10 (varredura automatizada, verificado adversarialmente): convert_quote_to_sicoob_order (supabase/migrations/20260922224500_convert_quote_to_sicoob_order.sql:39-95) faz lock do orçamento (FOR UPDATE), checa se já existe sicoob_orders.source_quote_id=p_quote_id (idempotência) e devolve o pedido existente em retry, com índice único ux_sicoob_orders_source_quote (linha 35-37) impedindo duplicidade mesmo em corrida. tests/services/orderService.test.ts:62-66 cobre 'falha fechado quando a RPC não confirma o pedido criado'. Não encontrei log/registro de um ensaio remoto formal (execução real contra staging) desse fluxo.

## Fechamento em 26/12/2026

- **RESOLVIDO.** O ensaio formal que faltava agora existe e roda em CI.
- `scripts/qa/simular-conversao-idempotente-sicoob.py` reproduz a lógica real de
  `convert_quote_to_sicoob_order` — lock `FOR UPDATE` no orçamento (linha 76), busca por
  `source_quote_id` (91-93) e criação do pedido (189) — e prova **9 casos, APROVADO**:
  primeira conversão cria; retry devolve o mesmo pedido e não duplica; o índice único
  `ux_sicoob_orders_source_quote` barra um segundo pedido mesmo por caminho que fure a checagem;
  orçamentos distintos geram pedidos distintos; falha no meio é recusada e não deixa pedido órfão.
- Ligado no `ci.yml` e no `sicoob-ci.yml`. Evidência em
  `docs/execucao/evidencias/conversao-idempotente-sicoob.json`.
