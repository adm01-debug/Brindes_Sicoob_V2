# ADM-06 — "Promover Agente" leva a 404

- Origem: Painel admin, navegação e rotas (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: um botão de destaque da gestão de usuários abre "página não encontrada".

## Estado real conferido

A rota `/admin/usuarios/promover` existe (src/routes/config/admin.ts:110-111) apontando para AdminPromoverUsuarioPage, que reusa o `PromotionDialog`. O botao 'Promover Agente' em AdminUsuariosPage.tsx:366-371 e um `Link` para essa rota. Nao ha mais 404.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): Rota registrada: src/routes/config/admin.ts:110-111 `/admin/usuarios/promover` -> AdminPromoverUsuarioPage. O botao em src/pages/admin/AdminUsuariosPage.tsx:366-371 e um `<Link to="/admin/usuarios/promover">` com o texto 'Promover Agente', e a pagina de destino usa o mesmo `PromotionDialog` (AdminPromoverUsuarioPage.tsx:40,228).
