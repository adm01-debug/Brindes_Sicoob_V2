import { describe, expect, it } from "vitest";
import {
  descreverEscopo,
  estaVigente,
  podeDecidir,
  podeRevogar,
  regraDoTipo,
  usosRestantes,
  validarSolicitacao,
  type ExcecaoPolitica,
} from "../../src/lib/sicoob/policyExceptions";

const base: ExcecaoPolitica = {
  id: "e1",
  tipo: "autoaprovacao",
  escopo: "cooperativa",
  cooperativa_id: "c1",
  pa_id: null,
  order_id: null,
  regra_alvo: "forbid_self_approval",
  justificativa: "x".repeat(40),
  valida_de: "2026-01-01T00:00:00.000Z",
  valida_ate: "2026-02-01T00:00:00.000Z",
  limite_usos: 2,
  usos: 0,
  status: "aprovada",
  solicitado_por: "u1",
  solicitado_em: "2026-01-01T00:00:00.000Z",
  decidido_por: "u2",
  decidido_em: "2026-01-01T01:00:00.000Z",
  motivo_decisao: null,
  revogado_por: null,
  revogado_em: null,
};

const meioDaJanela = new Date("2026-01-15T00:00:00.000Z");

describe("PLB-36 excecoes governadas", () => {
  it("so consideram vigente a excecao aprovada dentro da janela e com usos sobrando", () => {
    expect(estaVigente(base, meioDaJanela)).toBe(true);
    expect(estaVigente({ ...base, limite_usos: 2, usos: 2 }, meioDaJanela)).toBe(false);
    expect(estaVigente({ ...base, valida_ate: "2026-01-10T00:00:00.000Z" }, meioDaJanela)).toBe(false);
    expect(estaVigente({ ...base, valida_de: "2026-01-20T00:00:00.000Z" }, meioDaJanela)).toBe(false);
    expect(estaVigente({ ...base, status: "revogada" }, meioDaJanela)).toBe(false);
  });

  it("impede quem solicitou de decidir a propria excecao", () => {
    const pendente: ExcecaoPolitica = { ...base, status: "pendente" };
    expect(podeDecidir(pendente, "u1", true)).toBe(false);
    expect(podeDecidir(pendente, "u2", true)).toBe(true);
    expect(podeDecidir(pendente, "u2", false)).toBe(false);
    expect(podeDecidir({ ...base, status: "aprovada" }, "u2", true)).toBe(false);
  });

  it("deixa revogar apenas excecao aprovada, pelo solicitante ou por quem tem autoridade", () => {
    expect(podeRevogar(base, "u1", false)).toBe(true);
    expect(podeRevogar(base, "u3", false)).toBe(false);
    expect(podeRevogar(base, "u3", true)).toBe(true);
    expect(podeRevogar({ ...base, status: "pendente" }, "u1", true)).toBe(false);
  });

  it("valida a solicitacao com as mesmas regras do servidor", () => {
    const valido = {
      tipo: "autoaprovacao" as const,
      justificativa: "x".repeat(30),
      validaDe: "2026-01-01T00:00:00.000Z",
      validaAte: "2026-01-02T00:00:00.000Z",
      limiteUsos: "3",
    };
    expect(validarSolicitacao(valido)).toBeNull();
    expect(validarSolicitacao({ ...valido, justificativa: "curta" })).toMatch(/30 caracteres/);
    expect(validarSolicitacao({ ...valido, validaAte: valido.validaDe })).toMatch(/depois de começar/);
    expect(validarSolicitacao({ ...valido, limiteUsos: "0" })).toMatch(/inteiro e positivo/);
    expect(validarSolicitacao({ ...valido, limiteUsos: "1.5" })).toMatch(/inteiro e positivo/);
  });

  it("mapeia cada tipo para a regra da politica afastada", () => {
    expect(regraDoTipo("autoaprovacao")).toBe("forbid_self_approval");
    expect(regraDoTipo("pedido_acima_da_alcada")).toBe("approval_threshold");
    expect(regraDoTipo("revisao_depois_da_aprovacao")).toBe("approval_policy_version");
  });

  it("descreve o escopo e calcula usos restantes", () => {
    expect(descreverEscopo(base, { cooperativa: "Singular Centro" })).toBe("Singular Centro");
    expect(descreverEscopo({ ...base, escopo: "pedido", order_id: "abcdef123456" })).toBe("Pedido abcdef12");
    expect(usosRestantes(base)).toBe(2);
    expect(usosRestantes({ ...base, usos: 5 })).toBe(0);
    expect(usosRestantes({ ...base, limite_usos: null })).toBeNull();
  });
});
