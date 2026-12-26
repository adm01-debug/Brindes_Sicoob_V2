// Registro dos contratos de entrada das edge functions, por endpoint e versão.
//
// Fonte única: a edge monta o schema Zod daqui (`buildContractSchema`) e a
// suíte de contrato gera os casos (válido, campo ausente, tipo errado, valor
// vazio) da mesma especificação. Contrato só muda aqui.
//
// Regra de versão:
//   v1 = o que os consumidores de hoje já recebem. Mesmos campos aceitos,
//        mesmo status (400) e MESMA mensagem de erro de antes. Não endureça a
//        v1: triggers de banco, pg_cron, n8n e Bitrix não são atualizados junto
//        com um deploy da edge.
//   v2 = envelope único `{ code, message, fields }` com 422, limites de
//        tamanho e recusa de chave desconhecida. Entra por opção do chamador
//        (`X-Contract-Version: v2`).

import type { ContractFieldSpec, ContractSpec, ContractVersion } from "./contract-envelope.ts";
import { versionar } from "./contracts/_base.ts";
import { CONTRATOS as CONTRATOS_PEDIDOS, LEGADAS as LEGADAS_PEDIDOS } from "./contracts/sicoob-pedidos.ts";
import { CONTRATOS as CONTRATOS_SEGURANCA, LEGADAS as LEGADAS_SEGURANCA } from "./contracts/seguranca.ts";
import { CONTRATOS as CONTRATOS_RELATORIOS, LEGADAS as LEGADAS_RELATORIOS } from "./contracts/relatorios-bi.ts";
import { CONTRATOS as CONTRATOS_OPERACAO, LEGADAS as LEGADAS_OPERACAO } from "./contracts/operacao.ts";
import { CONTRATOS as CONTRATOS_COMUNICACAO, LEGADAS as LEGADAS_COMUNICACAO } from "./contracts/comunicacao.ts";
import { CONTRATOS as CONTRATOS_APROVACOES, LEGADAS as LEGADAS_APROVACOES } from "./contracts/sicoob-aprovacoes.ts";

// ========== admin-audit-hook ==========
// Chamado pelo front autenticado em src/utils/adminAudit.ts:39-51.
// `action` e `resource_type` são NOT NULL em admin_audit_log
// (supabase/migrations/20260513180124_4535e349-2899-4c5e-93d8-b53c4217b94e.sql:17-18),
// então corpo sem event_type/entity_type sempre falhou — só que no INSERT,
// depois do hash, caindo no catch genérico como 400 `{"error":"request_failed"}`.

/** v1: só o que o banco já exigia. Sem teto novo, para não recusar o que antes gravava. */
const AUDIT_HOOK_FIELDS_V1: readonly ContractFieldSpec[] = [
  { name: "event_type", kind: "string", required: true, min: 1 },
  { name: "entity_type", kind: "string", required: true, min: 1 },
  { name: "entity_id", kind: "string", required: false, nullable: true },
  { name: "payload", kind: "unknown", required: false },
  { name: "previous_state", kind: "unknown", required: false },
  // Na v1 `metadata` segue `unknown`: antes qualquer valor era espalhado com
  // `{...metadata}` e gravado, e recusar isso agora quebraria chamador que já
  // manda algo fora de objeto.
  { name: "metadata", kind: "unknown", required: false },
];

/**
 * v2: tetos medidos na tabela viva (21.779 linhas em 25/12/2026: maior `action`
 * 19 chars, maior `resource_type` 18, maior `resource_id` 36), com folga larga,
 * e `metadata` obrigatoriamente objeto — espalhar uma string em
 * `details.metadata` gravaria índice de caractere.
 */
const AUDIT_HOOK_FIELDS_V2: readonly ContractFieldSpec[] = [
  { name: "event_type", kind: "string", required: true, min: 1, max: 120 },
  { name: "entity_type", kind: "string", required: true, min: 1, max: 120 },
  { name: "entity_id", kind: "string", required: false, max: 200, nullable: true },
  { name: "payload", kind: "unknown", required: false },
  { name: "previous_state", kind: "unknown", required: false },
  { name: "metadata", kind: "record", required: false, nullable: true },
];

// ========== webhook-dispatcher ==========
// Chamado por triggers de banco (dispatch_quote_webhook_event) e pelo painel
// /admin/conexoes. Transcrito do `BodySchema` que a função já aplicava:
// event z.string().min(1); payload z.unknown().optional(); os quatro ids
// z.string().uuid().optional(); retry_after_attempt z.number().int().min(0).max(4)
// .optional(); test_mode z.boolean().optional().
const DISPATCHER_FIELDS: readonly ContractFieldSpec[] = [
  { name: "event", kind: "string", required: true, min: 1 },
  { name: "payload", kind: "unknown", required: false },
  { name: "replay_delivery_id", kind: "uuid", required: false },
  { name: "target_webhook_id", kind: "uuid", required: false },
  { name: "retry_after_attempt", kind: "int", required: false, min: 0, max: 4 },
  { name: "test_mode", kind: "boolean", required: false },
  { name: "test_webhook_id", kind: "uuid", required: false },
  { name: "test_config_id", kind: "uuid", required: false },
];

// ========== inbound-webhook-processor ==========
// Chamado por pg_cron a cada 2 min via dispatch_inbound_webhook_processor()
// (supabase/migrations/20261212030000_edg17_roteador_webhooks_entrada.sql:202).
// O cron manda `{"action":"process","origem":"cron-edg17"}`; hoje o handler lê
// `limit`/`max_attempts` com `Number.isInteger` e cai no default quando o tipo
// está errado — sem teto para `limit`.
const INBOUND_PROCESSOR_FIELDS: readonly ContractFieldSpec[] = [
  { name: "limit", kind: "int", required: false, min: 1, max: 500 },
  { name: "max_attempts", kind: "int", required: false, min: 1, max: 50 },
  { name: "action", kind: "string", required: false, max: 50 },
  { name: "origem", kind: "string", required: false, max: 100 },
];

/**
 * Mensagem que a v1 devolve, por código de erro — exatamente a que o endpoint
 * já respondia antes de ter contrato. É o que mantém a retrocompatibilidade
 * para quem casa o texto do erro, não só o status.
 */
import type { LegacyMessages } from "./contracts/_base.ts";
export type { LegacyMessages };

/** Endpoints cujo contrato já é aplicado pela própria função. */
export const EDGE_CONTRACTS: Record<string, Record<ContractVersion, ContractSpec>> = {
  ...CONTRATOS_PEDIDOS,
  ...CONTRATOS_SEGURANCA,
  ...CONTRATOS_RELATORIOS,
  ...CONTRATOS_OPERACAO,
  ...CONTRATOS_COMUNICACAO,
  ...CONTRATOS_APROVACOES,
  "admin-audit-hook": versionar(
    "admin-audit-hook",
    AUDIT_HOOK_FIELDS_V1,
    AUDIT_HOOK_FIELDS_V2,
    "Chamado pelo front autenticado em src/utils/adminAudit.ts:39-51.",
  ),
  "webhook-dispatcher": versionar(
    "webhook-dispatcher",
    DISPATCHER_FIELDS,
    DISPATCHER_FIELDS,
    "Chamado por triggers de banco (dispatch_quote_webhook_event) e pelo painel /admin/conexoes.",
  ),
};

/**
 * Mensagens legadas da v1, por endpoint — exatamente o texto que cada função
 * respondia antes de ter contrato.
 */
export const EDGE_CONTRACT_LEGACY_MESSAGES: Record<string, LegacyMessages> = {
  ...LEGADAS_PEDIDOS,
  ...LEGADAS_SEGURANCA,
  ...LEGADAS_RELATORIOS,
  ...LEGADAS_OPERACAO,
  ...LEGADAS_COMUNICACAO,
  ...LEGADAS_APROVACOES,
  // Antes, QUALQUER falha (inclusive corpo não-JSON e INSERT sem campo
  // obrigatório) caía no mesmo catch: 400 {"error":"request_failed"}.
  "admin-audit-hook": {
    validation_failed: "request_failed",
    invalid_json: "request_failed",
    empty_body: "request_failed",
  },
  // `BodySchema.safeParse(await req.json().catch(() => ({})))` fazia corpo
  // vazio, JSON malformado e campo inválido caírem todos em "Invalid body".
  "webhook-dispatcher": {
    validation_failed: "Invalid body",
    invalid_json: "Invalid body",
    empty_body: "Invalid body",
  },
  // Hoje payload inválido não produz erro nenhum aqui: `req.json().catch(() => ({}))`
  // e os campos caem no default. Quando o contrato for ligado, a v1 passa a
  // recusar com este texto.
  "inbound-webhook-processor": {
    validation_failed: "Invalid body",
    invalid_json: "Invalid body",
    empty_body: "Invalid body",
  },
};

/**
 * Contrato escrito e coberto por teste, mas AINDA NÃO aplicado pela função.
 * Separado de `EDGE_CONTRACTS` de propósito: contrato declarado como aplicado
 * sem a função validar é contrato de fachada — o endpoint promete `limit` entre
 * 1 e 500 e aceita 5000.
 *
 * `inbound-webhook-processor` está aqui porque a PR #1235 (511 arquivos) altera
 * `supabase/functions/inbound-webhook-processor/index.ts` e
 * `supabase/functions/webhook-inbound/router.ts`; o fluxo do repo proíbe mexer
 * em arquivo de PR alheia aberta. Ligar o contrato é uma linha em `index.ts`
 * (`parseContractBody` com `allowEmptyBody: true`) depois que aquela PR fechar.
 */
/**
 * Linha de composição do kit, como `validLine` já exige hoje em
 * `sicoob-kit-quote/index.ts:65-76`.
 */
const KIT_LINE_FIELDS: readonly ContractFieldSpec[] = [
  { name: "lineId", kind: "string", required: true },
  { name: "productId", kind: "string", required: true },
  { name: "kind", kind: "enum", required: true, values: ["box", "item"] },
  { name: "unitsPerKit", kind: "int", required: true },
  { name: "variantId", kind: "string", required: false, nullable: true },
  {
    name: "personalization",
    kind: "object",
    required: false,
    nullable: true,
    fields: [{ name: "techniqueId", kind: "string", required: true }],
  },
];

/**
 * v1 do kit: exige o que a função de hoje já exige (index.ts:166-178 devolve
 * 400 sem nome, tipo, chave de idempotência ou composição), mas sem teto de
 * tamanho e sem `enum`, para que valor fora da lista continue caindo no 400 da
 * própria função, com o texto de lá. O ramo do atestado de preço (`op ===
 * "price-attestation"`) desvia antes, em index.ts:106-108, e nunca chega aqui.
 */
const KIT_QUOTE_FIELDS_V1: readonly ContractFieldSpec[] = [
  { name: "kitName", kind: "string", required: true },
  { name: "kitType", kind: "string", required: true },
  { name: "identityTag", kind: "string", required: false },
  { name: "kitQuantity", kind: "unknown", required: false },
  { name: "idempotencyKey", kind: "string", required: true },
  { name: "lines", kind: "array", required: true, fields: KIT_LINE_FIELDS },
];

/** v2 do kit: os mesmos limites que o código já aplica à mão. */
const KIT_QUOTE_FIELDS_V2: readonly ContractFieldSpec[] = [
  { name: "kitName", kind: "string", required: true, min: 1, max: 120 },
  {
    name: "kitType",
    kind: "enum",
    required: true,
    values: ["montado", "original", "simples"],
  },
  { name: "identityTag", kind: "string", required: false, max: 60 },
  { name: "kitQuantity", kind: "int", required: false, min: 1 },
  { name: "idempotencyKey", kind: "string", required: true, min: 8, max: 128 },
  { name: "lines", kind: "array", required: true, min: 1, max: 50, fields: KIT_LINE_FIELDS },
];

/**
 * Item do orçamento atestado, como `handler.ts:242-246` já exige hoje.
 */
const ATTESTATION_ITEM_FIELDS: readonly ContractFieldSpec[] = [
  { name: "product_id", kind: "string", required: true, min: 1 },
  { name: "product_name", kind: "string", required: true },
  { name: "quantity", kind: "int", required: true, min: 1, max: 100_000 },
];

/**
 * v1 do atestado: exige as tres chaves que `handler.ts:236-239` ja exige, e
 * nada alem. Sem teto de itens e sem forma de item, porque cada um desses
 * limites tem hoje um texto de 400 proprio que a v1 precisa preservar.
 */
const ATTESTATION_FIELDS_V1: readonly ContractFieldSpec[] = [
  { name: "quote", kind: "record", required: true },
  { name: "items", kind: "array", required: true },
  { name: "history", kind: "array", required: true },
];

/** v2 do atestado: os mesmos limites que `handler.ts` aplica a mao. */
const ATTESTATION_FIELDS_V2: readonly ContractFieldSpec[] = [
  { name: "quote", kind: "record", required: true },
  { name: "items", kind: "array", required: true, max: 200, fields: ATTESTATION_ITEM_FIELDS },
  { name: "history", kind: "array", required: true },
];

export const EDGE_CONTRACTS_PENDENTES: Record<string, Record<ContractVersion, ContractSpec>> = {
  "inbound-webhook-processor": versionar(
    "inbound-webhook-processor",
    INBOUND_PROCESSOR_FIELDS,
    INBOUND_PROCESSOR_FIELDS,
    "Chamado por pg_cron a cada 2 min via dispatch_inbound_webhook_processor(). " +
      "Nao ligado nesta entrega: a PR #1235 altera o index.ts dessa funcao.",
  ),
  "sicoob-kit-quote": {
    v1: {
      endpoint: "sicoob-kit-quote",
      version: "v1",
      unknownKeys: "strip",
      fields: KIT_QUOTE_FIELDS_V1,
      observacao:
        "Nao ligado nesta entrega por dois motivos: a PR #1235 altera o index.ts, " +
        "e a funcao devolve tres textos de 400 diferentes (nome/tipo, identidade/" +
        "idempotencia, composicao). Ligar sem preservar os tres quebra quem ja " +
        "trata essas mensagens, e `legacyMessages` so carrega um texto por codigo.",
    },
    v2: {
      endpoint: "sicoob-kit-quote",
      version: "v2",
      unknownKeys: "reject",
      fields: KIT_QUOTE_FIELDS_V2,
      observacao: "Mesmos limites que index.ts:166-178 ja aplica a mao.",
    },
  },
  "quote-price-attestation": {
    v1: {
      endpoint: "quote-price-attestation",
      version: "v1",
      unknownKeys: "strip",
      fields: ATTESTATION_FIELDS_V1,
      observacao:
        "O corpo e lido e validado a mao em handler.ts:229-246, nao em index.ts " +
        "(que so faz Deno.serve). Nao ligado nesta entrega: a funcao devolve " +
        "cinco respostas distintas para corpo invalido (413 de tamanho e quatro " +
        "textos de 400), e `legacyMessages` carrega um texto por codigo; alem " +
        "disso o handler atende tambem por dentro de sicoob-kit-quote, cujo " +
        "index.ts esta sob a PR #1235.",
    },
    v2: {
      endpoint: "quote-price-attestation",
      version: "v2",
      unknownKeys: "reject",
      fields: ATTESTATION_FIELDS_V2,
      observacao: "Mesmos limites que handler.ts:236-246 ja aplica a mao.",
    },
  },
};

/** Todos os contratos escritos, aplicados ou não — é o que a suíte exercita. */
export const TODOS_OS_CONTRATOS: Record<string, Record<ContractVersion, ContractSpec>> = {
  ...EDGE_CONTRACTS,
  ...EDGE_CONTRACTS_PENDENTES,
};

/**
 * Endpoints de webhook que, por projeto, não têm schema de campos no corpo.
 * Ficam declarados aqui para a catraca distinguir isenção justificada de
 * endpoint esquecido.
 */
export const EDGE_CONTRACT_EXEMPTIONS: Record<string, { motivo: string; evidencia: string }> = {
  "secure-upload": {
    motivo:
      "Corpo e multipart/form-data: o arquivo chega como File e os bytes vao " +
      "direto para o SHA-256 e para o Storage. parseContractBody le req.text() " +
      "e faz JSON.parse — aplica-lo consumiria o stream e quebraria o upload. " +
      "A validacao de forma vive no handler, sobre os campos do FormData " +
      "(file obrigatorio, bucket restrito a VERIFIED_UPLOAD_BUCKETS).",
    evidencia: "supabase/functions/secure-upload/index.ts:53-63",
  },
  "sicoob-document-ingest": {
    motivo:
      "O corpo nao e JSON: e multipart/form-data com o arquivo da arte como " +
      "File binario. `parseContractBody` le texto e faz JSON.parse, entao " +
      "aplica-lo aqui recusaria toda requisicao real. A validacao de forma " +
      "vive no proprio handler, sobre os campos do FormData.",
    evidencia: "supabase/functions/sicoob-document-ingest/index.ts:90-96",
  },
  "webhook-inbound": {
    motivo:
      "Repassador: guarda o corpo cru de terceiro em inbound_webhook_events sem desserializar, " +
      "porque a assinatura HMAC é conferida sobre os bytes originais. Impor schema ao corpo " +
      "quebraria a verificação e a própria função do endpoint. O contrato dele é de cabeçalho " +
      "e slug (x-signature-256, x-event, ?slug=), já validado.",
    evidencia: "supabase/functions/webhook-inbound/index.ts:82-117",
  },
  "product-webhook": {
    motivo: "Endpoint inerte: responde 410 a qualquer requisição e não lê corpo.",
    evidencia: "supabase/functions/product-webhook/index.ts:5-11",
  },
};
