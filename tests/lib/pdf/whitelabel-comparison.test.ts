import { beforeEach, describe, expect, it, vi } from "vitest";

const selectCrmById = vi.fn();

vi.mock("@/lib/crm-db", () => ({ selectCrmById: (...args: unknown[]) => selectCrmById(...args) }));

import { fetchClientBranding } from "@/lib/pdf/whitelabel-comparison";

describe("fetchClientBranding", () => {
  beforeEach(() => {
    selectCrmById.mockReset();
  });

  it("retorna null quando não há cliente selecionado", async () => {
    expect(await fetchClientBranding(null)).toBeNull();
    expect(selectCrmById).not.toHaveBeenCalled();
  });

  it("retorna null quando o cliente não existe no CRM", async () => {
    selectCrmById.mockResolvedValue(null);
    expect(await fetchClientBranding("c-1")).toBeNull();
    expect(selectCrmById).toHaveBeenCalledWith(
      "companies",
      "c-1",
      "razao_social,nome_fantasia,title,logo_url"
    );
  });

  it("prioriza title, depois nome_fantasia e por fim razao_social", async () => {
    selectCrmById.mockResolvedValue({
      title: "Título",
      nome_fantasia: "Fantasia",
      razao_social: "Razão",
      logo_url: "https://cdn/logo.png",
    });
    await expect(fetchClientBranding("c-1")).resolves.toEqual({
      name: "Título",
      logoUrl: "https://cdn/logo.png",
      brandColor: null,
    });

    selectCrmById.mockResolvedValue({ title: "", nome_fantasia: "Fantasia", razao_social: "Razão" });
    await expect(fetchClientBranding("c-1")).resolves.toMatchObject({ name: "Fantasia" });

    selectCrmById.mockResolvedValue({ title: null, nome_fantasia: null, razao_social: "Razão" });
    await expect(fetchClientBranding("c-1")).resolves.toMatchObject({ name: "Razão" });
  });

  it("degrada para null quando o CRM falha", async () => {
    selectCrmById.mockRejectedValue(new Error("boom"));
    expect(await fetchClientBranding("c-1")).toBeNull();
  });
});
