# PLA-T065 — Previsão e prazo de reposição

- Origem: Fase 7 — Catálogo, kits e recompra (Plano de encerramento (100 etapas))
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: P
- Impacto no negocio: prazo prometido ao cliente pode ser fantasioso.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

buffer configurável, descarte de datas vencidas e exibição de incerteza.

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

- RESOLVIDO em 26/12/2026. Os três pontos da auditoria estavam em estágios diferentes e
  cada um foi conferido no código, não no papel.

| Ponto | Antes | Depois |
|---|---|---|
| Descarte de datas vencidas | **já existia** — `sourceEntries` (`useKitStockForecast.ts:108-118`) filtra `date >= hoje`; foi coberto pelo SIC-091 | mantido, com teste próprio sob buffer maior |
| Buffer configurável | `BUFFER_DAYS = 3` constante usada em 3 pontos do cálculo | `bufferDays` por chamada, padrão 3; valor inválido (`NaN`, negativo) cai no padrão em vez de gerar data inválida |
| Exibição de incerteza | não existia: o card mostrava a data e o buffer, e uma reposição que escorregava aparecia como número firme | `KitStockForecast.incertezas[]` + bloco "O que essa data ainda não garante" no card |

### O que a incerteza diz

- Item **sem** reposição prevista: `"<item>: sem reposição prevista — a data final pode escorregar."`
- Reposição que chega **depois** da folga (`incertezaDias`, padrão 7): `"<item>: reposição só chega em AAAA-MM-DD, depois da folga de N dias."`
- Item com reposição dentro da folga: silêncio — a data é firme e ressalvar tudo viraria ruído.

### Prova

- `tests/hooks/useKitStockForecast.test.ts` — **13/13**. Seis casos novos em
  "buffer configurável e incerteza declarada (PLA-T065)": padrão 3 (data `2099-01-13`
  preservada, é o que o SIC-091 já esperava), buffer 5 desloca para `2099-01-15`,
  buffer 0 entrega a data bruta `2099-01-10`, `NaN` cai no padrão, entrada vencida de
  2020 continua descartada e não vira incerteza, e incerteza aparece só quando a
  reposição passa da folga.
- `tests/components/kit-builder/KitStockForecastCard.incerteza.test.tsx` — **3/3**:
  card mostra a data sem bloco quando não há ressalva, lista cada incerteza e repassa
  o `bufferDays` recebido por prop ao hook (não usa a constante interna).
- `npx tsc --noEmit -p tsconfig.app.json` → exit 0.

### Wiring

`KitStockForecastCard` recebe `bufferDays?: number` e repassa; `KitBuilderPage` continua
chamando sem prop e por isso herda os 3 dias — nenhuma tela mudou de comportamento por
padrão. Quem quiser endurecer a folga (peça importada, por exemplo) passa a prop. O
`incertezaDias` também é opcional e hoje fica no padrão 7.
