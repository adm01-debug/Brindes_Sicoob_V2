# FE-082 — Insight de margem vs. histórico do vendedor não exibido

- Origem: 8. Orçamentos (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: o vendedor não percebe que está dando desconto acima do seu padrão.

## Estado real conferido

src/components/quote/MarginInsightBadge.tsx esta importado e usado dentro de src/components/quotes/QuoteBuilderSummaryColumn.tsx (grep confirma a referencia ao componente nesse arquivo), ao lado do aviso de limite de desconto, conforme ja documentado em docs/execucao/lacunas-funcionalidades-2026-10-11/05-frontend-nucleo.md:433-441 (Status: RESOLVIDO).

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): MarginInsightBadge.tsx e importado/usado em src/components/quotes/QuoteBuilderSummaryColumn.tsx (grep confirma match em ambos os arquivos).
- CORRIGIDO em 2026-12-31: a conferência acima viu só o import. `QuoteBuilderPage.tsx` nunca passava `profit`/`marginPercent`, então o selo não aparecia. Ligado via `useInternalMargin` (vendedor, supervisor e dev), sem frete no lucro e com a mediana calculada sobre custo real.
