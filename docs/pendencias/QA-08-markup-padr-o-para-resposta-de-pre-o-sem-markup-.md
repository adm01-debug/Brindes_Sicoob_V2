# QA-08 — Markup padrão para resposta de preço sem markup (teste desligado aguardando implementação)

- Origem: A. Testes unitários (Vitest / Deno) (Testes, CI e infraestrutura)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: P
- Impacto no negocio: um orçamento cuja tabela não traga markup pode sair com margem indefinida.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

implementar o default no adapter e reativar o teste.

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

---

## Fechamento (auditoria 2026-12-24)

Entregue por sessão anterior e **conferido com execução**, não por leitura.

| O que a ficha pedia | Estado real |
| --- | --- |
| default no adapter para markup ausente | `src/lib/personalization/adapters/price-response.adapter.ts:145` define `withDefault` e `:51` mapeia `markup_percent: 'markup_pct'`; o campo nunca sai `undefined` |
| reativar o teste | `tests/lib/personalization/adapters/price-response.adapter.test.ts:161-173` — o `it('garante markup default quando ausente no payload')` já está ativo (sem `skip`) e afirma `0`, não `undefined` |

**Verificação executada:** `npx vitest run tests/lib/personalization/adapters/price-response.adapter.test.ts`
→ **13/13 passaram** (1 arquivo). O caso "payload sem markup" é um deles.

O risco de negócio que a ficha descreve — orçamento sair com margem indefinida — está coberto: sem
markup no payload, o valor é `0` explícito, e `cost_setup` também.
