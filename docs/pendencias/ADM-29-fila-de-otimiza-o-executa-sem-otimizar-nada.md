# ADM-29 — Fila de otimização "executa" sem otimizar nada

- Origem: Dev tools, telemetria e IA (administração) (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: M
- Impacto no negocio: o painel marca otimizações como "feitas" sem que nada tenha sido feito.

## Estado real conferido

**RESOLVIDO como honestidade de comportamento.** O `runOne` da fila de otimização não fecha mais item como
`done` sem ter otimizado nada: sem executor no projeto, ele marca `skipped` com `reason: no_executor` e **para o
loop com aviso**. Entrega original na PR #506.

A ficha oferecia duas saídas: implementar as ações ou rotular. O código escolheu a segunda de forma verificável,
que é a certa — inventar um "otimizador" que não otimiza era exatamente o defeito relatado. Item marcado como
feito sem efeito é pior que fila vazia, porque esconde a falta de trabalho real.

## O que falta (auditoria)

Nada. Nada pendente. A fila não mente: item que não foi otimizado aparece como `skipped`, com motivo.

## Camadas afetadas

- src/services/optimization-queue (runOne), PR #506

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
