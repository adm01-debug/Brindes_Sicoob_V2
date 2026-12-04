/**
 * PLA-T037 ? coer?ncia entre setup, unit?rio e total da personaliza??o.
 *
 * O total enviado pelo navegador n?o ? aceito como verdade: o servidor o deriva
 * de `setup_cost + unit_cost x personalized_quantity` e recusa diverg?ncia acima
 * do arredondamento de centavo que a pr?pria tela aplica.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const MIGRATION = "supabase/migrations/20261204143000_coerencia_de_custos_da_personalizacao.sql";

describe("PLA-T037 ? custo da personaliza??o", () => {
  const sql = readFileSync(MIGRATION, "utf8");

  it("redefine save_quote_atomic preservando assinatura, SECURITY INVOKER e grants", () => {
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.save_quote_atomic(");
    expect(sql).toContain("SECURITY INVOKER");
    expect(sql).toContain("SET search_path = pg_catalog, public");
    expect(sql).toContain("REVOKE ALL ON FUNCTION public.save_quote_atomic(jsonb, jsonb, uuid, integer, jsonb)");
    expect(sql).toContain("GRANT EXECUTE ON FUNCTION public.save_quote_atomic(jsonb, jsonb, uuid, integer, jsonb)");
  });

  it("deriva o total antes de validar e de somar ao subtotal", () => {
    const derivar = sql.indexOf("v_personalization_total := COALESCE(");
    const validar = sql.indexOf("> GREATEST(0.01, 0.005 * v_personalized_quantity) THEN");
    const somarSubtotal = sql.indexOf("v_real_subtotal := v_real_subtotal + v_personalization_total");
    expect(derivar).toBeGreaterThan(-1);
    expect(validar).toBeGreaterThan(derivar);
    expect(somarSubtotal).toBeGreaterThan(validar);
  });

  it("recusa total divergente de setup + unit?rio x quantidade", () => {
    expect(sql).toMatch(/abs\(COALESCE\(\(v_personalization ->> 'total_cost'\)::numeric, 0\) - v_personalization_total\)/);
    expect(sql).toContain("GREATEST(0.01, 0.005 * v_personalized_quantity)");
    expect(sql).toContain("ERRCODE = '22023'");
  });

  it("grava o total derivado, nunca o valor cru enviado", () => {
    const insert = sql.slice(sql.indexOf("INSERT INTO public.quote_item_personalizations"));
    expect(insert).not.toMatch(/\n\s+COALESCE\(NULLIF\(v_personalization ->> 'total_cost', ''\)::numeric, 0\),/);
    expect(insert).toContain("* COALESCE(NULLIF(v_personalization ->> 'personalized_quantity', '')::integer, v_quantity), 2)");
  });

  it("mant?m a regra documentada para o pre?o negociado", () => {
    const doc = readFileSync("docs/regras-orcamento.md", "utf8");
    expect(doc).toContain("total_cost = round(setup_cost + unit_cost");
    expect(doc).toContain("personalized_quantity, 2)");
    expect(doc).toContain("negociado");
  });
});