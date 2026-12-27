// Contratos de entrada do grupo "sicoob-pedidos". Preenchido por lote.
import type { ContractFieldSpec, ContractSpec, ContractVersion } from "./_base.ts";
import { legadaUnica, versionar } from "./_base.ts";
import type { LegacyMessages } from "./_base.ts";

// ========== sicoob-reorder ==========
// Chamado pelo front autenticado em src/services/QuoteService.ts:523 e :552
// (`{ sourceQuoteId, idempotencyKey }` / `{ orderId, idempotencyKey }`) e em
// src/services/sicoob/orderService.ts:313 (`{ orderId, idempotencyKey }`) e
// :328 (`{ revalidateQuoteId }`, sem chave de idempotência).
//
// Hoje a função lê `await req.json() as ReorderRequestBody`
// (supabase/functions/sicoob-reorder/index.ts:396) e decide tudo por
// `typeof === "string"` (index.ts:397-408, :428). Valor de outro tipo não é
// recusado: ele some do `filter` e o pedido cai na regra de origem única
// (index.ts:400-402).

/**
 * v1: nenhum campo endurecido. Qualquer um dos quatro pode vir com outro tipo
 * (ou `null`) que a função de hoje simplesmente o ignora e responde pela regra
 * de origem única; declarar `string` aqui recusaria um corpo que hoje funciona
 * (ex.: `{ orderId: null, sourceQuoteId: "<uuid>" }`).
 */
const REORDER_FIELDS_V1: readonly ContractFieldSpec[] = [
  { name: "orderId", kind: "unknown", required: false },
  { name: "sourceQuoteId", kind: "unknown", required: false },
  { name: "revalidateQuoteId", kind: "unknown", required: false },
  { name: "idempotencyKey", kind: "unknown", required: false },
];

/**
 * v2: os três seletores são id de `sicoob_orders`/`quotes` e vão direto para
 * `.eq("id", ...)` (index.ts:83, :108, :193), então `uuid`. O teto de
 * `idempotencyKey` é o que as RPCs já exigem:
 * `length(trim(p_idempotency_key)) NOT BETWEEN 8 AND 128` reprova a chamada
 * (supabase/migrations/20260913120002_sicoob_reorder_atomic_followup.sql:26 e :80).
 * Segue opcional porque a revalidação não manda chave (orderService.ts:328).
 */
const REORDER_FIELDS_V2: readonly ContractFieldSpec[] = [
  { name: "orderId", kind: "uuid", required: false },
  { name: "sourceQuoteId", kind: "uuid", required: false },
  { name: "revalidateQuoteId", kind: "uuid", required: false },
  { name: "idempotencyKey", kind: "string", required: false, min: 8, max: 128 },
];

// ========== sicoob-artwork-register ==========
// `orderId` e `filePath` já são exigidos como string: faltando um,
// supabase/functions/sicoob-artwork-register/index.ts:47-49 devolve
// 400 {"error":"Pedido ou caminho da arte inválido."}. Nenhum `min` na v1: hoje
// string vazia passa por esse `typeof` e é recusada adiante por
// `assertArtworkPath` (identity.ts:17), com outra mensagem.
const ARTWORK_REGISTER_FIELDS_V1: readonly ContractFieldSpec[] = [
  { name: "orderId", kind: "string", required: true },
  { name: "filePath", kind: "string", required: true },
];

/**
 * v2: `orderId` é UUID e `filePath` tem de começar por `<orderId>/artwork/`,
 * duas exigências que `assertArtworkPath` (identity.ts:6-7, :17) já aplica —
 * aqui elas só passam a valer antes do download. O `max` não corta caminho
 * real (36 do UUID + `/artwork/` + nome do arquivo): limita o payload.
 */
const ARTWORK_REGISTER_FIELDS_V2: readonly ContractFieldSpec[] = [
  { name: "orderId", kind: "uuid", required: true },
  { name: "filePath", kind: "string", required: true, min: 1, max: 512 },
];

export const CONTRATOS: Record<string, Record<ContractVersion, ContractSpec>> = {
  "sicoob-reorder": versionar(
    "sicoob-reorder",
    REORDER_FIELDS_V1,
    REORDER_FIELDS_V2,
    "Chamado pelo front autenticado (QuoteService.reorder/reorderFromOrder, " +
      "sicoobOrderService.reorderOrder/revalidateReorderQuote).",
  ),
  "sicoob-artwork-register": versionar(
    "sicoob-artwork-register",
    ARTWORK_REGISTER_FIELDS_V1,
    ARTWORK_REGISTER_FIELDS_V2,
    "Chamado pelo front autenticado depois do upload da arte no bucket privado.",
  ),
};

export const LEGADAS: Record<string, LegacyMessages> = {
  // Único texto estável que a função devolve hoje para corpo inválido: 400
  // {"error":"Informe uma única origem válida para a recompra."}
  // (sicoob-reorder/index.ts:401). JSON malformado caía no catch genérico como
  // 500 {"error":"erro_interno"} (index.ts:462) — agora vira 400 com este texto.
  "sicoob-reorder": legadaUnica("Informe uma única origem válida para a recompra."),
  // sicoob-artwork-register/index.ts:48. JSON malformado vazava a mensagem do
  // parser do Deno no mesmo 400 (index.ts:85-86); passa a ser este texto.
  "sicoob-artwork-register": legadaUnica("Pedido ou caminho da arte inválido."),
};
