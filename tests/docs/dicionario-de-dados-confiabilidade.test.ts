/**
 * DB-04 — o dicionário de dados derivado do schema não pode perder tabela.
 *
 * O dicionário manual dizia 42 tabelas e "80+ policies" com 268 tabelas e 678
 * policies no banco. Agora ele é gerado do baseline versionado; estes casos
 * cobrem os dois erros de parser que já aconteceram (tabela particionada comendo
 * o fechamento da seguinte) e travam a regeração.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const RAIZ = process.cwd();
const SCRIPT = "scripts/docs/gerar-dicionario-de-dados.mjs";

const carregarGerador = async () => {
  // o script escreve o arquivo no import; para inspecionar as funções basta
  // recortar antes do trecho de escrita
  const fonte = readFileSync(resolve(RAIZ, SCRIPT), "utf8");
  const cortado = fonte.slice(0, fonte.indexOf("const sql = readFileSync(BASELINE"));
  const js = cortado
    .replace('import { readFileSync, writeFileSync } from "node:fs";', "")
    .replace('import { resolve } from "node:path";', "")
    .replace(/^const RAIZ = .*$/m, "")
    .replace(/^const BASELINE = .*$/m, "")
    .replace(/^const SAIDA = .*$/m, "");
  const url = "data:text/javascript;base64," + Buffer.from(js).toString("base64");
  return import(url);
};

const BASELINE = readFileSync(resolve(RAIZ, "supabase/schema-baseline.sql"), "utf8");

describe("DB-04 — dicionário de dados", () => {
  it("extrai TODAS as tabelas do baseline, sem perder particionada", async () => {
    const { extrairTabelas } = await carregarGerador();
    const extraidas = extrairTabelas(BASELINE);

    const reais = new Set<string>();
    const re = /CREATE TABLE (?:IF NOT EXISTS )?public\.([a-z0-9_]+) \(/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(BASELINE)) !== null) reais.add(m[1]);

    const faltando = [...reais].filter((t) => !extraidas.has(t));
    expect(faltando).toEqual([]);
    expect(extraidas.size).toBe(reais.size);
  });

  it("conta as policies reais e ignora as de partição criadas em loop", async () => {
    const { extrairPolicies } = await carregarGerador();
    const politicas = extrairPolicies(BASELINE);
    const total = [...politicas.values()].reduce((a, b) => a + b, 0);

    // cada policy real começa na coluna 0 do dump
    const reais = (BASELINE.match(/^CREATE POLICY/gm) ?? []).length;
    expect(total).toBe(reais);
  });

  // O CI roda com `git clean -fdx` e `docs/DATA_DICTIONARY_GERADO.md` nasce
  // ignorado (o `--check` de outro job já trava o caso "defasado"). Aqui o
  // arquivo é gerado na hora: o teste mede o conteúdo do gerador, não o estado
  // do checkout.
  const dicionarioGerado = () => {
    execFileSync(process.execPath, [SCRIPT], { cwd: RAIZ, stdio: "pipe" });
    return readFileSync(resolve(RAIZ, "docs/DATA_DICTIONARY_GERADO.md"), "utf8");
  };

  it("o documento gerado está em dia com o schema", () => {
    expect(() => {
      execFileSync(process.execPath, [SCRIPT], { cwd: RAIZ, stdio: "pipe" });
      execFileSync(process.execPath, [SCRIPT, "--check"], { cwd: RAIZ, stdio: "pipe" });
    }).not.toThrow();
  }, 30_000);

  it("o dicionário cobre todas as tabelas do baseline", () => {
    const doc = dicionarioGerado();
    const citadas = new Set(
      (doc.match(/^### ([a-z0-9_]+)$/gm) ?? []).map((l) => l.replace("### ", "")),
    );
    const reais = new Set<string>();
    const re = /CREATE TABLE (?:IF NOT EXISTS )?public\.([a-z0-9_]+) \(/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(BASELINE)) !== null) reais.add(m[1]);

    const ausentes = [...reais].filter((t) => !citadas.has(t));
    expect(ausentes).toEqual([]);
  });
});
