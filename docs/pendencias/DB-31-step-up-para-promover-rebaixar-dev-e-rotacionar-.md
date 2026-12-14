# DB-31 — Step-up para promover/rebaixar dev e rotacionar/revogar segredos

- Origem: Segurança/RBAC (Banco e migrations)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: uma sessão sequestrada de administrador pode trocar segredos de integração sem reautenticação.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

exigir desafio MFA (step-up) na rotação/revogação de segredos e na promoção/rebaixamento de dev.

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

- Status sincronizado com `docs/execucao/lacunas-funcionalidades-2026-10-11/indice-lacunas.csv` (fonte unica): `RESOLVIDO`, veredito `RESOLVIDO`.
