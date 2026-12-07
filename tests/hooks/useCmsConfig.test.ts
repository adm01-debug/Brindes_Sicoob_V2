import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: vi.fn() },
}));

const { gaIdSeguro } = await import("@/hooks/useCmsConfig");

describe("useCmsConfig / gaIdSeguro", () => {
  it("aceita id GA4 e Universal válidos", () => {
    expect(gaIdSeguro("G-ABC123XYZ")).toBe("G-ABC123XYZ");
    expect(gaIdSeguro("  UA-123456-7  ")).toBe("UA-123456-7");
  });

  it("recusa id vazio, nulo ou que não seja de medição", () => {
    expect(gaIdSeguro(undefined)).toBeNull();
    expect(gaIdSeguro("")).toBeNull();
    expect(gaIdSeguro("GTM-XXXX")).toBeNull();
    expect(gaIdSeguro("javascript:alert(1)")).toBeNull();
  });
});