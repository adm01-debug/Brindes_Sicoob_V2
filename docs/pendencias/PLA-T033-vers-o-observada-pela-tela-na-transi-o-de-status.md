# PLA-T033 — Versão observada pela tela na transição de status

- Origem: Fase 4 — Orçamentos (Plano de encerramento (100 etapas))
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: um gestor pode aprovar uma versão do orçamento que mudou segundos antes.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

transportar `row_version` da tela até a RPC e oferecer "recarregar, comparar, reaplicar".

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

- RESOLVIDO em 26/12/2026.

### Causa

`quoteStatusTransition.ts` lia `row_version` do banco **imediatamente antes** da RPC e
descartava qualquer versão que a tela tivesse em mãos. A conferência existia, mas era
cega: se outra pessoa salvasse o orçamento entre o carregamento da tela e o clique, a
RPC recusava; o usuário via `"Erro ao finalizar orçamento"` ou `"Não foi possível
reabrir o orçamento"` — sem saber que a tela mostrava outra versão. No caminho da
aprovação o risco é maior: o PDF é gerado a partir do que a tela tem, então aprovar
"por cima" significa arquivar como aprovada uma proposta que mudou.

### O que mudou

| Antes | Depois |
|---|---|
| versão só conferida pelo servidor | `observedVersion` opcional nos dois serviços: divergiu da gravada → para **antes** da RPC |
| erro genérico | `QuoteVersionConflictError` tipado (`code: "QUOTE_VERSION_CONFLICT"`), com `expectedVersion` e `currentVersion` |
| nenhuma comparação exposta | `detectVersionConflict()` pura, testável sem rede |
| usuário sem saída | o toast oferece **Recarregar**, em vez de "tente novamente" |

### Wiring (ponta a ponta)

- `QuoteViewPage` → `PdfGenerationDialog quoteRowVersion={quote.row_version}` → aprovação.
- `QuoteViewPage` → `ReopenExpiredQuoteButton rowVersion={quote.row_version}` → reabertura.
- Sem `observedVersion` (chamada que não tem a tela) o comportamento antigo é preservado:
  ler e agir na hora continua válido.

### Prova

- `tests/services/quoteStatusTransition.test.ts` — seis casos novos: aprova com versão
  igual, **para antes da RPC** com versão diferente, identifica por tipo e não por
  texto, bloqueia aprovação de PDF sobre outra versão, mantém o caminho antigo sem
  versão observada, e `detectVersionConflict` só acusa com as duas versões conhecidas.
- `tests/components/quotes/` — **20 arquivos, 92/92** (inclui o botão de reabrir com o
  4º argumento novo).
- `npx tsc --noEmit -p tsconfig.app.json` → exit 0.

- Status sincronizado com `docs/execucao/lacunas-funcionalidades-2026-10-11/indice-lacunas.csv` (fonte unica): `RESOLVIDO`, veredito `RESOLVIDO`.
