# FE-097 — Histórico de aprovações Sicoob (página) órfão

- Origem: 9. Pedidos e gestão de compras (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: não há consulta consolidada de decisões passadas.

## Estado real conferido

Roteada em `/orcamentos/historico-aprovacoes` (src/routes/config/quotes.ts:35-38) e linkada em `QuotesListPage.tsx`; não existe duplicidade.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): A página `src/pages/quotes/QuoteApprovalHistoryPage.tsx` está roteada em `/orcamentos/historico-aprovacoes` (src/routes/config/quotes.ts:35-38, com comentário explicando que a rota precisa vir antes da rota dinâmica `:id`) e é linkada a partir de `src/pages/QuotesListPage.tsx`. Não é mais órfã — não existe outra página 'histórico de aprovações' duplicada sem rota.
