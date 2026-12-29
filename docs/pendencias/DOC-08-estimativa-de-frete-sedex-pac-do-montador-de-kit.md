# DOC-08 — Estimativa de frete SEDEX/PAC do montador de kits é tabela fixa

- Origem: Tema A — README.md (raiz) e visão geral (Documentação funcional)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: M
- Impacto no negocio: o cliente recebe valor de frete inventado; risco de margem negativa ou de perder a venda.

## Estado real conferido

**RESOLVIDO — cotação real, com nome de transportadora.** A tabela fixa foi substituída por consulta.

| Peça | Onde |
| --- | --- |
| Estado | `FreightEstimator.tsx:253` — `useState<CotacaoTransportadora[]>`, começa vazio |
| Consulta | `:263` — a promise entrega `{ cotacoes }` e popula a lista a partir do CEP de destino |
| Lista real | `RealTariffQuotes` (`:126-152`) mostra até 3 e expande para "Ver todas (N)"; cada item tem nome de transportadora e valor |
| Sem tarifa | `:322` — quando o CEP foi informado, a consulta terminou e a lista está vazia, a tela diz isso em vez de mostrar número inventado |
| Orçamento | `:277` — `destinoParaOrcamento` só devolve valor quando há destino; sem CEP, nada é lançado no orçamento |
| Onde aparece | montado em `KitSummary.tsx:89` e em `KitBuilderPage.tsx:705` |

O caso perigoso (orçamento com frete estimado apresentado como definitivo) não acontece: sem destino não há valor.

## O que falta (auditoria)

Nada. Cotação real por CEP, com aviso quando não há tarifa.

## Camadas afetadas

- src/components/kit-builder/FreightEstimator.tsx:253,263,277,320,322, src/components/kit-builder/KitSummary.tsx:89

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- 

## Estado final

- RESOLVIDO
