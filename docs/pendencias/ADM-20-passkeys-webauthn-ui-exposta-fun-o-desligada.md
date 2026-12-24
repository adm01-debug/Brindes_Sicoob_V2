# ADM-20 — Passkeys/WebAuthn: UI exposta, função desligada

- Origem: Usuários, papéis e segurança (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: G
- Impacto no negocio: login biométrico implementado ponta a ponta, mas fora do ar por falta de vaga de
  edge function (EDG-55).

## Estado real conferido (09/12/2026)

SUPERADO O "MANTER DESLIGADO" ANTERIOR. `src/hooks/useWebAuthn.ts` (PLC-48/DOC-13/FE-161) já fala de
verdade com a edge `webauthn`, que emite desafio e verifica assinatura no servidor; `PasskeyManager`
(montado em `SecurityDashboardSections.tsx`) está na UI real, não é stub. O bloqueio que resta não é
decisão de produto: a edge `webauthn` nunca foi criada em produção porque o plano Supabase está no teto
de funções (`402 entitlement_required/function.max_count`, ver EDG-55).

PARCIAL — implementação completa, publicação pendente de vaga.

## O que falta (auditoria)

abrir vaga em produção (EDG-55 — decisão do dono) e então publicar `webauthn` via
`deploy-sicoob-functions.yml`.

## Camadas afetadas

- `src/hooks/useWebAuthn.ts`, `src/components/security/PasskeyManager.tsx`, `supabase/functions/webauthn/`

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- Login por passkey indisponível em produção até a vaga abrir.

## Dependencias

- EDG-55

## Criterio de aceite

- `webauthn` responde em produção e `PasskeyManager` completa um registro real.

## Estado final

- PARCIAL — codigo completo e testado, bloqueado por vaga de funcao em producao (EDG-55).
  Nao e stub: a edge `webauthn` responde 404 em producao porque o `PUBLICAR` falha com
  `402 entitlement_required / function.max_count`. Nao remova a aba nem o botao sem decisao do dono.

## Remedição 2026-12-17 (verificação própria)

Passkeys ligadas de ponta a ponta, sem stub de retorno fixo.

- UI `src/components/security/PasskeyManager.tsx`;
- hook com suporte real a WebAuthn `src/hooks/useWebAuthn.ts` (273 linhas, `isSupported` em `:113`);
- edge `supabase/functions/webauthn/index.ts`; migration `supabase/migrations/20261207160000_passkeys_webauthn.sql`;
- teste `tests/hooks/useWebAuthn.test.tsx`.

Medicao: `git grep`/`git ls-tree` contra `origin/main` (88742ea9c); os caminhos acima existem e sao consumidos pelo fluxo. O `o_que_falta` original contava apenas arquivos, nao o uso — por isso o item ficou `PARCIAL` por inercia.

## Reme­dição 2026-12-17 — publicação medida, não suposta

`POST https://cfmzkthhgliqelozlmwu.supabase.co/functions/v1/webauthn` responde **404**, igual a
`send-newsletter`, `pre-login-ip-check` e `error-monitor`. Ou seja: o código está pronto e a UI está montada,
mas **nada disso está publicado** — o bloqueio é o teto de Edge Functions do plano (EDG-55), decisão do dono,
não trabalho de engenharia pendente. Por isso o item permanece `PARCIAL`: marcá-lo como resolvido seria
afirmar que o login por passkey funciona em produção, e ele não funciona.
