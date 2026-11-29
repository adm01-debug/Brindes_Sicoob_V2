import { describe, expect, it } from "vitest";
import { buildClientExportRows, CLIENT_EXPORT_COLUMNS, formatClientDate } from "@/lib/crm/client-export";
import type { CrmCompany } from "@/types/crm";

function empresa(overrides: Partial<CrmCompany>): CrmCompany {
  return {
    id: "c1",
    razao_social: "ACME BRINDES LTDA",
    nome_fantasia: "Acme Brindes",
    title: null,
    cnpj: "12345678000199",
    ramo_atividade: null,
    status: "ativo",
    source: null,
    is_customer: true,
    is_supplier: false,
    is_carrier: false,
    is_matriz: true,
    logradouro: null,
    numero: null,
    complemento: null,
    bairro: null,
    cidade: "São Paulo",
    estado: "SP",
    cep: null,
    pais: null,
    endereco: null,
    endereco_faturamento: null,
    inscricao_estadual: null,
    inscricao_municipal: null,
    cnae_principal: null,
    cnae_descricao: null,
    website: null,
    instagram: null,
    facebook: null,
    linkedin: null,
    logo_url: null,
    grupo_economico: null,
    grupo_economico_id: null,
    matriz_id: null,
    central_id: null,
    bitrix_created_at: null,
    _deprecated_email: null,
    _deprecated_phone: null,
    created_at: "2026-03-10T12:00:00.000Z",
    ...overrides,
  } as CrmCompany;
}

describe("exportacao da lista de clientes", () => {
  it("carrega uma linha por cliente com as colunas declaradas", () => {
    const rows = buildClientExportRows([empresa({}), empresa({ id: "c2", nome_fantasia: null })]);

    expect(rows).toHaveLength(2);
    expect(Object.keys(rows[0])).toEqual([...CLIENT_EXPORT_COLUMNS]);
    expect(rows[0].Nome).toBe("Acme Brindes");
    expect(rows[1].Nome).toBe("ACME BRINDES LTDA");
  });

  it("deixa em branco os campos nulos em vez de escrever null", () => {
    const [row] = buildClientExportRows([empresa({ _deprecated_email: null, ramo_atividade: null })]);

    expect(row["E-mail"]).toBe("");
    expect(row.Ramo).toBe("");
    expect(row.CNPJ).toBe("12345678000199");
  });

  it("leva telefone e e-mail legados quando existem", () => {
    const [row] = buildClientExportRows([
      empresa({ _deprecated_email: "compras@acme.com", _deprecated_phone: "+55 11 99999-0000" }),
    ]);

    expect(row["E-mail"]).toBe("compras@acme.com");
    expect(row.Telefone).toBe("+55 11 99999-0000");
  });

  it("data invalida ou ausente nao vira Invalid Date na planilha", () => {
    expect(formatClientDate(null)).toBe("");
    expect(formatClientDate("nao-e-data")).toBe("");
    expect(formatClientDate("2026-03-10T12:00:00.000Z")).toMatch(/^10\/03\/2026$/);
  });
});