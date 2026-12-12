// Regras puras de sync-quote-bitrix (EDG-12), sem Deno.* nem I/O, para serem
// testadas pelo Vitest e reaproveitadas pelo handler.

/** Orçamento só vai ao CRM depois de enviado ao cliente ou aprovado. */
export const CRM_SYNC_ELIGIBLE_STATUSES = ["sent", "viewed", "approved", "approved_singular"] as const;

export function isQuoteEligibleForCrmSync(status: string | null | undefined): boolean {
  return !!status && (CRM_SYNC_ELIGIBLE_STATUSES as readonly string[]).includes(status);
}

/** Teto por orçamento: o n8n é idempotente pelo quote_id, mas não vale martelá-lo. */
export const CRM_SYNC_RATE_LIMIT = { maxRequests: 5, windowSeconds: 60 } as const;

export type SellerBitrixRow = {
  email: string | null;
  bitrix_seller_id: number | null;
  ativo: boolean | null;
  color_hex?: string | null;
};

const COLOR_HEX_SHAPE = /^#[0-9A-Fa-f]{6}$/;

export function normalizeSellerEmail(email: string | null | undefined): string | null {
  const normalized = (email ?? "").trim().toLowerCase();
  return normalized || null;
}

/** ID do responsável no Bitrix24 para o e-mail do vendedor; vínculo inativo ou inválido não conta. */
export function resolveSellerId(rows: SellerBitrixRow[], email: string | null | undefined): number | undefined {
  const wanted = normalizeSellerEmail(email);
  if (!wanted) return undefined;
  const row = rows.find((candidate) => normalizeSellerEmail(candidate.email) === wanted);
  if (!row || row.ativo === false) return undefined;
  const id = Number(row.bitrix_seller_id);
  return Number.isSafeInteger(id) && id > 0 ? id : undefined;
}

/** Cor (hex) do vendedor no Bitrix24 para o e-mail informado; vínculo inativo, ausente ou cor inválida não conta. */
export function resolveSellerColor(rows: SellerBitrixRow[], email: string | null | undefined): string | null {
  const wanted = normalizeSellerEmail(email);
  if (!wanted) return null;
  const row = rows.find((candidate) => normalizeSellerEmail(candidate.email) === wanted);
  if (!row || row.ativo === false) return null;
  const color = row.color_hex ?? null;
  return typeof color === "string" && COLOR_HEX_SHAPE.test(color) ? color : null;
}

/** Assinatura HMAC SHA-256 de `${timestamp}.${body}`, no formato `sha256=<hex>`. */
export async function signWebhookBody(secret: string, timestamp: string, body: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(`${timestamp}.${body}`));
  const hex = Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `sha256=${hex}`;
}
