# FE-171 — Atalhos de teclado anunciados que não funcionam ou conflitam

- Origem: 17. Layout, PWA, atalhos e onboarding (Frontend núcleo)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: P
- Impacto no negocio: atrito pequeno para usuários avançados.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

implementar e desconflitar os atalhos e publicar a folha de atalhos.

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

- **PRONTO — mesmo trabalho do FE-007, medido.** Esta ficha e o mesmo defeito visto pelo lado dos atalhos:
  - `GlobalCommandBar.tsx:99-114` passou a mapear **cada** atalho anunciado (`⌘N`, `⌘S`, `⌘H`, `⌘P`, `⌘R`,
    `⌘D`, `⌘/`) para a acao correspondente. Antes so Ctrl/Cmd+K respondia e o resto da folha era morta.
  - **Conflito resolvido:** Ctrl+K ficou exclusivo da barra e Ctrl+Shift+P foi reservado ao spotlight — coberto
    por teste (`mantém Ctrl+K exclusivo e reserva Ctrl+Shift+P para o spotlight`).
  - **Folha de atalhos publicada:** `HelpCenterPage.tsx:109` (`<Card id="atalhos">`) e `:214`
    (`#atalhos-rapidos`), com a ancora funcionando (`GlobalCommandBar.tsx:68-80` trata o fragmento que o
    `navigate` do react-router ignora).
- **Testes:** `tests/components/command/GlobalCommandBar.test.tsx` (8) + `tests/components/help-center-shortcuts.test.ts` (3)
  — **11/11 verdes** em 18/12/2026.

