# DOC-52 — Menu do usuário: item "Ajuda" sem ação

- Origem: Tema G — Rotas (docs/ROUTES.md, INVENTARIO, menus) (Documentação funcional)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: o usuário procura ajuda e nada acontece.

## Estado real conferido

A rota `/ajuda` está registrada em `src/routes/config/tools.ts:10-11`, apontando para `HelpCenterPage`. O item 'Ajuda' do menu do usuário (Header.tsx) navega para essa rota. Confirmado pelo commit a2456fb6f (#726, 07/12/2026): 'Header.tsx:130 navega para /ajuda e a rota existe'. Esse commit corrigiu apenas `docs/execucao/lacunas-funcionalidades-2026-10-11/indice-lacunas.csv`, sem atualizar este arquivo.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): Rota "/ajuda" registrada em src/routes/config/tools.ts:10-11 -> HelpCenterPage. Commit a2456fb6f (#726) confirma: 'DOC-52 apontava o item Ajuda como sem acao. Header.tsx:130 navega para /ajuda e a rota existe em routes/config/tools.ts:10 -> HelpCenterPage.' Esse commit só atualizou um CSV de índice, não o .md de pendência em si.
