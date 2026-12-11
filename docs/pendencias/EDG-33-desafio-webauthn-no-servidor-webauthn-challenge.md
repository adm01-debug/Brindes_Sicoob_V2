# EDG-33 — Desafio WebAuthn no servidor (`webauthn-challenge`)

- Origem: Segurança / auth (Edge Functions e integrações)
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: M
- Impacto no negocio: validação de servidor já existe no código; falta só publicar (EDG-55).

## Estado real conferido (09/12/2026)

IMPLEMENTADO NO CÓDIGO. `supabase/functions/webauthn/index.ts` tem as 4 operações (desafio e verificação
de registro e de asserção). Bloqueado só por falta de vaga de função em produção — ver ADM-20 e EDG-55.

## O que falta (auditoria)

publicar `webauthn` (precisa de vaga — EDG-55).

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
