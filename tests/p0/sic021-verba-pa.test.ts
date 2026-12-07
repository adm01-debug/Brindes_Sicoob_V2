import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261207320000_sic021_verba_pa_sem_autoalteracao.sql"),
  "utf8",
);

describe("SIC-021 — verba e alçada do PA não são autoalteráveis", () => {
  it("trava INSERT, UPDATE das colunas de valor e DELETE", () => {
    expect(migration).toContain("BEFORE INSERT ON public.pa_budgets");
    expect(migration).toContain("BEFORE UPDATE OF verba_total, limite_alcada ON public.pa_budgets");
    expect(migration).toContain("BEFORE DELETE ON public.pa_budgets");
  });

  it("exige escopo de cooperativa: gestor de compras de outra Singular não passa", () => {
    // A policy permissiva aceita is_gestor_compras() sem escopo; a trava só
    // libera quando o PA pertence à cooperativa do ator.
    expect(migration).toContain("public.is_gestor_compras()");
    expect(migration).toContain("pa.cooperativa_id = public.current_user_cooperativa_id()");
    expect(migration).toMatch(/IF public\.is_gestor_compras\(\)\s*\n\s*AND EXISTS/);
  });

  it("não tranca rotina sem sessão nem o admin", () => {
    expect(migration).toContain("IF auth.uid() IS NULL THEN");
    expect(migration).toContain("has_role(auth.uid(), 'admin'::app_role)");
  });

  it("documenta o rollback", () => {
    expect(migration).toContain("-- Rollback:");
    expect(migration).toContain("DROP FUNCTION public.assert_pa_budget_value_authority();");
  });
});