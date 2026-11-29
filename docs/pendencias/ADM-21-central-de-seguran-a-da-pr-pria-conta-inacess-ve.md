# ADM-21 — Central de segurança da própria conta inacessível para usuários comuns

- Origem: Usuários, papéis e segurança (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: vendedores e gerentes não conseguem ativar 2FA, ver dispositivos nem histórico de login próprios.

## Estado real conferido

RESOLVIDO: Aba "Chaves MCP" com `<McpKeysList />` publicada em `src/pages/admin/AdminSegurancaPage.tsx`; a rota `/admin/seguranca/chaves` deixou de estar orfa. PR #503.

NAO IMPLEMENTADO

## O que falta (auditoria)

rota `/minha-conta` ou `/seguranca` sob `ProtectedRoute`.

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
