// DB-33: `seed_qa_scenario` devolvia {status:'success'} fixo sem gravar nada.
// Estes testes travam a correcao: a RPC recusa execucao e o cliente usa a Edge
// `sicoob-seed-qa`, que registra qa_runs.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const DIR_MIGRATIONS = join(process.cwd(), "supabase", "migrations");
const ARQUIVO_CORRECAO = "20261207200000_desativar_seed_qa_ficticio_db33.sql";

function ultimaDefinicao(nome: string): { arquivo: string; corpo: string } {
  const arquivos = readdirSync(DIR_MIGRATIONS).filter((f) => f.endsWith(".sql")).sort();
  let achado: { arquivo: string; corpo: string } | null = null;
  const regex = new RegExp(`CREATE\\s+(?:OR\\s+REPLACE\\s+)?FUNCTION\\s+(?:public\\.)?${nome}\\s*\\(`, "gi");
  for (const arquivo of arquivos) {
    const texto = readFileSync(join(DIR_MIGRATIONS, arquivo), "utf8");
    let m: RegExpExecArray | null;
    while ((m = regex.exec(texto)) !== null) achado = { arquivo, corpo: texto.slice(m.index, m.index + 900) };
  }
  if (!achado) throw new Error(`funcao ${nome} nao encontrada`);
  return achado;
}

describe("DB-33 ? seed QA deixa de fingir", () => {
  for (const nome of ["seed_qa_scenario", "provision_qa_accounts"]) {
    it(`${nome} recusa execucao na versao mais recente`, () => {
      const { arquivo, corpo } = ultimaDefinicao(nome);
      expect(arquivo).toBe(ARQUIVO_CORRECAO);
      expect(corpo).toContain("RAISE EXCEPTION");
      expect(corpo).toContain("sicoob-seed-qa");
    });
  }

  it("o cliente chama a Edge sicoob-seed-qa em vez da RPC", () => {
    const fonte = readFileSync(join(process.cwd(), "src", "lib", "qa-seed.ts"), "utf8");
    expect(fonte).toContain('invoke("sicoob-seed-qa"');
    // S? a chamada real importa (o coment?rio explica o nome antigo).
    expect(fonte).not.toMatch(/rpc\(\s*["']seed_qa_scenario/);
  });

  it("a Edge de seed grava qa_runs (nao devolve sucesso fixo)", () => {
    const fonte = readFileSync(join(process.cwd(), "supabase", "functions", "sicoob-seed-qa", "index.ts"), "utf8");
    expect(fonte).toContain('from("qa_runs")');
    expect(fonte).toContain("qa_run_steps");
    expect(fonte).toContain("requireRole: \"dev\"");
  });
});
