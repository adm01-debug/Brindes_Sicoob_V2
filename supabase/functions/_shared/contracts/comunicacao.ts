// Contratos de entrada do grupo "comunicacao". Preenchido por lote.
import type { ContractFieldSpec, ContractSpec, ContractVersion } from "./_base.ts";
import type { LegacyMessages } from "./_base.ts";
import { versionar } from "./_base.ts";

// ========== send-transactional-email ==========
// Chamado pelo front autenticado (src/hooks/...invoke("send-transactional-email")).
// O corpo aceito hoje é só `event_type` + UMA referência: o destinatário NÃO vem
// do cliente — é lido do banco sob a RLS do chamador em resolve.ts
// (supabase/functions/send-transactional-email/resolve.ts:139-147,
// `validEmail(quote.client_email)`), e mandar `recipient_email` é recusado de
// propósito com 422 (index.ts:78-80). Por isso este endpoint não tem campo de
// destinatário para tipar como `email`: tipá-lo seria reabrir o buraco que o
// 422 fechou.

/**
 * v1: nada endurecido. `event_type` já é exigido (index.ts:72-73), mas a recusa
 * de hoje é **422 `payload_invalido`**, e a v1 do envelope responde 400 — então
 * declarar `required` aqui mudaria o status para quem só manda referência
 * errada. Fica `unknown`, e os checks de index.ts/resolve.ts seguem decidindo.
 *
 * Os quatro campos proibidos (recipient_email, recipient_name, data, action_url)
 * precisam estar declarados na v1: com `unknownKeys: "strip"` eles seriam
 * descartados antes do `field in body` de index.ts:78 e o 422 que barra o
 * contrato antigo deixaria de disparar.
 */
const EMAIL_TRANSACIONAL_V1: readonly ContractFieldSpec[] = [
  { name: "event_type", kind: "unknown", required: false },
  { name: "quote_id", kind: "unknown", required: false },
  { name: "order_id", kind: "unknown", required: false },
  { name: "approval_request_id", kind: "unknown", required: false },
  { name: "reason", kind: "unknown", required: false },
  { name: "notes", kind: "unknown", required: false },
  { name: "recipient_email", kind: "unknown", required: false },
  { name: "recipient_name", kind: "unknown", required: false },
  { name: "data", kind: "unknown", required: false },
  { name: "action_url", kind: "unknown", required: false },
];

/**
 * v2: os sete eventos de `supportedEvents` (index.ts:10-17), referência em uuid
 * (hoje `stringId` aceita qualquer 36 chars hex/hífen, resolve.ts:118-123) e
 * teto de 2000 em `reason`/`notes`, que é onde `optionalText` já corta
 * (resolve.ts:125-128). Os quatro campos controlados pelo cliente ficam FORA:
 * com `unknownKeys: "reject"` eles voltam como `unknown_field`, no lugar do
 * `payload_invalido` genérico.
 */
const EMAIL_TRANSACIONAL_V2: readonly ContractFieldSpec[] = [
  {
    name: "event_type",
    kind: "enum",
    required: true,
    values: [
      "quote_sent",
      "quote_approved",
      "quote_rejected",
      "order_created",
      "sicoob_order_status_change",
      "sicoob_order_approval_request",
    ],
  },
  { name: "quote_id", kind: "uuid", required: false },
  { name: "order_id", kind: "uuid", required: false },
  { name: "approval_request_id", kind: "uuid", required: false },
  { name: "reason", kind: "string", required: false, max: 2000 },
  { name: "notes", kind: "string", required: false, max: 2000 },
];

// ========== send-newsletter ==========
// Disparo manual pelo /admin/newsletter, com papel supervisor (index.ts:41).
// A lista de destinatários vem de `newsletter_subscribers` (index.ts:69-74), não
// do corpo: aqui também não há campo de destinatário para tipar como `email`.

/**
 * v1: `parseNewsletterPayload` já devolve 400 com texto próprio por campo
 * (`assunto_curto`, `mensagem_curta` — newsletter-mail.ts:37,40) e tolera tipo
 * errado (`cleanText` devolve "" para não-string, newsletter-mail.ts:27-30;
 * `Number(body.batchSize)` aceita "50", linha 42). Declarar forma na v1
 * trocaria esses textos por um genérico, então todo campo fica `unknown`.
 */
const NEWSLETTER_V1: readonly ContractFieldSpec[] = [
  { name: "subject", kind: "unknown", required: false },
  { name: "message", kind: "unknown", required: false },
  { name: "includeInactive", kind: "unknown", required: false },
  { name: "batchSize", kind: "unknown", required: false },
];

/**
 * v2: os limites que o próprio parser já aplica, agora como contrato —
 * MAX_SUBJECT_LENGTH 120 e MAX_MESSAGE_LENGTH 5000 cortavam o texto em silêncio
 * (newsletter-mail.ts:22-23,29), e `batchSize` era espremido em 1..200
 * (MAX_BATCH_SIZE, linha 44) sem avisar quem pediu 5000.
 */
const NEWSLETTER_V2: readonly ContractFieldSpec[] = [
  { name: "subject", kind: "string", required: true, min: 3, max: 120 },
  { name: "message", kind: "string", required: true, min: 10, max: 5000 },
  { name: "includeInactive", kind: "boolean", required: false },
  { name: "batchSize", kind: "int", required: false, min: 1, max: 200 },
];

// ========== kit-ai-builder ==========
// Prompt natural do usuário para o gateway de IA (index.ts:33-40).

/**
 * v1: `prompt` é o único campo lido e faltando já responde
 * 400 `prompt inválido (6–2000 chars)` (index.ts:35-39) — mesmo status e mesmo
 * texto que a v1 do envelope devolve, então aqui `required` não endurece nada.
 * Sem `max`: o corte de tamanho segue sendo o da linha 35.
 */
const KIT_AI_V1: readonly ContractFieldSpec[] = [
  { name: "prompt", kind: "string", required: true, min: 1 },
];

/**
 * v2: a faixa que a função já exige, 6..2000. O teto não é generoso por decisão
 * do endpoint, não do contrato: acima de 2000 a linha 35 recusa e
 * `escapePromptDataBlock(prompt, 2000)` (linha 71) cortaria o resto — prometer
 * mais seria contrato de fachada.
 */
const KIT_AI_V2: readonly ContractFieldSpec[] = [
  { name: "prompt", kind: "string", required: true, min: 6, max: 2000 },
];

// ========== quote-approval ==========
// Endpoint público do portal do cliente (sem login, teto por IP+token em
// index.ts:30-31 e check_rate_limit em 41-47).

/**
 * v1: `token` e `action` são exatamente o que a linha 35 já exige, com a MESMA
 * recusa (400 `Requisição inválida.`), inclusive o teto de 200 do token. O resto
 * (`status`, `notes`, `signer`) fica `unknown` porque hoje tem recusa própria,
 * com outro texto (`Resposta inválida.` na linha 73,
 * `A assinatura do responsável é obrigatória.` na 76).
 */
const QUOTE_APPROVAL_V1: readonly ContractFieldSpec[] = [
  { name: "action", kind: "enum", required: true, values: ["get_data", "respond"] },
  { name: "token", kind: "string", required: true, min: 1, max: 200 },
  { name: "status", kind: "unknown", required: false },
  { name: "notes", kind: "unknown", required: false },
  { name: "signer", kind: "unknown", required: false },
];

/**
 * v2: a assinatura ganha forma, com os limites que `submit_signed_quote_response`
 * já impõe no banco e que hoje voltam como 400 genérico
 * (supabase/migrations/20261209133000_edg29_observacao_na_aprovacao_publica.sql:25-31:
 * nome 2..200, documento de 11 ou 14 dígitos, data URL PNG de 40..262144,
 * observação até 2000). `signer.notes` está declarado porque o front manda o
 * objeto inteiro do modal (`signer: sigData`, src/pages/QuoteApprovalPage.tsx:44-52)
 * e sem ele a v2 recusaria a chave do próprio chamador.
 */
const QUOTE_APPROVAL_V2: readonly ContractFieldSpec[] = [
  { name: "action", kind: "enum", required: true, values: ["get_data", "respond"] },
  { name: "token", kind: "string", required: true, min: 1, max: 200 },
  { name: "status", kind: "enum", required: false, values: ["approved", "rejected"] },
  { name: "notes", kind: "string", required: false, max: 2000, nullable: true },
  {
    name: "signer",
    kind: "object",
    required: false,
    fields: [
      { name: "name", kind: "string", required: true, min: 2, max: 200 },
      { name: "document", kind: "string", required: true, min: 11, max: 14 },
      { name: "signatureDataUrl", kind: "string", required: true, min: 40, max: 262144 },
      { name: "notes", kind: "string", required: false, max: 2000, nullable: true },
    ],
  },
];

/**
 * Como `versionar`, mas registrando quais campos a v2 retira de propósito.
 * Aqui são os quatro campos de destinatário: a v1 precisa declará-los para que
 * `unknownKeys: "strip"` não os apague antes do 422 da própria função, e a v2
 * os retira para que `reject` os recuse como `unknown_field`. Declará-los na v2
 * seria passar a aceitar o que o 422 existe para barrar.
 */
function comCamposRetirados(
  endpoint: string,
  fieldsV1: readonly ContractFieldSpec[],
  fieldsV2: readonly ContractFieldSpec[],
  camposRetirados: readonly string[],
  observacao: string,
): Record<ContractVersion, ContractSpec> {
  const base = versionar(endpoint, fieldsV1, fieldsV2, observacao);
  return { v1: base.v1, v2: { ...base.v2, camposRetirados } };
}

export const CONTRATOS: Record<string, Record<ContractVersion, ContractSpec>> = {
  "send-transactional-email": comCamposRetirados(
    "send-transactional-email",
    EMAIL_TRANSACIONAL_V1,
    EMAIL_TRANSACIONAL_V2,
    ["recipient_email", "recipient_name", "data", "action_url"],
    "Chamado pelo front autenticado; destinatário é resolvido no servidor (resolve.ts), nunca no corpo.",
  ),
  "send-newsletter": versionar(
    "send-newsletter",
    NEWSLETTER_V1,
    NEWSLETTER_V2,
    "Disparo manual do /admin/newsletter (supervisor); lista vem de newsletter_subscribers.",
  ),
  "kit-ai-builder": versionar(
    "kit-ai-builder",
    KIT_AI_V1,
    KIT_AI_V2,
    "Prompt natural do usuário autenticado para o gateway de IA.",
  ),
  "quote-approval": versionar(
    "quote-approval",
    QUOTE_APPROVAL_V1,
    QUOTE_APPROVAL_V2,
    "Portal público do cliente: token + action são o contrato de entrada desde sempre.",
  ),
};

export const LEGADAS: Record<string, LegacyMessages> = {
  // JSON quebrado e corpo vazio caíam em `json({ error: "json_invalido" }, 400)`
  // (index.ts:66-70); corpo bem-formado com campo errado respondia
  // `payload_invalido` (index.ts:73,79).
  "send-transactional-email": {
    validation_failed: "payload_invalido",
    invalid_json: "json_invalido",
    empty_body: "json_invalido",
  },
  // Mesma divisão: `json_invalido` no catch do `req.json()` (index.ts:47-51) e
  // `payload_invalido` para corpo que não é objeto (newsletter-mail.ts:33).
  "send-newsletter": {
    validation_failed: "payload_invalido",
    invalid_json: "json_invalido",
    empty_body: "json_invalido",
  },
  // A função nunca distinguiu corpo vazio de prompt ausente: `.catch(() => ({}))`
  // mandava os dois para a mesma recusa (index.ts:33-39).
  "kit-ai-builder": {
    validation_failed: "prompt inválido (6–2000 chars)",
    invalid_json: "prompt inválido (6–2000 chars)",
    empty_body: "prompt inválido (6–2000 chars)",
  },
  // `JSON inválido.` vem do catch do `req.json()` (index.ts:33) e
  // `Requisição inválida.` da checagem de token/action (index.ts:35-37).
  "quote-approval": {
    validation_failed: "Requisição inválida.",
    invalid_json: "JSON inválido.",
    empty_body: "JSON inválido.",
  },
};
