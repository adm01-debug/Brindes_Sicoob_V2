# FE-007 — Command palette (⌘K) com destinos e ações sem efeito

- Origem: 1. Rotas e navegação (Frontend núcleo)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: P
- Impacto no negocio: o atalho "power user" leva a erros e ações mortas.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

apontar para rotas reais ou criá-las (técnicas, datas comemorativas, relatórios, ajuda), implementar a exportação e a folha de atalhos, preencher `path` e unificar o ⌘K.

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

- **PRONTO (conferido em codigo e teste).** Dos tres pontos da ficha, os tres estao fechados na `main`:
  1. **Destinos reais.** Todas as 13 rotas citadas em `commandActions.tsx` existem nos modulos de
     `src/routes/config/` ou em `App.tsx` (167 rotas no total) — conferido `/filtros`, `/novidades`,
     `/colecoes`, `/estoque`, `/ajuda`, `/relatorios/sicoob`, `/admin/cadastros`, `/admin/temas`,
     `/comparar`, `/simulador`, `/orcamentos/novo`, `/orcamentos` e `/`.
  2. **Atalhos que respondem.** `GlobalCommandBar.tsx:99-114` mapeia cada `shortcut` anunciado para a acao
     correspondente; antes so Ctrl/Cmd+K respondia e o resto da folha era morta. O comentario no codigo
     registra a correcao.
  3. **Ancora `#atalhos`.** `navigate` do react-router ignora o fragmento, entao `/ajuda#atalhos` abria o topo
     e a acao parecia morta; `:68-80` resolve isso explicitamente. A secao existe em
     `HelpCenterPage.tsx:109` (`<Card id="atalhos">`) e `:214` (`#atalhos-rapidos`).
  4. **`path` preenchido** em toda acao de navegacao, o que alimenta `filterByRoutePermission` (RBAC).
- **Exportacao:** "Salvar pagina como PDF" e "Imprimir" chamam `window.print()` (`commandActions.tsx:216,226`)
  — comportamento real, nao placeholder.
- **Testes:** `tests/components/command/GlobalCommandBar.test.tsx` (8) e
  `tests/components/help-center-shortcuts.test.ts` (3) — **11/11 verdes** em 18/12/2026.

