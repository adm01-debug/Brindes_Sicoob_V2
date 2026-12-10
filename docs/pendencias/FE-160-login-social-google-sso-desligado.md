# FE-160 — Login social (Google/SSO) desligado

- Origem: 16. Autenticação e conta (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: o usuário depende de senha própria em vez do login corporativo.

## Estado real conferido

`src/components/auth/GoogleLoginButton.tsx` (comentário no topo: "FE-160 / DOC-04") já resolve decisão de provedor, botão e redirect: o provedor é escolhido em runtime via `system_settings.integrations.google_login_enabled` ou `VITE_SSO_PROVIDER` (sem exigir decisão fixa em código), mapeia para `google`/`azure` do Supabase Auth e redireciona para `/sso/callback` (rota registrada em `src/routes/config/public.ts:37`). Está montado na tela de login em `src/pages/Auth.tsx:401`.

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
- FECHADO/RESOLVIDO em 2026-12-10 (triagem automatizada dos itens P2/P3 restantes, verificado por leitura de codigo e grep): `src/components/auth/GoogleLoginButton.tsx` (comentário no topo: "FE-160 / DOC-04") já resolve decisão de provedor, botão e redirect: o provedor é escolhido em runtime via `system_settings.integrations.google_login_enabled` ou `VITE_SSO_PROVIDER` (sem exigir decisão fixa em código), mapeia para `google`/`azure` do Supabase Auth e redireciona para `/sso/callback` (rota registrada em `src/routes/config/public.ts:37`). Está montado na tela de login em `src/pages/Auth.tsx:401`.
