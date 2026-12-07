/**
 * FE-112: comparar kits lado a lado usa kit_type de cada kit.
 * Garante que o tipo do kit sobrevive ao clone/biblioteca em vez de cair no default.
 */
import { describe, it, expect } from "vitest";
import { buildCustomKitInsert } from "@/lib/kit-library/buildCustomKitInsert";
import type { CustomKitRow } from "@/hooks/useCustomKitPersistence";

function kitBase(overrides: Partial<CustomKitRow> = {}): CustomKitRow {
  return {
    id: "kit-1",
    user_id: "user-1",
    name: "Kit Original",
    status: "rascunho",
    kit_type: "original",
    box_data: null,
    items_data: [],
    personalization_data: {},
    kit_quantity: 1,
    box_price: 0,
    items_price: 0,
    personalization_price: 0,
    total_price: 0,
    volume_usage_percent: 0,
    color: "#3B82F6",
    icon: "Package",
    tag: null,
    description: null,
    is_favorite: false,
    is_pinned: false,
    last_used_at: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

describe("buildCustomKitInsert", () => {
  it("preserva o kit_type do kit de origem", () => {
    expect(buildCustomKitInsert(kitBase(), { user_id: "user-2" }).kit_type).toBe("original");
  });

  it("aceita override explícito de kit_type", () => {
    expect(
      buildCustomKitInsert(kitBase(), { user_id: "user-2", kit_type: "simples" }).kit_type,
    ).toBe("simples");
  });

  it("usa 'montado' quando a origem não traz kit_type", () => {
    const semTipo = { ...kitBase(), kit_type: undefined } as unknown as CustomKitRow;
    expect(buildCustomKitInsert(semTipo, { user_id: "user-2" }).kit_type).toBe("montado");
  });
});
