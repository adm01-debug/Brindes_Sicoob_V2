import { describe, expect, it } from "vitest";
import {
  SYSTEM_FEATURES,
  defaultFeatureState,
  isSystemFeatureKey,
  isUserInRollout,
  resolveDefinitionAccess,
  resolveFeatureAccess,
  resolveFeatureState,
} from "@/lib/system-features";

describe("catálogo de feature flags (ADM-19)", () => {
  it("só expõe flags que têm efeito real no app", () => {
    expect(SYSTEM_FEATURES.map((f) => f.key).sort()).toEqual([
      "feature_budget_enforcement",
      "feature_cart_system",
      "feature_marketing_newsletter",
      "feature_readonly_mode",
    ]);
  });

  it("reconhece as chaves do catálogo e rejeita o resto", () => {
    expect(isSystemFeatureKey("feature_cart_system")).toBe(true);
    // DOC-37: existia em system_settings e nenhum código a lia.
    expect(isSystemFeatureKey("feature_budget_enforcement")).toBe(true);
    // DOC-35: desligada por padrão — ligar é ação de incidente.
    expect(isSystemFeatureKey("feature_readonly_mode")).toBe(true);
    expect(isSystemFeatureKey("feature_inexistente")).toBe(false);
    expect(isSystemFeatureKey("")).toBe(false);
  });
});

describe("resolveFeatureState", () => {
  it("sem linhas devolve exatamente o default do catálogo", () => {
    expect(defaultFeatureState()).toEqual({
      feature_budget_enforcement: true,
      feature_cart_system: true,
      feature_marketing_newsletter: true,
      feature_readonly_mode: false,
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
      "feature_budget_enforcement",
      "feature_cart_system",
      "feature_marketing_newsletter",
      "feature_readonly_mode",
    ]);
  });
});

describe("isUserInRollout (FE-180)", () => {
  it("0% nunca entra e 100% sempre entra", () => {
    expect(isUserInRollout("usuario-1", 0)).toBe(false);
    expect(isUserInRollout("usuario-1", 100)).toBe(true);
    expect(isUserInRollout("usuario-1", 150)).toBe(true);
    expect(isUserInRollout("usuario-1", -10)).toBe(false);
  });

  it("sem usuário não há rollout", () => {
    expect(isUserInRollout(null, 100)).toBe(false);
    expect(isUserInRollout(undefined, 50)).toBe(false);
    expect(isUserInRollout("", 50)).toBe(false);
  });

  it("é determinístico: o mesmo usuário cai sempre no mesmo balde", () => {
    const primeiro = isUserInRollout("f4b1c2d3-0000-4000-8000-000000000001", 37);
    for (let i = 0; i < 5; i++) {
      expect(isUserInRollout("f4b1c2d3-0000-4000-8000-000000000001", 37)).toBe(primeiro);
    }
  });

  it("distribui perto do percentual pedido", () => {
    const amostra = Array.from({ length: 400 }, (_, i) => `user-${i}`);
    const dentro = amostra.filter((id) => isUserInRollout(id, 25)).length;
    expect(dentro).toBeGreaterThan(60);
    expect(dentro).toBeLessThan(140);
  });
});

describe("resolveFeatureAccess (FE-180)", () => {
  const base = {
    key: "feature_cart_system" as const,
    defaultValue: true,
    description: "teste",
  };

  it("flag desligada vence papel e rollout", () => {
    expect(
      resolveDefinitionAccess({ ...base, allowedRoles: ["admin"] }, false, {
        role: "admin",
        userId: "u1",
      }),
    ).toBe(false);
  });

  it("sem papel em `allowedRoles` o acesso é negado", () => {
    const definicao = { ...base, allowedRoles: ["admin", "supervisor"] };
    expect(resolveDefinitionAccess(definicao, true, { role: null })).toBe(false);
    expect(resolveDefinitionAccess(definicao, true, { role: "vendedor" })).toBe(false);
    expect(resolveDefinitionAccess(definicao, true, { role: "supervisor" })).toBe(true);
  });

  it("rollout decide depois do papel", () => {
    const definicao = { ...base, allowedRoles: ["admin"], rolloutPercentage: 0 };
    expect(resolveDefinitionAccess(definicao, true, { role: "admin", userId: "u1" })).toBe(false);
    expect(
      resolveDefinitionAccess({ ...base, rolloutPercentage: 100 }, true, { userId: "u1" }),
    ).toBe(true);
  });

  it("catálogo atual não restringe papel nem rollout", () => {
    expect(resolveFeatureAccess("feature_cart_system", defaultFeatureState())).toBe(true);
    expect(
      resolveFeatureAccess("feature_cart_system", {
        ...defaultFeatureState(),
        feature_cart_system: false,
      }),
    ).toBe(false);
  });
});
