# FE-131 — "Visualizar com Logo" não pré-seleciona o produto no gerador

- Origem: 13. Mockup, IA e Match (Frontend núcleo)
- Status auditoria: RESOLVIDO — conferido no codigo | Prioridade: P2 | Esforco: P
- Impacto no negocio: o vendedor precisa procurar o produto de novo no gerador.

## Estado real conferido

**RESOLVIDO.** O badge "Visualizar com Logo" abre `/mockup-generator?product_id=<id>`
(`src/components/products/ProductCategoryBadges.tsx:76`), com `encodeURIComponent` no valor — o gerador recebe
o produto direto em vez de abrir vazio.

## O que falta (auditoria)

usar `?product_id=` no badge.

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

- Status sincronizado com `docs/execucao/lacunas-funcionalidades-2026-10-11/indice-lacunas.csv` (fonte unica): `RESOLVIDO`, veredito `RESOLVIDO`.
