# DB-31 — Step-up para promover/rebaixar dev e rotacionar/revogar segredos

- Origem: Segurança/RBAC (Banco e migrations)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: uma sessão sequestrada de administrador pode trocar segredos de integração sem reautenticação.

## Estado real conferido

NAO IMPLEMENTADO

## Estado real conferido (implementado agora)

**RESOLVIDO para os dois lados.** O mecanismo de step-up ja existia completo e ligado a segredos:
`consume_step_up_token` (`20261008010000_fix_plpgsql_lint_failures.sql:183`) revalida papel de dev no momento
do consumo, checa `action`, checa `target_ref`, e e de uso unico; `mcp-keys-rotate/revoke` consomem
`secret_rotation`/`secret_revoke`. O buraco era **promover/rebaixar dev**: o enum `step_up_action` tinha
`promote_dev`/`demote_dev` e a UI os oferecia, mas nenhuma funcao consumia — e a tela de usuarios escrevia
direto em `user_roles` (`UserService.updateRole` sem edge, sem step-up, sem auditoria), com o proprio codigo
dizendo "so pode ser alterado por outro Dev em fluxo dedicado".

Implementado agora:
- `supabase/functions/manage-users/index.ts` — acoes `promote_dev`/`demote_dev`: so dev executa, nao mexe no
  proprio papel, **consome o token antes de escrever** (com `target_ref` do alvo, entao token pedido para A
  nao serve para B), recusa rebaixar o **ultimo dev** (409), grava `role.promote_dev`/`role.demote_dev` no
  `admin_audit_log` com motivo.
- `src/services/admin/UserService.ts` — `updateRole` recebe o step-up e roteia para a edge; papeis que nao
  envolvem Dev seguem direto.
- `src/components/admin/users/DevRoleChangeDialog.tsx` (novo) + `useUserManagement.ts` — justificativa
  obrigatoria (min. 10) → `useDevChallenge` (senha + segundo fator) → edge.
- `src/services/admin/UserService.db31.test.ts` — 4 testes; 3 deles falham se a correcao for removida
  (verificado com e sem).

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
