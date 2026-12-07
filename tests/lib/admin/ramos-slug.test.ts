import { describe, expect, it } from "vitest";
import { toRamoSlug } from "@/lib/admin/ramos-slug";

describe("toRamoSlug", () => {
  it("remove acentos e normaliza separadores", () => {
    expect(toRamoSlug("Indústria & Comércio")).toBe("industria-comercio");
  });

  it("descarta pontas e caracteres inválidos", () => {
    expect(toRamoSlug("  -- Saúde / Beleza --  ")).toBe("saude-beleza");
  });

  it("retorna vazio quando não sobra caractere útil", () => {
    expect(toRamoSlug("!!!")).toBe("");
  });
});
