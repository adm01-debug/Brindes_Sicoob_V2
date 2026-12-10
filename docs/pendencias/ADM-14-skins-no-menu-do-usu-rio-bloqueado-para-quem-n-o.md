# ADM-14 — "Skins" no menu do usuário bloqueado para quem não é admin

- Origem: Painel admin, navegação e rotas (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: vendedor e gerente de PA clicam em "Skins" e são barrados.

## Estado real conferido

A rota `/minhas-skins` (App.tsx:174) esta fora do bloco `AdminRoute` (que fecha em App.tsx:149), na secao de rotas compartilhadas acessiveis a qualquer usuario autenticado. O comentario App.tsx:170-172 cita 'ADM-14' explicitamente como justificativa.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): src/App.tsx:170-174: a rota `/minhas-skins` (e `/admin/temas`, mesmo componente AdminTemasPage) foi movida para fora do bloco `<Route element={<AdminRoute />}>` (que fecha na linha 149), para a secao de 'Shared App Routes' acessivel a qualquer usuario autenticado. O comentario no codigo cita explicitamente 'ADM-14' e explica que skins gravam so em localStorage do navegador, sem tocar configuracao da plataforma.
