# FE-091 — Filtro de pedidos: botão "Aplicar" sem ação

- Origem: 9. Pedidos e gestão de compras (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: atrito pequeno.

## Estado real conferido

src/components/orders/OrderFilters.tsx:222-224 mostra o botao 'Aplicar' com onClick={() => setFiltersOpen(false)}; o comentario na linha 52 explica que os campos ja aplicam ao mudar e 'Aplicar' so confirma e fecha o popover. O clique deixou de ser morto.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): src/components/orders/OrderFilters.tsx:222-224: o botao 'Aplicar' tem onClick={() => setFiltersOpen(false)}, fechando o popover (os campos ja aplicam ao mudar, conforme comentario na linha 52).
