# ADM-38 — "Criar orçamento com sugestões" perde cliente e itens

- Origem: BI (`/ferramentas/bi`) — origem dos números (tarefa 4) (Admin, BI e IA)
- Status auditoria: PARCIAL | Corrigido em PR (branch claude/fix-adm38-prefill-orcamento) | Prioridade: P1 | Esforco: P
- Impacto no negocio: o atalho "do insight ao orçamento" abre um orçamento em branco.

## Estado real conferido

IMPLEMENTADO em PR: o modal do BI envia `clientId` + `productIds`, mas o QuoteBuilder so lia `client_id` e `product_id|products|produto|items[]`, e aplicava o cliente apenas quando havia itens resolvidos. Agora `quote-url-prefill.ts` reconhece `productIds` e `clientId`, e `useQuoteUrlPrefill.ts` aplica o cliente mesmo sem itens, alem de disparar o prefill para `productIds`. Prova: tests/hooks/quote/quote-url-prefill-bi.test.ts (3 de 3 falham no arquivo antigo).

## O que falta (auditoria)

prefill do Quote Builder por query string e mapear as sugestões para produtos reais do catálogo.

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
