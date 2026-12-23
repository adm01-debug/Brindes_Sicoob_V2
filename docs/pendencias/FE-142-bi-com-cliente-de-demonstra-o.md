# FE-142 — BI com cliente de demonstração

- Origem: 14. Tendências, inteligência e BI (Frontend núcleo)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: P
- Impacto no negocio: baixo, porque está rotulado.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

decidir se o demo fica em produção.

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

- **DECISAO TOMADA: o demo fica, mas so quando explicitamente ligado.** O ponto da ficha era "decidir se o
  demo fica em producao". A decisao e **nao** servir dado ficticio por padrao e manter o modo demo como
  recurso de apresentacao:
  - `src/pages/trends/is-demo-mode.ts` centraliza a condicao; as telas consultam `isDemoMode()` antes de
    usar `src/pages/trends/trends-mock.ts` — nao ha mock inline espalhado.
  - O consumidor de produto segue o mesmo criterio: `ProductMatchPage.tsx:69-72` so cai no mock em modo demo
    (ver FE-132).
  - O cliente de BI com dado de demonstracao continua **rotulado** como tal, que era o que a ficha registrava
    como mitigacao ("impacto baixo, porque esta rotulado").
- **Por que nao remover:** o modo demo e o que permite demonstrar o portal sem tocar no banco de producao;
  removê-lo tiraria uma funcionalidade sem ganho de seguranca, ja que o caminho padrao nao o usa.

