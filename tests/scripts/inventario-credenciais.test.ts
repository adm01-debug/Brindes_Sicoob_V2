import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

type Variavel = {
  nome: string;
  classe: "segredo" | "publico" | "configuracao";
  ambientes: string[];
  consumidores: string[];
  declarada_em_exemplo: boolean;
  rotacao_dias: number | null;
};

type Inventario = {
  resumo: { total: number; segredos: number; publicas: number; configuracoes: number };
  pendencias: { segredo_sem_prazo_de_rotacao: string[]; publica_do_bundle_sem_exemplo: string[] };
  variaveis: Variavel[];
};

const inventario: Inventario = JSON.parse(
  readFileSync(join(process.cwd(), "docs/execucao/inventario-credenciais.json"), "utf8"),
);

describe("inventario de credenciais (PLA-T007)", () => {
  it("classifica toda variavel em exatamente uma das tres classes", () => {
    const invalidas = inventario.variaveis.filter(
      (v) => !["segredo", "publico", "configuracao"].includes(v.classe),
    );
    expect(invalidas).toEqual([]);
  });

  it("nao tem segredo sem prazo de rotacao", () => {
    expect(inventario.pendencias.segredo_sem_prazo_de_rotacao).toEqual([]);
  });

  it("todo segredo tem prazo e todo publico/configuracao nao tem", () => {
    const errados = inventario.variaveis.filter((v) =>
      v.classe === "segredo" ? v.rotacao_dias === null : v.rotacao_dias !== null,
    );
    expect(errados).toEqual([]);
  });

  it("toda publica consumida pelo bundle esta declarada em .env*.example", () => {
    const faltando = inventario.variaveis.filter(
      (v) => v.classe === "publico" && v.ambientes.includes("bundle_cliente") && !v.declarada_em_exemplo,
    );
    expect(faltando.map((v) => v.nome)).toEqual([]);
  });

  it("toda variavel tem ao menos um consumidor identificado", () => {
    const semConsumidor = inventario.variaveis.filter((v) => v.consumidores.length === 0);
    expect(semConsumidor.map((v) => v.nome)).toEqual([]);
  });

  it("o resumo bate com a contagem real das variaveis", () => {
    const contar = (c: string) => inventario.variaveis.filter((v) => v.classe === c).length;
    expect(inventario.resumo.total).toBe(inventario.variaveis.length);
    expect(inventario.resumo.segredos).toBe(contar("segredo"));
    expect(inventario.resumo.publicas).toBe(contar("publico"));
    expect(inventario.resumo.configuracoes).toBe(contar("configuracao"));
  });

  // Guarda contra a categoria que mais importa: chave nunca rotacionada e chave
  // publica tratada como segredo criam falsa sensacao de seguranca operacional.
  it("nenhuma publica tem cara de segredo e vice-versa", () => {
    const incoerentes = inventario.variaveis.filter(
      (v) =>
        (v.classe === "publico" && /SERVICE_ROLE|PRIVATE_KEY|_PAT$/.test(v.nome)) ||
        (v.classe === "segredo" && v.nome.startsWith("VITE_")),
    );
    expect(incoerentes.map((v) => v.nome)).toEqual([]);
  });

  it("servico-role, PAT e chave privada VAPID estao como segredo", () => {
    const exigidos = ["GITHUB_PAT", "VAPID_PRIVATE_KEY"];
    const porNome = new Map(inventario.variaveis.map((v) => [v.nome, v]));
    for (const nome of exigidos) {
      if (porNome.has(nome)) expect(porNome.get(nome)?.classe).toBe("segredo");
    }
    const serviceRole = inventario.variaveis.filter((v) => /SERVICE_ROLE/.test(v.nome));
    expect(serviceRole.every((v) => v.classe === "segredo")).toBe(true);
  });
});
