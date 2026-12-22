# PLB-10 — Tributos incluídos ou pendentes na proposta

- Origem: Personalização, custo e prazo (Plano original, benchmark e backlog)
- Status auditoria: NAO_INICIADA | Prioridade: P1 | Esforco: M
- Impacto no negocio: a cooperativa aprova um valor sem saber se ele inclui impostos.

## Estado real conferido

IMPLEMENTADO em 03/12/2026 (migration `20261203040000_plb10_tributos_declarados_na_proposta.sql`) e conferido
em 22/12/2026. A ficha estava dessincronizada.

Caminho completo, sem inventar alíquota (PLB-58 continua bloqueada — a proposta **declara** a situação em vez
de calcular imposto):

| Camada | Onde |
|---|---|
| Banco | `quotes.taxes_included text[]`, `quotes.taxes_pending text[]`, `quotes.tax_note` + constraint `quotes_taxes_included_sem_vazio` |
| Entrada | `src/components/quotes/builder/CommercialConditions.tsx:88` (`TaxConditions`) |
| Normalização | `src/lib/taxSituation.ts` (`parseTaxList` / `formatTaxList`) → `useQuoteBuilderState.ts:332` |
| PDF | `src/components/pdf/proposal/ProposalTaxes.tsx`, renderizado em `PropostaComercialTailwind.tsx:62` |
| Tela do orçamento | `src/pages/QuoteViewPage.tsx:42` (`quoteTaxState`) |
| WhatsApp | `src/components/quotes/QuoteWhatsAppShare.tsx:41` — mesma função do PDF, para não divergir |
| Teste | `tests/lib/tax-situation.test.ts` — 10/10 |

Quando nada é informado, a proposta escreve "Não informado nesta proposta. Confirme com o vendedor antes de
aprovar" — que é exatamente o critério da ficha.

## O que falta (auditoria)

mostrar na proposta quais tributos estão incluídos e quais faltam calcular. A regra fiscal depende de decisão (PLB-58).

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

- IMPLEMENTADO (confirmado com 10/10 em `tests/lib/tax-situation.test.ts`)
