# ADM-20 — Passkeys/WebAuthn: UI exposta, função desligada

- Origem: Usuários, papéis e segurança (Admin, BI e IA)
- Status auditoria: STUB/MOCK | Prioridade: P3 | Esforco: G
- Impacto no negocio: baixo; o login biométrico prometido na tela não existe.

## Estado real conferido

DECISAO: MANTER DESLIGADO. `src/hooks/useWebAuthn.ts` e stub deliberado (`isSupported: false`); as tabelas reais ficam em `auth.webauthn_credentials`/`auth.webauthn_challenges` e pertencem ao Supabase Auth, nao ao `public`. `PasskeyManager` mostra card "Indisponivel por enquanto" e `PasskeyLogin` nao e usado por ninguem. Nao e trabalho parcial perdido.

NAO IMPLEMENTADO

## O que falta (auditoria)

implementação server-side completa, ou retirar a aba até haver decisão.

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
