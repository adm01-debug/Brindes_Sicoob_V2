/**
 * PLA-T039 — o deploy do frontend está amarrado ao SHA e a comparação é confiável.
 *
 * O `/version.json` de produção devolve `shaCurto` (camelCase), medido em
 * 27/12/2026. A primeira versão do verificador lia `sha_curto` e reprovava todo
 * deploy bom — este teste trava o nome do campo e as regras de comparação.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { compararSha } from "../../scripts/release/verificar-deploy-sha.mjs";

const ler = (rel: string) => readFileSync(resolve(process.cwd(), rel), "utf8");
const SHA = "a".repeat(40);

describe("PLA-T039 — deploy amarrado ao SHA", () => {
  it("lê o campo que a produção realmente devolve", () => {
    const script = ler("scripts/release/verificar-deploy-sha.mjs");
    // o fallback `sha_curto` sozinho não serve: produção devolve `shaCurto`
    expect(script).toMatch(/corpo\?\.sha\s*\?\?\s*corpo\?\.shaCurto/);
    expect(script).toContain("https://brindes-sicoob-v2.vercel.app/version.json");
  });

  it("o bundle carrega a identidade do commit", () => {
    // quem emite `version.json` e a meta `<meta name="build-sha">` é o plugin do Vite
    const vite = ler("vite.config.ts");
    expect(vite).toContain("resolveBuildVersion");
    expect(vite).toContain("build-sha");
    expect(vite).toContain('fileName: "version.json"');
  });
});

describe("compararSha", () => {
  it("aceita SHA completo idêntico", () => {
    expect(compararSha(SHA, SHA)).toEqual([]);
  });

  it("aceita prefixo curto de 7+ hex contra o SHA completo", () => {
    expect(compararSha(SHA.slice(0, 11), SHA)).toEqual([]);
  });

  it("reprova SHA divergente", () => {
    expect(compararSha("b".repeat(40), SHA)).toHaveLength(1);
  });

  it("reprova vazio e prefixo curto demais", () => {
    expect(compararSha("", SHA)).toHaveLength(1);
    expect(compararSha("aaa", "aaa")).toHaveLength(1);
  });

  it("reprova SHA esperado inválido", () => {
    expect(compararSha(SHA, "nao-e-sha")).toHaveLength(1);
  });
});
