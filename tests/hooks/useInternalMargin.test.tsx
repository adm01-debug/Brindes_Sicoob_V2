// @vitest-environment jsdom
// FE-082: a margem era calculada e tinha onde aparecer, mas o editor nunca a
// entregava ao resumo. E o editor é aberto também por quem compra.
import { readFileSync } from "node:fs";
import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useInternalMargin } from "@/hooks/quote/useInternalMargin";

const auth = vi.hoisted(() => ({ atual: {} as Record<string, boolean> }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => auth.atual }));

const totais = { profit: 80, marginPercent: 40 };

describe("useInternalMargin", () => {
  beforeEach(() => { auth.atual = {}; });

  it.each(["isVendedor", "isSupervisor", "isDev"])("mostra lucro e margem para %s", (papel) => {
    auth.atual = { [papel]: true };
    expect(renderHook(() => useInternalMargin(totais)).result.current).toEqual(totais);
  });

  it.each(["isGerentePa", "isGestorCompras", "isCompradorSingular", "isAgente"])("esconde de %s", (papel) => {
    auth.atual = { [papel]: true, isSupervisorOrAbove: true };
    expect(renderHook(() => useInternalMargin(totais)).result.current).toEqual({});
  });

  it("o editor entrega a margem filtrada ao resumo", () => {
    const pagina = readFileSync("src/pages/QuoteBuilderPage.tsx", "utf8");
    expect(pagina).toContain("const margin = useInternalMargin(state);");
    expect(pagina).toContain("{...margin}");
  });
});
