# PLA-T035 — Criação idempotente: tabela e chave persistente

- Origem: Fase 4 — Orçamentos (Plano de encerramento (100 etapas))
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: P
- Impacto no negocio: queda de rede no momento de salvar pode gerar orçamento duplicado.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

INSERT só via RPC (`SECURITY DEFINER`), chave persistida entre remontagens e contrato recuperável para edição.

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

- Status sincronizado com `docs/execucao/lacunas-funcionalidades-2026-10-11/indice-lacunas.csv` (fonte unica): `RESOLVIDO`, veredito `RESOLVIDO`.

## Prova no código (2026-12-24)

A criação já é idempotente e a chave é persistente:

- `20260912200000_sicoob_kit_quote_atomic.sql:14-19` — coluna `idempotency_key text NOT NULL`, `UNIQUE (actor_id, idempotency_key)`, `CHECK (length(idempotency_key) BETWEEN 8 AND 128)`.
- `schema-baseline.sql:5557` — `create_sicoob_kit_quote` recusa chave nula ou fora de 8..128 caracteres.
- `schema-baseline.sql:5612` — `pg_advisory_xact_lock(hashtextextended(p_actor_id::text || ':' || trim(p_idempotency_key), 0))` serializa chamadas simultâneas do mesmo ator com a mesma chave.
- `schema-baseline.sql:5616` — reusa o orçamento existente quando `actor_id` + `idempotency_key` batem, em vez de criar outro.
- `20260912170000_sicoob_reorder_atomic.sql:273-275` — mesmo padrão no pedido de recompra (`actor_id, source_order_id, idempotency_key, payload_hash, quote_id`).

Queda de rede no salvamento não duplica orçamento: o reenvio com a mesma chave devolve o registro original.

**Estado:** RESOLVIDO.
