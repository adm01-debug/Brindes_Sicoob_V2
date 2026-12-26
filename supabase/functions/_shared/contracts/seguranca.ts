// Contratos de entrada do grupo "seguranca". Preenchido por lote.
import type { ContractFieldSpec, ContractSpec, ContractVersion } from "./_base.ts";
import { legadaUnica, versionar } from "./_base.ts";
import type { LegacyMessages } from "./_base.ts";

// ========== step-up-verify ==========
// Chamado pelo front autenticado em src/hooks/useStepUpAuth.ts:65, :84, :106 e
// :134 (um corpo por etapa do fluxo: request, verify_password, verify_otp,
// cancel). Hoje a função lê `(await req.json()) as RequestBody`
// (supabase/functions/step-up-verify/index.ts:142) e não valida nada: etapa
// ausente ou desconhecida cai no `return json({ error: "invalid_step" }, 400)`
// (index.ts:389) e campo faltando vira "missing_fields" dentro de cada ramo
// (index.ts:255-265, :319-329).

/**
 * v1: nada obrigatório e nenhum teto. `step` segue `string` para o despacho
 * continuar decidindo: corpo sem `step` tem de chegar ao `invalid_step` de
 * sempre (index.ts:389), e não ser recusado antes da re-checagem de role dev
 * (index.ts:148-162), que é o que hoje responde 403 a quem não é dev.
 * `action`, `target_ref`, `action_label` e `challenge_id` aceitam `null` porque
 * é isso que o front manda (useStepUpAuth.ts:68-69 e :136-139, com
 * `state.challengeId` e `ctxRef.action` nulos no cancelamento).
 */
const STEP_UP_FIELDS_V1: readonly ContractFieldSpec[] = [
  { name: "step", kind: "string", required: false },
  { name: "action", kind: "string", required: false, nullable: true },
  { name: "action_label", kind: "string", required: false, nullable: true },
  { name: "target_ref", kind: "string", required: false, nullable: true },
  { name: "challenge_id", kind: "string", required: false, nullable: true },
  { name: "password", kind: "string", required: false },
  { name: "otp", kind: "string", required: false },
  { name: "cancel_reason", kind: "string", required: false, nullable: true },
];

/**
 * v2: `step` vira enum obrigatório (as quatro etapas do despacho, index.ts:165,
 * :254, :318, :374) e `action` o enum de `public.step_up_action`
 * (supabase/migrations/20260425203103_eec2662c-3ad4-48ca-8fcb-f3cbf6be16bc.sql:7-13
 * mais `mcp_key_revoke`/`mcp_key_rotate` de
 * 20260425213902_cb9dc881-57ec-4a77-94ef-c33161e1e38c.sql:5-6) — o mesmo que o
 * `type Action` da função (index.ts:21-29). `challenge_id` é o `id UUID` de
 * `step_up_challenges` (mesma migration, :18). O OTP tem 6 dígitos fixos
 * (`lpad((floor(random() * 1000000))::int::text, 6, '0')`, migration :140), e o
 * teto de `action_label` é o mesmo que `safeLabel` já aplica (index.ts:72).
 * `target_ref` é TEXT sem limite no banco (migration :21) e vai inteiro para a
 * RPC, então não ganha teto aqui. `password` fica sem `max`: senha longa é
 * legítima e o teto real é o do GoTrue.
 */
const STEP_UP_FIELDS_V2: readonly ContractFieldSpec[] = [
  {
    name: "step",
    kind: "enum",
    required: true,
    values: ["request", "verify_password", "verify_otp", "cancel"],
  },
  {
    name: "action",
    kind: "enum",
    required: false,
    nullable: true,
    values: [
      "promote_dev",
      "demote_dev",
      "mcp_full_issue",
      "mcp_full_escalate",
      "mcp_key_revoke",
      "mcp_key_rotate",
      "secret_rotation",
      "secret_revoke",
    ],
  },
  { name: "action_label", kind: "string", required: false, nullable: true, max: 200 },
  { name: "target_ref", kind: "string", required: false, nullable: true },
  { name: "challenge_id", kind: "uuid", required: false, nullable: true },
  { name: "password", kind: "string", required: false, min: 1 },
  { name: "otp", kind: "string", required: false, min: 6, max: 6 },
  { name: "cancel_reason", kind: "string", required: false, nullable: true, max: 200 },
];

// ========== webauthn ==========
// Chamado pelo front autenticado em src/hooks/useWebAuthn.ts:152, :163, :218 e
// :231. O corpo é uma união por `action`: `registration-options` e
// `authentication-options` vêm sem credencial; `verify-registration` e
// `verify-authentication` trazem `credential` serializada pelo navegador
// (useWebAuthn.ts:86-94). Hoje a função lê
// `(await req.json().catch(() => ({}))) as CorpoPedido`
// (supabase/functions/webauthn/index.ts:310): corpo quebrado vira `{}` e cai no
// `default` do switch, 400 {"error":"action invalida"} (index.ts:330).

/**
 * v1: só `action` é exigido, porque sem ele a função de hoje já responde 400
 * (index.ts:329-330). `credential` fica `unknown`: hoje qualquer valor truthy
 * passa pelo `if (!credential)` (index.ts:149, :233) e é repassado ao
 * `@simplewebauthn/server`, que recusa com a própria mensagem — declarar forma
 * aqui mudaria o texto de um corpo que já é recusado.
 */
const WEBAUTHN_FIELDS_V1: readonly ContractFieldSpec[] = [
  { name: "action", kind: "string", required: true },
  { name: "credential", kind: "unknown", required: false },
  { name: "deviceName", kind: "string", required: false },
  // Enviado por useWebAuthn.ts:220 em `authentication-options` e ignorado pela
  // função (o usuário vem do JWT). Declarado para a v2 não recusar como chave
  // desconhecida um corpo que o front manda hoje.
  { name: "email", kind: "string", required: false },
];

/**
 * v2: `action` vira enum das quatro operações do switch (index.ts:313-331) e
 * `credential` passa a ter de ser objeto — é o que `verifyRegistrationResponse`
 * e `verifyAuthenticationResponse` recebem (index.ts:162-168, :258-269) e é o
 * que o front monta (useWebAuthn.ts:87-93).
 *
 * SEM `max` em `credential`: `attestationObject`, `clientDataJSON`,
 * `authenticatorData` e `signature` são base64url de tamanho definido pelo
 * autenticador, não pelo produto; um teto chutado aqui recusaria passkey real.
 * Os campos internos também ficam de fora de propósito: a forma varia por ação
 * (registro traz `attestationObject`, login traz `signature`/`userHandle`), e
 * um schema único e permissivo para as duas não validaria nada.
 * `deviceName` usa o teto que a própria função aplica ao gravar
 * (`deviceName?.slice(0, 120)`, index.ts:180).
 */
const WEBAUTHN_FIELDS_V2: readonly ContractFieldSpec[] = [
  {
    name: "action",
    kind: "enum",
    required: true,
    values: [
      "registration-options",
      "verify-registration",
      "authentication-options",
      "verify-authentication",
    ],
  },
  { name: "credential", kind: "record", required: false },
  { name: "deviceName", kind: "string", required: false, min: 1, max: 120 },
  { name: "email", kind: "email", required: false },
];

// ========== force-global-logout ==========
// Chamado pelo painel admin em
// src/components/admin/security/ForceGlobalLogoutDialog.tsx:124-128 e :139:
// `{confirm:"FORCE_LOGOUT_ALL"}` no caminho global e
// `{confirm:"FORCE_LOGOUT_COOPERATIVA", scope:"cooperativa", cooperativa_id}` no
// seletivo. Hoje `try { body = await req.json() } catch` responde
// 400 {"error":"Body inválido"} (supabase/functions/force-global-logout/index.ts:120-124).

/**
 * v1: nenhum campo obrigatório. `confirm` ausente ou errado tem de continuar
 * caindo nas checagens de confirmação, que respondem com texto próprio
 * ('Confirmacao invalida. Envie {"confirm": "FORCE_LOGOUT_ALL"}', index.ts:138,
 * e a variante da cooperativa, index.ts:128); exigir aqui trocaria essa
 * mensagem por "Body inválido". `cooperativa_id` aceita `null` porque
 * `(body.cooperativa_id ?? "").trim()` (index.ts:130) já trata esse caso e o
 * recusa com "Informe uma cooperativa valida" (index.ts:132).
 */
const FORCE_LOGOUT_FIELDS_V1: readonly ContractFieldSpec[] = [
  { name: "confirm", kind: "string", required: false },
  { name: "scope", kind: "string", required: false, nullable: true },
  { name: "cooperativa_id", kind: "string", required: false, nullable: true },
];

/**
 * v2: `confirm` é obrigatório e só aceita as duas frases que a função compara
 * (index.ts:127 e :137) — o pareamento com o `scope` segue sendo decidido lá.
 * `scope` vira enum de um valor só, "cooperativa", porque é o único ramo que o
 * código conhece (index.ts:126); omitir o campo continua significando logout
 * global. `cooperativa_id` é `uuid`: a função já exige exatamente esse formato
 * por regex (index.ts:131).
 */
const FORCE_LOGOUT_FIELDS_V2: readonly ContractFieldSpec[] = [
  {
    name: "confirm",
    kind: "enum",
    required: true,
    values: ["FORCE_LOGOUT_ALL", "FORCE_LOGOUT_COOPERATIVA"],
  },
  { name: "scope", kind: "enum", required: false, values: ["cooperativa"] },
  { name: "cooperativa_id", kind: "uuid", required: false },
];

// ========== block-ip-temporarily ==========
// Chamado pelo Security Center autenticado. Hoje
// `try { body = await req.json() } catch` responde 400 {"error":"Body inválido"}
// (supabase/functions/block-ip-temporarily/index.ts:81-84).

/**
 * v1: `ip` não é obrigatório aqui para continuar caindo na checagem da própria
 * função, que responde "IP inválido (use IPv4, IPv6 ou CIDR)" (index.ts:87-90)
 * em vez de "Body inválido". `hours` fica `unknown` porque hoje
 * `Number(body.hours) || 24` (index.ts:92) aceita número E string ("24"), e
 * recusar a string quebraria chamador que já funciona. `reason` fica `string`
 * sem teto: a função trunca em 500 (index.ts:93).
 */
const BLOCK_IP_FIELDS_V1: readonly ContractFieldSpec[] = [
  { name: "ip", kind: "string", required: false, nullable: true },
  { name: "reason", kind: "string", required: false, nullable: true },
  { name: "hours", kind: "unknown", required: false },
];

/**
 * v2: `ip` passa a ser obrigatório (sem ele não há o que bloquear) com o teto de
 * 45 caracteres que a função já aplica (index.ts:87); o formato continua sendo
 * conferido pelo `IP_REGEX` (index.ts:36) e pelo tipo `inet` da coluna.
 * `hours` vira inteiro na faixa que o clamp já impõe (1 a 720, index.ts:92) e
 * `reason` ganha o teto do `slice(0, 500)` (index.ts:93).
 */
const BLOCK_IP_FIELDS_V2: readonly ContractFieldSpec[] = [
  { name: "ip", kind: "string", required: true, min: 3, max: 45 },
  { name: "reason", kind: "string", required: false, max: 500 },
  { name: "hours", kind: "int", required: false, min: 1, max: 720 },
];

// ========== auth-integrity-check ==========
// Diagnóstico de QA restrito a `dev` com AAL2 (authorize em
// supabase/functions/auth-integrity-check/index.ts:17). O corpo já é validado à
// mão: `emails` tem de ser lista de 1 a 20 strings de 1 a 254 caracteres, senão
// 400 {"error":"Informe de 1 a 20 e-mails (até 254 caracteres cada)."}
// (index.ts:21-34).

/** v1: transcrição exata da checagem de hoje (index.ts:23-28), nada além. */
const AUTH_INTEGRITY_FIELDS_V1: readonly ContractFieldSpec[] = [
  {
    name: "emails",
    kind: "array",
    required: true,
    min: 1,
    max: 20,
    fields: [{ name: "", kind: "string", required: true, min: 1, max: 254 }],
  },
];

/**
 * v2: mesmo formato, mas cada item tem de ser e-mail de verdade — hoje
 * `typeof === "string"` deixa passar "abc", que vai para a RPC
 * `get_test_auth_integrity` e volta sempre como "Inexistente" (index.ts:42-55).
 */
const AUTH_INTEGRITY_FIELDS_V2: readonly ContractFieldSpec[] = [
  {
    name: "emails",
    kind: "array",
    required: true,
    min: 1,
    max: 20,
    fields: [{ name: "", kind: "email", required: true, max: 254 }],
  },
];

export const CONTRATOS: Record<string, Record<ContractVersion, ContractSpec>> = {
  "step-up-verify": versionar(
    "step-up-verify",
    STEP_UP_FIELDS_V1,
    STEP_UP_FIELDS_V2,
    "Chamado pelo front autenticado (useStepUpAuth: request, verify_password, verify_otp, cancel).",
  ),
  "webauthn": versionar(
    "webauthn",
    WEBAUTHN_FIELDS_V1,
    WEBAUTHN_FIELDS_V2,
    "Chamado pelo front autenticado (useWebAuthn) nas 4 operações de passkey; " +
      "corpo é união por `action`, então só o comum a todas é declarado.",
  ),
  "force-global-logout": versionar(
    "force-global-logout",
    FORCE_LOGOUT_FIELDS_V1,
    FORCE_LOGOUT_FIELDS_V2,
    "Chamado pelo painel admin (ForceGlobalLogoutDialog), nos alcances global e cooperativa.",
  ),
  "block-ip-temporarily": versionar(
    "block-ip-temporarily",
    BLOCK_IP_FIELDS_V1,
    BLOCK_IP_FIELDS_V2,
    "Chamado pelo Security Center autenticado para bloquear um IP por N horas.",
  ),
  "auth-integrity-check": versionar(
    "auth-integrity-check",
    AUTH_INTEGRITY_FIELDS_V1,
    AUTH_INTEGRITY_FIELDS_V2,
    "Diagnóstico de QA restrito a dev com AAL2; recebe de 1 a 20 e-mails de teste.",
  ),
};

export const LEGADAS: Record<string, LegacyMessages> = {
  // webauthn/index.ts:330. Corpo quebrado ou vazio já virava `{}` pelo
  // `.catch(() => ({}))` (index.ts:310) e caía neste mesmo 400.
  "webauthn": legadaUnica("action invalida"),
  // force-global-logout/index.ts:123, o `catch` do `req.json()`.
  "force-global-logout": legadaUnica("Body inválido"),
  // block-ip-temporarily/index.ts:83, o `catch` do `req.json()`.
  "block-ip-temporarily": legadaUnica("Body inválido"),
  // auth-integrity-check/index.ts:31 — o único texto que a função devolve para
  // corpo inválido, inclusive JSON quebrado (`.catch(() => null)`, index.ts:21).
  "auth-integrity-check": legadaUnica("Informe de 1 a 20 e-mails (até 254 caracteres cada)."),
  // step-up-verify fica FORA de propósito: hoje ela não tem texto fixo para
  // corpo inválido. JSON quebrado estoura no `await req.json()` (index.ts:142) e
  // sai pelo catch genérico como 500 com a mensagem do parser do Deno
  // (index.ts:390-391), que muda conforme o erro. Não há o que preservar, então
  // a v1 passa a responder 400 com o texto padrão do contrato.
};
