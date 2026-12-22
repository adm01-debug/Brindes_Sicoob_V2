import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { mapQuoteCompanyRow } from "./index.ts";

// Schema real do Singu V2 (dono do cadastro de empresas): nome de exibicao em
// `nome_crm`, sem `title`/`cidade`/`estado` em `companies`; endereco vem de
// `company_addresses`.
Deno.test("mapQuoteCompanyRow: usa nome_crm e endereco de company_addresses", () => {
  const mapped = mapQuoteCompanyRow(
    {
      id: "29de8968-16a9-4181-a5a4-ef78a5a99a74",
      nome_crm: "Sicoob Pa - Jacutinga Mg - 3171",
      razao_social: "",
      nome_fantasia: "",
      ramo_atividade: "Cooperativas de Crédito",
      cnpj: "",
      logo_url: "https://cdn/logo.png",
      website: "https://sicoob.com.br",
    },
    { cidade: "Jacutinga", estado: "MG" },
  );
  assertEquals(mapped.name, "Sicoob Pa - Jacutinga Mg - 3171");
  assertEquals(mapped.cidade, "Jacutinga");
  assertEquals(mapped.estado, "MG");
  assertEquals(mapped.website, "https://sicoob.com.br");
  assertEquals(mapped.razao_social, "");
});

Deno.test("mapQuoteCompanyRow: sem nome_crm cai para nome_fantasia e depois razao_social", () => {
  const fantasia = mapQuoteCompanyRow({
    id: "1",
    nome_crm: "",
    nome_fantasia: "Pa Arapongas - Pioneira",
    razao_social: "COOPERATIVA DE CREDITO HORIZONTE",
  });
  assertEquals(fantasia.name, "Pa Arapongas - Pioneira");
  assertEquals(fantasia.cidade, null);
  assertEquals(fantasia.estado, null);

  const razao = mapQuoteCompanyRow({
    id: "2",
    nome_crm: "",
    nome_fantasia: "",
    razao_social: "PLASTSOUZA INDUSTRIA E COMERCIO LTDA",
  });
  assertEquals(razao.name, "PLASTSOUZA INDUSTRIA E COMERCIO LTDA");
});

Deno.test("mapQuoteCompanyRow: preserva title do contrato legado na frente de nome_crm", () => {
  const mapped = mapQuoteCompanyRow({
    id: "3",
    title: "Nome do CRM antigo",
    nome_crm: "Nome do Singu",
  });
  assertEquals(mapped.name, "Nome do CRM antigo");
});
