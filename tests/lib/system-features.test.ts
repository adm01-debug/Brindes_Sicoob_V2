import { describe, expect, it } from "vitest";
import {
  SYSTEM_FEATURES,
  defaultFeatureState,
  isSystemFeatureKey,
  resolveFeatureState,
} from "@/lib/system-features";

describe("catálogo de feature flags (ADM-19)", () => {
  it("só expõe flags que têm efeito real no app", () => {
    expect(SYSTEM_FEATURES.map((f) => f.key).sort()).toEqual([
      "feature_cart_system",
      "feature_marketing_newsletter",
    ]);
  });

  it("reconhece as chaves do catálogo e rejeita o resto", () => {
    expect(isSystemFeatureKey("feature_cart_system")).toBe(true);
    expect(isSystemFeatureKey("feature_inexistente")).toBe(false);
    expect(isSystemFeatureKey("")).toBe(false);
  });
});

describe("resolveFeatureState", () => {
  it("sem linhas devolve exatamente o default do catálogo", () => {
    expect(defaultFeatureState()).toEqual({
      feature_cart_system: true,
      feature_marketing_newsletter: true,
    });
    expect(resolveFeatureState([])).toEqual(defaultFeatureState());
    expect(resolveFeatureState(null)).toEqual(defaultFeatureState());
  });

  it("aceita boolean vindo do JSONB", () => {
    const estado = resolveFeatureState([
      { key: "feature_cart_system", value: false },
      { key: "feature_marketing_newsletter", value: false },
    ]);
    expect(estado.feature_cart_system).toBe(false);
    expect(estado.feature_marketing_newsletter).toBe(false);
  });

  it("valor fora do formato boolean cai no default em vez de ligar a feature", () => {
    const estado = resolveFeatureState([
      { key: "feature_cart_system", value: "false" },
      { key: "feature_marketing_newsletter", value: 0 },
    ]);
    expect(estado).toEqual(defaultFeatureState());
  });

  it("ignora chave que saiu do catálogo", () => {
    const estado = resolveFeatureState([
      { key: "feature_cms_blog", value: true },
      { key: "feature_direct_chat", value: true },
    ]);
    expect(Object.keys(estado).sort()).toEqual([
      "feature_cart_system",
      "feature_marketing_newsletter",
    ]);
  });
});
