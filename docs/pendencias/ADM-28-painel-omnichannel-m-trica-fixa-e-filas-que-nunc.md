# ADM-28 — Painel "Omnichannel": métrica fixa e filas que nunca andam

- Origem: Notificações e configurações (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: indicador de saúde inventado.

## Estado real conferido

RESOLVIDO: A taxa fixa de 99,4% foi removida; `successRate(logs)` calcula sobre os logs reais e mostra "Sem dados" quando nao ha envio. PR #507.

NAO IMPLEMENTADO

## O que falta (auditoria)

calcular a taxa a partir de `notification_logs` e restringir a tela a admin/dev.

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
