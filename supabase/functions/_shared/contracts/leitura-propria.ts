// Contratos de entrada do grupo "leitura-propria": endpoints que leem o corpo
// por conta propria (teto de tamanho, assinatura sobre os bytes originais) e
// por isso validam com `parseContractText`, nao com `parseContractBody`.
//
// `webhook-inbound` NAO esta aqui de proposito: segue isento. Ele nao le campo
// nenhum do corpo — grava o JSON inteiro em `inbound_webhook_events`
// (index.ts:117-122), o processador repassa o mesmo valor sem tocar
// (inbound-webhook-processor/index.ts:57) e a tela so imprime
// (InboundEventsPanel.tsx:151). O conjunto de provedores e configurado em
// linha de tabela (`inbound_webhook_endpoints`, qualquer slug), entao nao ha
// campo comum para declarar: uma v2 com `unknownKeys: "reject"` e nenhum campo
// so aceitaria `{}` e recusaria todo payload real. Alem disso corpo nao-JSON
// hoje e aceito (`parsePayloadSafely` devolve `null` e o evento e gravado,
// inbound-policy.ts:107-112), logo qualquer contrato endureceria a v1.
import type { ContractFieldSpec, ContractSpec, ContractVersion } from "./_base.ts";
import type { LegacyMessages } from "./_base.ts";
import { versionar } from "./_base.ts";

// ========== quote-price-attestation ==========
// O corpo e lido em `handler.ts:230` com `readBoundedBody(req, 524_288)` (413
// proprio acima de 512 KiB) e so entao desserializado. Em producao a chamada
// chega por `sicoob-kit-quote`, que le o texto uma vez, roteia por
// `op === 'price-attestation'` e remonta o Request com o MESMO texto
// (sicoob-kit-quote/index.ts:106-129): por isso `op` precisa estar declarado
// nas duas versoes, senao a v1 o descartaria e a v2 o recusaria.
// Payload real: `QuoteService.requestQuotePriceAttestation`
// (src/services/QuoteService.ts:288-296) manda
// `{ op, quote, items, history, quoteId, expectedRowVersion }`, com os dois
// ultimos explicitamente `null` quando e criacao.

/**
 * v1: exatamente o que `handler.ts:238-239` ja recusa com o texto
 * `O conteúdo do orçamento não pode ser atestado.` — `quote` objeto, `items`
 * lista de ate 200 e `history` lista. O teto de 200 entra na v1 porque divide
 * a MESMA condicao e o MESMO texto daquela linha; nao e endurecimento.
 *
 * Tudo o mais fica `unknown`: a forma de item (handler.ts:243-248), os tetos de
 * personalizacao e de historico (handler.ts:254-259) e a regra de
 * `quoteId`/`expectedRowVersion` (handler.ts:260-265) tem cada um texto proprio
 * de 400/413, e `legacyMessages` carrega um texto por codigo. Esses campos
 * precisam estar declarados mesmo como `unknown`: com `unknownKeys: "strip"` a
 * v1 apagaria `quoteId`/`expectedRowVersion` do corpo e toda edicao de
 * orcamento viraria criacao.
 */
const ATESTADO_V1: readonly ContractFieldSpec[] = [
  { name: "op", kind: "unknown", required: false },
  { name: "quote", kind: "record", required: true },
  { name: "items", kind: "array", required: true, max: 200 },
  { name: "history", kind: "array", required: true },
  { name: "quoteId", kind: "unknown", required: false },
  { name: "expectedRowVersion", kind: "unknown", required: false },
];

/**
 * Personalizacao como `buildAtomicQuoteItems` monta hoje
 * (src/hooks/quotes/quoteHelpers.ts:270-283) — mesmo conjunto que o handler le
 * do banco para comparar (handler.ts:315). Declarada por inteiro porque na v2
 * `unknownKeys: "reject"` desce na recursao: campo faltando aqui recusaria o
 * payload real.
 */
const ATESTADO_PERSONALIZACAO_V2: readonly ContractFieldSpec[] = [
  { name: "technique_id", kind: "string", required: false, nullable: true },
  { name: "technique_name", kind: "string", required: false, nullable: true },
  { name: "colors_count", kind: "number", required: false, nullable: true },
  { name: "positions_count", kind: "number", required: false, nullable: true },
  { name: "area_cm2", kind: "number", required: false, nullable: true },
  { name: "width_cm", kind: "number", required: false, nullable: true },
  { name: "height_cm", kind: "number", required: false, nullable: true },
  { name: "personalized_quantity", kind: "number", required: false, nullable: true },
  { name: "setup_cost", kind: "number", required: false, nullable: true },
  { name: "unit_cost", kind: "number", required: false, nullable: true },
  { name: "total_cost", kind: "number", required: false, nullable: true },
  { name: "notes", kind: "string", required: false, nullable: true },
];

/**
 * Item do orcamento atestado: as tres exigencias de `handler.ts:245-247`
 * (`product_id` nao vazio, `product_name` string, `quantity` inteiro de 1 a
 * 100.000) mais o restante da forma que o front envia
 * (src/hooks/quotes/quoteHelpers.ts:251-284), que e tambem a de
 * `AttestableQuoteItem` (contract.ts:29-45). `id` so viaja quando casa com
 * uuid (quoteHelpers.ts:252), por isso `kind: "uuid"`.
 */
const ATESTADO_ITEM_V2: readonly ContractFieldSpec[] = [
  { name: "id", kind: "uuid", required: false },
  { name: "product_id", kind: "string", required: true, min: 1 },
  { name: "product_name", kind: "string", required: true },
  { name: "product_sku", kind: "string", required: false, nullable: true },
  { name: "product_image_url", kind: "string", required: false, nullable: true },
  { name: "quantity", kind: "int", required: true, min: 1, max: 100_000 },
  { name: "unit_price", kind: "number", required: false, nullable: true },
  { name: "unit_cost", kind: "number", required: false, nullable: true },
  { name: "color_name", kind: "string", required: false, nullable: true },
  { name: "color_hex", kind: "string", required: false, nullable: true },
  { name: "size_code", kind: "string", required: false, nullable: true },
  { name: "gender", kind: "string", required: false, nullable: true },
  { name: "notes", kind: "string", required: false, nullable: true },
  { name: "kit_group_id", kind: "string", required: false, nullable: true },
  { name: "kit_name", kind: "string", required: false, nullable: true },
  { name: "source_variant_id", kind: "string", required: false, nullable: true },
  { name: "source_variant_sku", kind: "string", required: false, nullable: true },
  { name: "price_confirmed_at", kind: "string", required: false, nullable: true },
  {
    name: "personalizations",
    kind: "array",
    required: false,
    nullable: true,
    fields: ATESTADO_PERSONALIZACAO_V2,
  },
];

/**
 * v2: a forma de item que hoje e checada a mao em `handler.ts:243-248` vira
 * schema (com os campos que o front manda, para o payload real passar), e
 * `quoteId`/`expectedRowVersion` ganham tipo — hoje `quoteId` so e lido se for
 * string (handler.ts:260) e `expectedRowVersion` passa por `Number()`
 * (handler.ts:261), entao string numerica cola.
 *
 * Ficam FORA da v2, de proposito, os tetos que hoje devolvem 413 — mais de 50
 * personalizacoes no orcamento, mais de 10 por item (handler.ts:254-257) e
 * historico acima de 100 (handler.ts:259). Sao protecao de tamanho, e trazer
 * esses limites para o schema trocaria 413 por 422; as checagens continuam onde
 * estao. O teto de 200 itens fica no schema porque la o status ja e 400.
 */
const ATESTADO_V2: readonly ContractFieldSpec[] = [
  { name: "op", kind: "enum", required: false, values: ["price-attestation"] },
  { name: "quote", kind: "record", required: true },
  { name: "items", kind: "array", required: true, max: 200, fields: ATESTADO_ITEM_V2 },
  { name: "history", kind: "array", required: true },
  { name: "quoteId", kind: "uuid", required: false, nullable: true },
  { name: "expectedRowVersion", kind: "int", required: false, min: 1, nullable: true },
];

export const CONTRATOS: Record<string, Record<ContractVersion, ContractSpec>> = {
  "quote-price-attestation": versionar(
    "quote-price-attestation",
    ATESTADO_V1,
    ATESTADO_V2,
    "Corpo lido com teto de 512 KiB em handler.ts:230 (413 proprio) e validado " +
      "com parseContractText depois disso; em producao chega remontado por " +
      "sicoob-kit-quote, com `op: price-attestation` no corpo.",
  ),
};

export const LEGADAS: Record<string, LegacyMessages> = {
  // `invalid_json` e `empty_body` sao o mesmo texto porque hoje tambem o sao:
  // corpo vazio chega como `''` de `readBoundedBody` (contract.ts:69) e morre
  // no `JSON.parse` de handler.ts:234, caindo no catch de handler.ts:236.
  // `validation_failed` e o texto de handler.ts:240, a unica recusa de 400 que
  // o schema da v1 reproduz; os outros tres textos de 400 continuam saindo das
  // checagens a mao, que seguem depois do contrato.
  "quote-price-attestation": {
    validation_failed: "O conteúdo do orçamento não pode ser atestado.",
    invalid_json: "O corpo da solicitação não contém JSON válido.",
    empty_body: "O corpo da solicitação não contém JSON válido.",
  },
};
