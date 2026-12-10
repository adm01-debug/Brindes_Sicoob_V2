# PLC-53 — Módulo white-label de comparação sem importador

- Origem: F. Funcionalidades órfãs, stubs e decisões de escopo (Planos de melhorias e correções)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: código morto.

## Estado real conferido

O módulo foi reativado e tem importador: `src/components/compare/ExportComparisonButton.tsx:11,80` importa e chama `exportWhitelabelComparisonPDF` de `src/lib/pdf/whitelabel-comparison.ts:61`, e o bloco duplicado de jsPDF do botão foi removido (só resta html2canvas para o PNG, linha 55/58). Confirmado também em `docs/execucao/lacunas-funcionalidades-2026-10-11/03-planos-melhorias-correcoes.md:582-592` ('PLC-53 Módulo white-label de comparação — REATIVADO', Status: COMPLETA, com teste em `tests/lib/pdf/whitelabel-comparison.test.ts`).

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
- FECHADO/RESOLVIDO em 2026-12-10 (triagem automatizada dos itens P2/P3 restantes, verificado por leitura de codigo e grep): O módulo foi reativado e tem importador: `src/components/compare/ExportComparisonButton.tsx:11,80` importa e chama `exportWhitelabelComparisonPDF` de `src/lib/pdf/whitelabel-comparison.ts:61`, e o bloco duplicado de jsPDF do botão foi removido (só resta html2canvas para o PNG, linha 55/58). Confirmado também em `docs/execucao/lacunas-funcionalidades-2026-10-11/03-planos-melhorias-correcoes.md:582-592` ('PLC-53 Módulo white-label de comparação — REATIVADO', Status: COMPLETA, com teste em `tests/lib/pdf/whitelabel-comparison.test.ts`).
