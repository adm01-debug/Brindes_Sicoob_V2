// Contratos de entrada do grupo "sicoob-aprovacoes". Preenchido por lote.
import type { ContractFieldSpec, ContractSpec, ContractVersion } from "./_base.ts";
import type { LegacyMessages } from "./_base.ts";
import { versionar } from "./_base.ts";

// ========== sicoob-approval-notifications ==========
// Dois chamadores, dois formatos, nenhum deles atualizado junto com a edge:
//   1. pg_cron a cada minuto, via dispatch_sicoob_approval_worker(), com
//      `{"action":"process_queue"}`
//      (supabase/migrations/20260922224300_schedule_sicoob_approval_worker.sql:39).
//   2. Database Webhook de INSERT em sicoob_approval_requests, no envelope
//      nativo (`{type,schema,table,record,old_record}`) ou embrulhado em
//      `payload` — a função aceita os dois
//      (supabase/functions/sicoob-approval-notifications/index.ts:49-50).

/**
 * v1 não exige campo nenhum e não fixa forma: hoje a função aceita QUALQUER
 * JSON objeto e decide pelo conteúdo (`event?.action !== 'process_queue'`,
 * `event?.type !== 'INSERT'`, index.ts:48-52). Corpo irreconhecível já sai em
 * 400 `evento_invalido` pela própria lógica — não é o parse que recusa.
 * Marcar qualquer campo como obrigatório aqui quebraria um dos dois chamadores,
 * porque os campos do cron e os do webhook são disjuntos.
 */
const NOTIFICACOES_FIELDS_V1: readonly ContractFieldSpec[] = [
  { name: "action", kind: "unknown", required: false },
  { name: "type", kind: "unknown", required: false },
  { name: "schema", kind: "unknown", required: false },
  { name: "table", kind: "unknown", required: false },
  { name: "record", kind: "unknown", required: false },
  { name: "payload", kind: "unknown", required: false },
  { name: "old_record", kind: "unknown", required: false },
];

/**
 * v2 fixa os dois formatos reais: `action` só tem um valor útil, `type` é o do
 * Database Webhook, e `schema`/`table` são identificadores de Postgres (limite
 * de 63 caracteres do NAMEDATALEN).
 *
 * `record`, `payload` e `old_record` ficam em `record` (chaves livres) de
 * propósito: o Database Webhook manda a LINHA INTEIRA de
 * sicoob_approval_requests em `record`, e `unknownKeys: "reject"` recusaria
 * cada coluna que não estivesse declarada aqui. A função só lê `record.id`.
 */
const NOTIFICACOES_FIELDS_V2: readonly ContractFieldSpec[] = [
  { name: "action", kind: "enum", required: false, values: ["process_queue"] },
  { name: "type", kind: "enum", required: false, values: ["INSERT", "UPDATE", "DELETE"] },
  { name: "schema", kind: "string", required: false, min: 1, max: 63 },
  { name: "table", kind: "string", required: false, min: 1, max: 63 },
  { name: "record", kind: "record", required: false, nullable: true },
  { name: "payload", kind: "record", required: false, nullable: true },
  { name: "old_record", kind: "record", required: false, nullable: true },
];

// ========== sicoob-approval-reconciliation ==========
// Chamada só pelo painel /admin/sicoob de supervisor autenticado
// (src/pages/admin/sicoob/SicoobApprovalReconciliationPage.tsx:39), com
// `{action:"list"}` (:165) ou `{action:"reconcile",deliveryId,resolution,
// reason,providerId}` (:49-55).

/**
 * `action` é o único campo que a função comprovadamente já exige: sem ele, o
 * corpo não casa `=== "list"` (index.ts:21) nem `!== "reconcile"` (index.ts:48)
 * e já sai hoje em 400 `reconciliacao_invalida` (index.ts:52).
 *
 * Os demais ficam `unknown` opcional porque no caminho `list` eles não são
 * validados de forma nenhuma hoje: `{action:"list", deliveryId:123}` responde
 * 200. Declarar `uuid`/`enum`/`string` já na v1 passaria a recusar esse corpo.
 * `providerId` precisa aceitar `null` explícito — é o que o painel manda quando
 * a resolução é `requeue` (:54).
 */
const RECONCILIACAO_FIELDS_V1: readonly ContractFieldSpec[] = [
  { name: "action", kind: "string", required: true, min: 1 },
  { name: "deliveryId", kind: "unknown", required: false },
  { name: "resolution", kind: "unknown", required: false },
  { name: "reason", kind: "unknown", required: false },
  { name: "providerId", kind: "unknown", required: false },
];

/**
 * v2 transcreve o que a função e a RPC já conferem depois: `deliveryId` é uuid
 * (index.ts:48), `resolution` é um par fechado (index.ts:49) e os limites de
 * `reason` (10 a 500) e de `providerId` (200) são os da própria
 * `reconcile_sicoob_approval_delivery`
 * (supabase/migrations/20260922225300_sicoob_approval_outbox_reconciliation.sql:131-133).
 * Continuam opcionais: `{action:"list"}` não manda nenhum deles.
 */
const RECONCILIACAO_FIELDS_V2: readonly ContractFieldSpec[] = [
  { name: "action", kind: "enum", required: true, values: ["list", "reconcile"] },
  { name: "deliveryId", kind: "uuid", required: false },
  { name: "resolution", kind: "enum", required: false, values: ["delivered", "requeue"] },
  { name: "reason", kind: "string", required: false, min: 10, max: 500 },
  { name: "providerId", kind: "string", required: false, max: 200, nullable: true },
];

export const CONTRATOS: Record<string, Record<ContractVersion, ContractSpec>> = {
  "sicoob-approval-notifications": versionar(
    "sicoob-approval-notifications",
    NOTIFICACOES_FIELDS_V1,
    NOTIFICACOES_FIELDS_V2,
    "Chamada por pg_cron (`{\"action\":\"process_queue\"}`) e pelo Database Webhook de INSERT em sicoob_approval_requests.",
  ),
  "sicoob-approval-reconciliation": versionar(
    "sicoob-approval-reconciliation",
    RECONCILIACAO_FIELDS_V1,
    RECONCILIACAO_FIELDS_V2,
    "Chamada pelo painel de supervisor em src/pages/admin/sicoob/SicoobApprovalReconciliationPage.tsx:39.",
  ),
};

export const LEGADAS: Record<string, LegacyMessages> = {
  // Textos exatos que a função já devolvia em 400: `json_invalido` para corpo
  // não-JSON (index.ts:45) — e corpo vazio cai no mesmo `catch`, porque
  // `req.json()` lança com corpo vazio — e `evento_invalido` para corpo que não
  // é um evento reconhecido (index.ts:51), que é o que a validação de forma
  // passa a recusar.
  "sicoob-approval-notifications": {
    validation_failed: "evento_invalido",
    invalid_json: "json_invalido",
    empty_body: "json_invalido",
  },
  // Mesma divisão: `json_invalido` no catch do `req.json()` (index.ts:19) e
  // `reconciliacao_invalida` para corpo bem-formado que não passa na checagem
  // de campos (index.ts:52).
  "sicoob-approval-reconciliation": {
    validation_failed: "reconciliacao_invalida",
    invalid_json: "json_invalido",
    empty_body: "json_invalido",
  },
};
