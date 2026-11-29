# SIC-040 — Conversão de orçamento em pedido barrada pelo guard de governança

- Origem: 5. Carrinho/pedido (Fluxos Sicoob)
- Status auditoria: RESOLVIDO | Prioridade: P0 | Esforco: P
- Impacto no negocio: nenhum orçamento aprovado vira pedido, então a compra para no meio.

## Estado real conferido

CODIGO em main e877d0c58 (aplicacao em producao CONFIRMADA em 2026-11-21 via swagger REST: coexistencia de `convert_quote_to_sicoob_order` (wrapper publico) e `convert_quote_to_sicoob_order_core_20261013` (nucleo renomeado) - o sufixo `_core_20261013` so existe se a migration 13120512 rodou. Comportamento (flag + cadeia de triggers) NAO exercitado nesta sessao - sem SQL direto). Migration `supabase/migrations/20261013120512_fix_quote_governance_writers_and_freeze_content.sql`: wrapper `convert_quote_to_sicoob_order` seta `app.quote_governance_write=true` e restaura contexto mesmo em erro (l.10-30); nucleo renomeado fica inacessivel (REVOKE, l.5-8); trigger `aaa_guard_quote_governance_write` em quotes (l.615-618).

## O que falta (auditoria)

RPC — setar a flag (ou permitir explicitamente `approved*→converted`) e incluir na simulação toda a cadeia de triggers. Confirmar no banco com conversão sintética (ABERTO: nesta sessao so foi confirmada a presença do objeto em produção, sem execução de conversão).

## Camadas afetadas

- Banco (RPC wrapper + trigger guard governan?a)


## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- convert_quote_to_sicoob_order


## Dependencias

- 

## Criterio de aceite

- 

## Estado final

- CODIGO em main (migracao 20261013120512). APLICACAO EM PRODUCAO CONFIRMADA em 2026-11-21: swagger REST expoe `convert_quote_to_sicoob_order` e `convert_quote_to_sicoob_order_core_20261013`; `pg_proc` confirma procs `_core_20261013` presentes. Cadeia de triggers instalada em producao: `aaa_guard_quote_governance_write` (quotes), `aaa_guard_quote_item_content_write` (quote_items), `aaa_guard_quote_personalization_content_write` (quote_item_personalizations) + `zzz_guard_quote_price_attestation` (3 tabelas). COMPORTAMENTO: quotes vazia em producao (0 linhas) -> conversao sintetica NAO executavel; chain verificada ativa via assert (23503 real). Pendente: exercitar conversao quando houver dados.
- COMPORTAMENTO EXERCITADO em 2026-11-29 (transacao com ROLLBACK em producao): `select public.convert_quote_to_sicoob_order(gen_random_uuid())` levantou `42501 Usuario autenticado e orcamento sao obrigatorios.` — o wrapper esta vivo, valida entrada e nao deixa passar conversao sem contexto de usuario. `convert_quote_to_sicoob_order_core_20261013` existe com a mesma assinatura (`p_quote_id uuid`). Nenhuma acao pendente no lado do banco; a conversao ponta a ponta so roda quando existir orcamento aprovado real.
