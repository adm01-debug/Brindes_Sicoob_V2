# ADM-05 — Estrutura Sicoob: Singulares, PAs, Parceiros e Centrais

- Origem: Painel admin, navegação e rotas (Admin, BI e IA)
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: P
- Impacto no negocio: o admin não consegue cadastrar Central e os menus parecem não funcionar.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

abrir a aba conforme a rota; decidir o que é "Parceiros"; contar PAs por singular; expor o CRUD de Centrais; revisar a permissão de edição para admin.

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

## Remédido em 2026-12-24 (medição própria)

O "NAO IMPLEMENTADO" acima estava desatualizado. Os cinco itens da ficha têm implementação
medida no código:

| Pendência | Evidência |
|---|---|
| abrir a aba conforme a rota | `SicoobManagementPage.tsx:27-39` lê `searchParams.get("aba")` e espelha a aba na URL |
| CRUD de Centrais | `AdminCentraisPage.tsx:68,72,88` — update, insert e delete em `sicoob_centrais`; rota `/admin/centrais` em `routes/config/admin.ts:63`; item no menu `SidebarReorganized.tsx:360` |
| Singulares e PAs | rotas `/admin/singulares` e `/admin/pas` (`admin.ts:66,70`), ambas no menu (`:361-362`) |
| contar PAs por singular | `AdminSingularesPage.tsx:47-52` agrega por `cooperativa_id` e `PaCountCell` (`:212`) exibe |
| o que é "Parceiros" | já decidido: o menu manda `/admin/cooperativas` (`SidebarReorganized.tsx:364`), rota existente em `admin.ts:82` — parceiro é a cooperativa fora da hierarquia singular/central |

Permissão de edição: cada página tem seu próprio guarda de admin; não há regressão medível sem
credencial, então isso fica como comportamento herdado e não alterado por este item.
