// DB-32: os checks de hardening exigiam o cron `cleanup-security-logs-daily`
// (que nunca existiu) e davam 1 ponto de "MFA assumido true" sem medir nada.
// Estes testes travam a correcao na ULTIMA migration que redefine as funcoes.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const DIR_MIGRATIONS = join(process.cwd(), "supabase", "migrations");
// A 20261207190000 saiu do runner: a 20261207370000 e a unica que redefine as 3 funcoes sem regredir o notify.
const ARQUIVO_CORRECAO = "20261207370000_db32_hardening_sem_regredir_notificacao.sql";
const FUNCOES = [
  "check_hardening_status",
  "snapshot_hardening_status",
  "notify_hardening_regression",
];

function ultimaDefinicao(nome: string): { arquivo: string; corpo: string } {
  const arquivos = readdirSync(DIR_MIGRATIONS).filter((f) => f.endsWith(".sql")).sort();
  let achado: { arquivo: string; corpo: string } | null = null;
  const regex = new RegExp(`CREATE\\s+(?:OR\\s+REPLACE\\s+)?FUNCTION\\s+(?:public\\.)?${nome}\\s*\\(`, "gi");
  for (const arquivo of arquivos) {
    const texto = readFileSync(join(DIR_MIGRATIONS, arquivo), "utf8");
    let m: RegExpExecArray | null;
    while ((m = regex.exec(texto)) !== null) {
      achado = { arquivo, corpo: texto.slice(m.index) };
    }
  }
  if (!achado) throw new Error(`funcao ${nome} nao encontrada em nenhuma migration`);
  return achado;
}

describe("DB-32 ? checks de hardening", () => {
  // A correcao original precisa continuar existindo; as invariantes abaixo sao aplicadas
  // sobre a ULTIMA definicao de cada funcao, entao uma migration posterior que redefina
  // os checks nao quebra o teste - so quebra se regredir o cron ou o MFA medido.
  it("a migration de correcao da DB-32 continua no diretorio", () => {
    expect(readdirSync(DIR_MIGRATIONS)).toContain(ARQUIVO_CORRECAO);
  });

  for (const nome of FUNCOES) {
    it(`${nome} usa o cron real cleanup-security-logs`, () => {
      const { corpo } = ultimaDefinicao(nome);
      // So o corpo da funcao (o cabecalho da migration explica o nome antigo).
      const sqlBody = corpo
        .slice(corpo.indexOf("AS $$") >= 0 ? corpo.indexOf("AS $$") : corpo.indexOf("AS $function$"))
        .split("\n")
        .filter((linha) => !linha.trim().startsWith("--"))
        .join("\n");
      expect(sqlBody).toContain("'cleanup-security-logs'");
      expect(sqlBody).not.toContain("'cleanup-security-logs-daily'");
    });

    it(`${nome} mede MFA em auth.mfa_factors em vez de assumir true`, () => {
      const { corpo } = ultimaDefinicao(nome);
      expect(corpo).toContain("auth.mfa_factors");
      expect(corpo).toContain("'verified'");
    });
  }

  it("a migration nao deixa MFA fixo em lugar nenhum", () => {
    const sql = readFileSync(join(DIR_MIGRATIONS, ARQUIVO_CORRECAO), "utf8");
    expect(sql).not.toMatch(/mfa_enforced_in_app['"]?\s*,\s*true/);
    expect(sql).toContain("'mfa_enforced_in_app', _mfa_enforced");
  });
});
