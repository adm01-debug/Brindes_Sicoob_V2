import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SCRIPT = join(process.cwd(), "scripts/qa/check-dist-clean.mjs");

function rodar(dist) {
  try {
    return { codigo: 0, saida: execFileSync(process.execPath, [SCRIPT, dist], { encoding: "utf8", stdio: "pipe" }) };
  } catch (erro) {
    return { codigo: erro.status ?? 1, saida: `${erro.stdout ?? ""}${erro.stderr ?? ""}` };
  }
}

function criarDist(arquivos) {
  const dist = mkdtempSync(join(tmpdir(), "dist-clean-"));
  mkdirSync(join(dist, "assets"), { recursive: true });
  for (const [nome, conteudo] of Object.entries(arquivos)) {
    writeFileSync(join(dist, "assets", nome), conteudo);
  }
  return dist;
}

describe("scripts/qa/check-dist-clean.mjs", () => {
  it("reprova o artefato sem pasta dist", () => {
    const resultado = rodar(join(tmpdir(), "dist-que-nao-existe-012345"));
    expect(resultado.codigo).toBe(2);
    expect(resultado.saida).toContain("Artefato de producao ausente");
  });

  it("aprova o artefato sem o marcador e sem os ativos ficticios", () => {
    const dist = criarDist({ "app-abc.js": "console.log('ok')", "app-abc.css": "body{}" });
    try {
      expect(rodar(dist).codigo).toBe(0);
    } finally {
      rmSync(dist, { recursive: true, force: true });
    }
  });

  it("reprova quando o marcador da demonstracao local sobra no bundle", () => {
    const dist = criarDist({ "demo.js": "console.log('Demonstração local · dados fictícios')" });
    try {
      const resultado = rodar(dist);
      expect(resultado.codigo).toBe(1);
      expect(resultado.saida).toContain("A demonstracao local foi incluida");
    } finally {
      rmSync(dist, { recursive: true, force: true });
    }
  });

  it("reprova quando um ativo com produtos ficticios entra no artefato", () => {
    const dist = criarDist({ "app.js": "console.log('ok')", "produtos-grid-v1-abc.js": "" });
    try {
      const resultado = rodar(dist);
      expect(resultado.codigo).toBe(1);
      expect(resultado.saida).toContain("produtos ficticios");
    } finally {
      rmSync(dist, { recursive: true, force: true });
    }
  });
});