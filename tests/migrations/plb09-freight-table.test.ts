// PLB-09: a tabela de frete configurada precisa chegar ao cooperado que monta o
// kit; a RLS supervisor-only deixava a configuracao visivel apenas a quem a
// editou. Estes testes travam o seed e a policy restrita a chave do frete.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const seed = readFileSync(
  "supabase/migrations/20261209260000_plb09_seed_tabela_frete_configuravel.sql",
  "utf8",
);
const policy = readFileSync(
  "supabase/migrations/20261209270000_plb09_freight_table_leitura_cooperado.sql",
  "utf8",
);

describe("PLB-09 - tabela de frete no banco", () => {
  it("semeia a chave freight_table sem sobrescrever valor existente", () => {
    expect(seed).toContain("INSERT INTO public.system_settings");
    expect(seed).toContain("'freight_table'");
    expect(seed).toContain("WHERE NOT EXISTS");
  });

  it("libera a leitura apenas da chave freight_table para autenticados", () => {
    expect(policy).toContain("system_settings_freight_table_read");
    expect(policy).toContain("FOR SELECT TO authenticated");
    expect(policy).toContain("USING (key = 'freight_table')");
    expect(policy).not.toContain("is_supervisor_or_above");
  });
});