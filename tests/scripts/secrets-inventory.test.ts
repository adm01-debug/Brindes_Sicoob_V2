/**
 * EDG-54: o inventário de segredos precisa casar com o código. Se uma Edge
 * Function passa a ler um segredo novo sem documentar, a integração quebra em
 * produção e ninguém sabe qual variável falta. Este teste roda o verificador
 * `scripts/check-secrets-inventory.mjs` na suíte normal.
 */
import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { join } from "node:path";

const RAIZ = process.cwd();
const SCRIPT = join(RAIZ, "scripts", "check-secrets-inventory.mjs");

type Inventario = {
  lidos: number;
  documentados: number;
  sem_documentacao: { nome: string; arquivos: string[] }[];
  sem_leitor: string[];
};

function rodar(): Inventario {
  const saida = execFileSync(process.execPath, [SCRIPT, "--json"], { cwd: RAIZ, encoding: "utf8" });
  return JSON.parse(saida) as Inventario;
}

describe("inventário de segredos das Edge Functions", () => {
  it("não tem segredo lido no código e fora de docs/secrets.md", () => {
    const { sem_documentacao } = rodar();
    expect(sem_documentacao.map((item) => item.nome)).toEqual([]);
  });

  it("não tem segredo documentado sem nenhum leitor", () => {
    const { sem_leitor } = rodar();
    expect(sem_leitor).toEqual([]);
  });

  it("encontra um número plausível de segredos nas duas pontas", () => {
    const { lidos, documentados } = rodar();
    expect(lidos).toBeGreaterThan(30);
    expect(documentados).toBeGreaterThan(lidos);
  });
});