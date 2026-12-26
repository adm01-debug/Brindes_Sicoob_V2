# DOC-09 — Deep linking do catálogo não inclui o modo de visualização

- Origem: Tema A — README.md (raiz) e visão geral (Documentação funcional)
- Status auditoria: RESOLVIDO — conferido no codigo | Prioridade: P3 | Esforco: P
- Impacto no negocio: um link compartilhado não abre na mesma visualização (impacto pequeno).

## Estado real conferido

**RESOLVIDO.** `src/lib/catalog-url-aliases.ts:68` le `view`, `viewMode` ou `modo` e traduz pelos
`VIEW_MODE_ALIASES`; `src/hooks/useCatalogState.ts:159` le os aliases e `:229` aplica
`display.setViewMode(viewMode)` uma unica vez (`urlAliasesApplied`), guardando a escolha. A tela de catalogo
que usa esse estado herda o comportamento, entao o `view` chega serializado à URL nas duas.

## O que falta (auditoria)

serializar `view` na URL nas duas telas de catálogo.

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
