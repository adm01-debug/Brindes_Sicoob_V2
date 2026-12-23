# ADM-39 — Recomendações por ramo de atividade: curadoria fixa, editor não feito

- Origem: BI (`/ferramentas/bi`) — origem dos números (tarefa 4) (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: M
- Impacto no negocio: o comercial não ajusta as sugestões por setor sem deploy.

## Estado real conferido

**RESOLVIDO.** A curadoria fixa virou CRUD no admin: `AdminRecomendacoesRamoPage` roteada em
`src/App.tsx:148` (`/admin/recomendacoes-ramo`), com hooks de leitura e de mutação, e `EmpiricalRecommendations.tsx`
no consumo. A tabela de recomendações por ramo nasceu em migrations próprias.

Ou seja: o comercial ajusta as sugestões por setor **sem deploy**. O `NAO IMPLEMENTADO` que sobrava era resíduo
de geração; o índice `_ordem.md` já registrava `RESOLVIDA`.

## O que falta (auditoria)

Nada. Nada pendente. Recomendação por ramo é dado editável pela tela, não lista fixa em código.

## Camadas afetadas

- src/App.tsx:148 (`/admin/recomendacoes-ramo`), src/pages/AdminRecomendacoesRamoPage.tsx, src/components/.../EmpiricalRecommendations.tsx

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- 

## Estado final

- RESOLVIDO
