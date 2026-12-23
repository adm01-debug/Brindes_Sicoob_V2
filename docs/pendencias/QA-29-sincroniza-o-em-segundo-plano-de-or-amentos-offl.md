# QA-29 — Sincronização em segundo plano de orçamentos offline

- Origem: F. PWA (Testes, CI e infraestrutura)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: M
- Impacto no negocio: um orçamento feito sem conexão não é recuperado automaticamente.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

fila local de orçamentos e reenvio.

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

## Implementação (dev sênior, branch copilot/chore-stub5-241223-2000)

Antes: quando `QuoteService.create` falhava, `useQuotes.createQuote` só mostrava um toast de erro e o
rascunho voltava para a tela. Fechar a aba nesse estado perdia o orçamento.

Agora:

- `src/lib/quoteOutbox.ts` — caixa de saída pura, mesmo padrão do `crmSyncQueue`: `localStorage` com
  fallback em memória, uma entrada por `idempotencyKey`, teto de 5 tentativas
  (`MAX_QUOTE_OUTBOX_ATTEMPTS`) e espera progressiva de 15s → 60s → 5min → 15min.
  `isNetworkFailure` só classifica como rede o que é rede: `TypeError` de `fetch`, `navigator.onLine === false`
  e mensagens de transporte. Erro de negócio (permissão, validação) continua indo para a tela.
- `src/hooks/quotes/useQuoteOutboxRetry.ts` — varre a cada 60s e no evento `online`, reenvia com a
  **chave de idempotência original**, então reenviar nunca duplica o orçamento.
- `src/hooks/quotes/useQuotes.ts` — `createQuote` guarda na fila quando a falha é de rede e avisa
  "Sem conexão: orçamento guardado e será enviado sozinho".
- `clearQuoteOutbox` é chamado no logout para não enviar orçamento de um usuário como outro.

Dois defeitos foram encontrados pelos testes e corrigidos: `null`/`undefined` eram tratados como falha de rede,
e erros do Supabase (objeto com `message`, não `Error`) caíam em `"[object Object]"` e nunca entravam na fila.

Testes: `tests/lib/quote-outbox.test.ts` (10) e `tests/hooks/useQuoteOutboxRetry.test.ts` (4) — 14/14 verdes.
`tsc --noEmit` limpo, `eslint` 0 erros.
