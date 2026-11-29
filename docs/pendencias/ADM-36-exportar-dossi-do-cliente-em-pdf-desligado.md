# ADM-36 — Exportar dossiê do cliente em PDF desligado

- Origem: BI (`/ferramentas/bi`) — origem dos números (tarefa 4) (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: o vendedor não tem o dossiê em PDF para levar ao cliente; só o PPTX.

## Estado real conferido

IMPLEMENTADO em PR. `src/components/bi/ExportDossierButton.tsx` e `useBIDossierExport` estavam completos (geracao de PDF, estado de erro, retry), mas o componente nao era importado por ninguem. Ligado na barra de acoes do BI (`BIActions`). Prova: tests/bi/dossie-export-e-compartilhar-ligados.test.ts.

## O que falta (auditoria)

montar o botão no cabeçalho do BI.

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
