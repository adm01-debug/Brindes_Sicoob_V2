import { describe, expect, it } from "vitest";
import {
  QUOTE_STATUS_CONFIG,
  canBulkMarkQuotesPending,
  isQuoteCommerciallyEditable,
  quoteStatusRequiresDraftReset,
} from "@/lib/quote-status-config";

// Espelha o enum public.quote_status e a união de Quote["status"].
const QUOTE_STATUSES = [
  "draft", "pending", "sent", "approved", "rejected", "expired", "revision",
  "viewed", "converted", "pending_approval", "pending_singular_approval",
  "approved_singular", "rejected_singular",
] as const;

describe("QUOTE_STATUS_CONFIG", () => {
  it.each(QUOTE_STATUSES)("rotula o estado %s", (status) => {
    const config = QUOTE_STATUS_CONFIG[status];
    expect(config, `status ${status} sem configuração`).toBeDefined();
    expect(config.label.length).toBeGreaterThan(0);
    expect(config.badgeClassName.length).toBeGreaterThan(0);
  });
});

describe("isQuoteCommerciallyEditable", () => {
  it.each(["draft", "revision", "rejected", "rejected_singular"])(
    "permite alteração no estado %s",
    (status) => expect(isQuoteCommerciallyEditable(status)).toBe(true),
  );

  it.each(["draft", "revision", "rejected", "rejected_singular"])(
    "preserva a versão histórica no estado %s",
    (status) => expect(isQuoteCommerciallyEditable(status, false)).toBe(false),
  );

  it.each([
    "pending", "sent", "viewed", "pending_approval",
    "pending_singular_approval", "approved", "approved_singular",
    "converted", "expired", null, undefined,
  ])("preserva o histórico no estado %s", (status) => {
    expect(isQuoteCommerciallyEditable(status)).toBe(false);
  });
});

describe("canBulkMarkQuotesPending", () => {
  it("aceita somente uma seleção não vazia de rascunhos vigentes", () => {
    expect(canBulkMarkQuotesPending([{ status: "draft" }, { status: "draft", is_latest_version: true }])).toBe(true);
  });

  it.each([
    { quotes: [] },
    { quotes: [{ status: "pending" }] },
    { quotes: [{ status: "draft", is_latest_version: false }] },
    { quotes: [{ status: "draft" }, { status: "expired" }] },
  ])("bloqueia seleção incompatível %#", ({ quotes }) => {
    expect(canBulkMarkQuotesPending(quotes)).toBe(false);
  });
});

describe("quoteStatusRequiresDraftReset", () => {
  it.each(["revision", "rejected", "rejected_singular"])(
    "reabre %s como rascunho antes de reenviar",
    (status) => expect(quoteStatusRequiresDraftReset(status)).toBe(true),
  );

  it.each(["draft", "pending", "sent", null, undefined])(
    "não cria reabertura artificial para %s",
    (status) => expect(quoteStatusRequiresDraftReset(status)).toBe(false),
  );
});
