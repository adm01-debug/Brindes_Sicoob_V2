# DOC-13 — Passkeys/WebAuthn: hook com retorno fixo

- Origem: Tema B — docs/FUNCIONALIDADES_E_FERRAMENTAS.md (inventário) (Documentação funcional)
- Status auditoria: PARCIAL | Prioridade: P3 | Esforco: G
- Impacto no negocio: o painel funciona no codigo; o recurso so falha porque a edge nao esta publicada
  (EDG-55).

## Estado real conferido

SUPERADO — ver "Medicao 2026-12-18" no fim desta ficha: implementado no codigo,
nao publicado em producao.

## O que falta (auditoria)

publicar a edge `webauthn` (EDG-55) e corrigir `docs/FUNCIONALIDADES_E_FERRAMENTAS.md`, que ainda
descreve o hook como retorno fixo. O hook nao tem retorno fixo desde 07/12/2026.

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

- PARCIAL — codigo completo e testado, bloqueado por vaga de funcao em producao (EDG-55).
  Nao e stub: ver "Medicao 2026-12-18". Nao remova a aba nem o botao sem decisao do dono.

## Medicao 2026-12-18 (cadeia conferida ponta a ponta)

IMPLEMENTADO NO CODIGO, NAO PUBLICADO EM PRODUCAO. Cadeia real, arquivo a arquivo:

- Rota `/admin/seguranca` em `src/routes/config/dev.ts:19` -> `src/pages/admin/AdminSegurancaPage.tsx:4,34`
  -> `src/components/security/SecurityDashboardSections.tsx:40,682` monta `<PasskeyManager />`.
- `src/components/security/PasskeyManager.tsx:264,294` usa `usePasskeyManager`; `src/hooks/useWebAuthn.ts`
  tem 273 linhas reais (base64url, `isUserVerifyingPlatformAuthenticatorAvailable()`, mapeamento de
  `NotAllowedError`/`InvalidStateError`/`SecurityError`, `tabela('user_passkeys')`) e invoca a edge em
  `src/hooks/useWebAuthn.ts:79`. Nao ha retorno fixo nem mock.
- `supabase/functions/webauthn/index.ts` tem 336 linhas: `verifyRegistrationResponse` e
  `verifyAuthenticationResponse` (@simplewebauthn/server), desafio de uso unico em
  `public.webauthn_challenges` (insert :105, select :81-82, delete :90), allowlist de origem :156-157,
  `RP_ID` :58 e `RP_ORIGINS`/`APP_ORIGIN` :59.
- Banco: `supabase/migrations/20261207160000_passkeys_webauthn.sql` e
  `20261209240000_webauthn_challenges_rls.sql`. Teste: `tests/hooks/useWebAuthn.test.tsx`.
- Autorizacao: `supabase/functions/_shared/edge-authz-manifest.ts:94`. Publicacao:
  `.github/workflows/deploy-sicoob-functions.yml:46` (laco de prioridade) e `:78`.

Unico bloqueio real: a edge `webauthn` responde 404 em producao (medido por ping) porque o `PUBLICAR`
falha com `402 entitlement_required / function.max_count` — o plano Supabase esta no teto de funcoes
(EDG-55). Falta tambem confirmar `RP_ID` e `RP_ORIGINS` nos secrets da funcao.
