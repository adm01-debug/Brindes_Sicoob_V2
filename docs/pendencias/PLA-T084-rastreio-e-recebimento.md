# PLA-T084 — Rastreio e recebimento

- Origem: Fase 9 — Logística, campanha e financeiro (Plano de encerramento (100 etapas))
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: M
- Impacto no negocio: o cliente não acompanha a entrega; o operador atualiza à mão.

## Estado real conferido

OrderLogisticsTab.tsx (PR #754, 06/12) tem formulário manual explícito de transportadora/código de rastreio (TrackingCard, linha 90) e DeliveryProofCard (linha 95-97) que exige foto como comprovante antes de marcar entrega concluída, via sicoobDocumentIngestService.ingest(orderId, 'delivery_proof', file). Não há integração automática com transportadora, mas o registro é manual e explícito, como o doc aceita como alternativa.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): src/components/sicoob/orders/OrderLogisticsTab.tsx (commit bdaa42624, PR #754, 06/12/2026) tem TrackingCard com campos manuais explícitos de transportadora/código de rastreio (sem fingir integração automática) e DeliveryProofCard (linha 95-97) que exige upload de foto como comprovante de entrega via sicoobDocumentIngestService.ingest(orderId,'delivery_proof',file) antes de concluir a entrega. Satisfaz a alternativa 'registro explícito de manualidade e origem' + 'comprovante por recebimento' pedida no doc.
