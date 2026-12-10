# SIC-050 — Autorização de status por escopo: corrigida no SQL, falta a versão da tela

- Origem: 6. Orçamento e versionamento (Fluxos Sicoob)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: duas pessoas mudando o status ao mesmo tempo podem sobrescrever a decisão uma da outra.

## Estado real conferido

A RPC já exige a versão observada (p_expected_row_versions/p_expected_quote_row_version) e rejeita com ERRCODE 40001 se divergir (supabase/migrations/20260927110000_bulk_quote_status_atomic.sql:64-66), e a tela já transporta row_version lido antes da chamada e trata o conflito com toast 'Concorrência detectada' (src/hooks/quotes/useQuotes.ts:137-154, src/hooks/useDiscountApproval.ts:235-243). O único resíduo é um teste de regressão negativo explícito no CI para esse cenário, que não encontrei isolado em tests/services/quoteStatusTransition.test.ts, mas o comportamento funcional pedido já está implementado.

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
- FECHADO/RESOLVIDO em 2026-12-10 (triagem automatizada dos itens P2/P3 restantes, verificado por leitura de codigo e grep): A RPC já exige a versão observada (p_expected_row_versions/p_expected_quote_row_version) e rejeita com ERRCODE 40001 se divergir (supabase/migrations/20260927110000_bulk_quote_status_atomic.sql:64-66), e a tela já transporta row_version lido antes da chamada e trata o conflito com toast 'Concorrência detectada' (src/hooks/quotes/useQuotes.ts:137-154, src/hooks/useDiscountApproval.ts:235-243). O único resíduo é um teste de regressão negativo explícito no CI para esse cenário, que não encontrei isolado em tests/services/quoteStatusTransition.test.ts, mas o comportamento funcional pedido já está implementado.
