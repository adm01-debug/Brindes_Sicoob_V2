# PLC-61 — Importação assistida da distribuição (destinos e quantidades por planilha)

- Origem: G. Lacunas de produto Sicoob registradas nas revisões de 24/09, 27/09 e 28/09 que seguem abertas (Planos de melhorias e correções)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: M
- Impacto no negocio: a distribuição para muitas unidades precisa ser digitada à mão.

## Estado real conferido

IMPLEMENTADO — mesma funcionalidade da SIC-132, entregue por ela.

Este cartão e a SIC-132 descrevem a mesma lacuna por dois caminhos: a SIC-132
veio do fluxo de logística, este veio das revisões de 24/09-28/09. Conferido
item a item contra o que foi entregue:

| O que este cartão pede | Onde está |
| --- | --- |
| modelo | `distributionTemplateRows(items)` e o botão "Baixar modelo", que gera o XLSX com os itens do pedido já preenchidos |
| validação por linha | `parseDistributionCsv` + `avaliarLinha` em `src/lib/sicoob/orderDistribution.ts` — cada linha recebe ok/erro com motivo |
| prévia | `previewDistributionImport` e `DistributionImportPanel`, com tabela por item e PA e resumo de saldo |
| confirmação atômica | `previewToDestinations` + `rowsToDestinationPayload`; a gravação continua em `distribute_sicoob_order_items`, que já é transacional |

O único item que não é literalmente "atômico" no cliente é o salvamento, e isso
é de propósito: a RPC do banco já aplica tudo ou nada, e uma prévia que falha
não grava nada.

## O que falta (auditoria)

nada — ver SIC-132 para a implementação completa.

## Camadas afetadas

- Ver SIC-132.

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- Ver SIC-132.

## Verificação executada

- Ver SIC-132: `tests/lib/sicoob/order-distribution-preview.test.ts` — **17/17 verdes**, typecheck e lint limpos.

## Estado final

- PRONTO (entregue pela SIC-132)
