# FE-112 — Rascunho do orcamento perdia 14 campos e trocar de orcamento herdava o anterior

- Origem: Auditoria de PRs descartadas (18/12/2026) — PR #112, fechada sem merge
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: M
- Impacto no negocio: tres perdas no construtor de orcamento, todas silenciosas. O vendedor reabria um
  rascunho e achava que tinha tudo (o toast dizia "Rascunho restaurado!"), mas as condicoes comerciais
  voltavam em branco; abrindo outro orcamento na mesma aba, via dados do cliente anterior na tela do
  cliente novo; e o orcamento gerado pelo simulador nao dizia onde a gravacao entra.

## Estado real conferido (18/12/2026)

Medido em `origin/main`. A refutacao adversarial do achado da PR #112 nao o derrubou.

### 1. O rascunho guardava 8 de 22 campos

`src/pages/QuoteBuilderPage.tsx` (antes do fix) persistia
`clientId, validUntil, discountType, discountValue, notes, internalNotes, items, tags`, e
`restoreQuoteDraft` restaurava exatamente esses 8. Ficavam de fora, embora a tela os edite:
`contactId, companyInfo, contactInfo, validityDays, negotiationMarkup, campaignId, paymentTerms,
deliveryMode, deliveryDate, deliveryTime, shippingType, shippingCost, taxesIncluded, taxesPending`
— 14 campos.

Agravante: `QuoteAutoSave.tsx:299` detecta mudanca por `JSON.stringify(data)`. Campo que nao estava no
objeto nao marcava o rascunho como alterado, entao mexer na condicao de pagamento nem disparava
autosave. E o toast "Rascunho restaurado!" era o mesmo, com ou sem os campos.

### 2. Trocar de orcamento na mesma montagem herdava o anterior

`src/hooks/quote/useQuoteInitialization.ts` — os `applyQuote*` so atribuiam quando o campo vinha
preenchido:

```ts
if (quote.payment_terms) setters.setPaymentTerms(quote.payment_terms);
if (quote.items) setters.setItems(quote.items);
if (!quote.delivery_time) return;
```

Abrindo o orcamento B depois do A sem desmontar a tela, B ficava com a empresa, o contato, o desconto, o
markup, o pagamento, o frete, a campanha, os itens, as etiquetas e a entrega de A. `applyQuoteIdentity`
ja atribuia sempre, com default explicito (`fallback(...)`), e o `setContactId("")` ja tinha sido
corrigido antes pelo mesmo motivo — o resto do arquivo nao tinha acompanhado.

### 3. Importacao do simulador jogava fora a localizacao da gravacao

`StepComparison.tsx:88-93` manda a `Personalization` inteira do wizard, com
`location: { locationName, locationCode }` e `pricing.budgetCode`.
`mapSimulatorPersonalization` lia so `technique`, `specs` e os tres precos, e **nunca escrevia `notes`**,
apesar de o campo existir (`src/hooks/quotes/quoteTypes.ts:19`). O caminho manual ja grava essa nota, com
formato definido em `src/components/quotes/QuoteProductCustomization.tsx:36-37`.

## O que foi feito

1. `montarRascunhoDoOrcamento(state)` passa a ser a lista unica dos campos do rascunho (22), e
   `restoreQuoteDraft` restaura todos, com default por tipo. A data de entrega volta do JSON como `Date`.
   As duas funcoes sao exportadas so para o teste poder fechar o ciclo de ida e volta.
2. Todos os `applyQuote*` passam a atribuir sempre, com default explicito — mesmo padrao de
   `applyQuoteIdentity`. Orcamento sem desconto zera o desconto; sem entrega volta para `prazo` com a data
   largada; sem itens/etiquetas/campanha zera.
3. `mapSimulatorPersonalization` monta `notes` no mesmo formato do caminho manual
   (`Frente — SERI-02 | 8×5cm`), a partir de `location.locationName` e `pricing.budgetCode` (com
   `location.locationCode` como alternativa). Sem localizacao, nao inventa nota.

Testes: `tests/pages/quote-builder-rascunho-completo.test.ts` (5 casos, ida e volta por JSON) e
`tests/hooks/useQuoteInitialization.troca-de-orcamento.test.tsx` (6 casos).

## Evidencia verificada

- `npx vitest run` nos dois arquivos novos → **11 passed**.
- Regressao provada, nao suposta: revertendo `useQuoteInitialization.ts`, **5 dos 6** casos de troca de
  orcamento falham (o 6o e o caso negativo, que passa dos dois lados).
- `npx vitest run tests/pages tests/components/quotes` → **68 arquivos, 386 testes, 0 falha**.
- `node scripts/tscheck-files.mjs` nos 4 arquivos → `0 erro(s)`.
- `npm run lint:baseline` → `✅ Nenhuma regressao de lint nos arquivos alterados`.
- `npm run typecheck:baseline` → `Total atual: 0 / baseline: 0`.

## Estado final

RESOLVIDO — as tres perdas da PR #112 recuperadas e cobertas por teste.
