# ADM-36 — Exportar dossiê do cliente em PDF desligado

- Origem: BI (`/ferramentas/bi`) — origem dos números (tarefa 4) (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: o vendedor não tem o dossiê em PDF para levar ao cliente; só o PPTX.

## Estado real conferido

RESOLVIDO: botão 'Exportar Dossiê PDF' (`ExportDossierButton.tsx`) montado no cabeçalho do BI (`BusinessIntelligencePage.tsx:129`), commit 29b1418ff (#514).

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): src/components/bi/ExportDossierButton.tsx:71 ('Exportar Dossiê PDF') está montado em src/pages/BusinessIntelligencePage.tsx:129 e chama `exportPDF()` de verdade (mostra toast 'PDF gerado com sucesso'). Commit 29b1418ff (#514, 'dossie do BI exporta PDF e gera link publico').
