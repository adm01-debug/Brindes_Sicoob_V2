# DOC-51 — "Instalar App" leva a rota inexistente (`/instalar` → 404)

- Origem: Tema G — Rotas (docs/ROUTES.md, INVENTARIO, menus) (Documentação funcional)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: o usuário de celular clica em "Instalar App" e cai em "Página não encontrada".

## Estado real conferido

A rota `/instalar` está registrada em `src/routes/config/tools.ts:16-19`, apontando para `@/pages/PWAInstallPage` via `lazyWithRetry`. Corrigido pelo commit 6aff499fb (PR #330, 19/11/2026): 'fix(pwa): registra a rota /instalar, hoje um destino quebrado no menu do celular'. O item 'Instalar App' do menu mobile (Header.tsx) hoje navega para uma rota que existe. Confirmado novamente pelo commit d5c5e9b5e como falso positivo de auditoria anterior.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): Rota registrada em src/routes/config/tools.ts:16-19 (path "/instalar" -> lazyWithRetry(() => import("@/pages/PWAInstallPage"))), com comentário explícito citando Header.tsx:118. Corrigido pelo commit 6aff499fb (PR #330) 'fix(pwa): registra a rota /instalar'. Commit posterior d5c5e9b5e confirma: 'DOC-51 (/instalar) e DOC-52 (/ajuda) eram falso positivo: rota e onClick existem'. O doc nunca foi atualizado.
