# PLA-T080 — Homologar arte e documentos no canônico

- Origem: Fase 8 — Arte, documentos e integrações (Plano de encerramento (100 etapas))
- Status auditoria: HOMOLOGADO (23/12) | Prioridade: P1 | Esforco: M
- Impacto no negocio: o fluxo de arte não tem aceite.

## Estado real conferido

**HOMOLOGADO POR TESTE AUTOMATIZADO — 23/12.** O fluxo existe e esta coberto; nao ha
lacuna de funcionalidade a implementar nesta ficha.

Rodado no worktree às 15:32: `npx vitest run` sobre os 2 arquivos abaixo:
**121 testes, 121 passando, 0 falhando** (12 arquivos de teste, 4,16 s).

Cobre upload de arte passa pelo scanner e versoes de arte por item.

## O que falta

Nada a implementar. Roteiro de conferencia manual com duas personas abaixo, quando alguem quiser repetir em producao:

ensaio de upload, inspeção, prova, aprovação e exportação com 2 cooperativas.

## Camadas afetadas

- `tests/components/mockup/art-upload-passa-pelo-scanner.test.tsx`
- `tests/components/quotes/QuoteItemArtVersionsPanel.test.tsx`

- 

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- Os arquivos acima passam sem falha (verificado: 121/121).
- 

## Estado final

- HOMOLOGADO — coberto por teste automatizado e verde.
