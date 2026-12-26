import { describe, expect, it } from "vitest";
import { agruparPorCooperativa, type UnidadeVinculo } from "@/services/unitContextService";

const vinculo = (over: Partial<UnidadeVinculo> = {}): UnidadeVinculo => ({
  id: "v1",
  cooperativaId: "coop-1",
  cooperativaNome: "Singular Norte",
  paId: null,
  paNome: null,
  papel: "membro",
  ...over,
});

describe("agruparPorCooperativa", () => {
  it("nao repete a cooperativa quando o usuario tem varios PAs nela", () => {
    const grupos = agruparPorCooperativa([
      vinculo({ id: "v1", paId: "pa-1", paNome: "PA Centro" }),
      vinculo({ id: "v2", paId: "pa-2", paNome: "PA Sul" }),
      vinculo({ id: "v3", paId: "pa-3", paNome: "PA Norte" }),
    ]);

    expect(grupos).toHaveLength(1);
    expect(grupos[0].cooperativaId).toBe("coop-1");
    expect(grupos[0].unidades.map((u) => u.id)).toEqual(["v1", "v2", "v3"]);
  });

  it("separa cooperativas diferentes preservando a ordem de entrada", () => {
    const grupos = agruparPorCooperativa([
      vinculo({ id: "v1", cooperativaId: "coop-1", cooperativaNome: "Singular Norte" }),
      vinculo({ id: "v2", cooperativaId: "coop-2", cooperativaNome: "Singular Sul" }),
      vinculo({ id: "v3", cooperativaId: "coop-1", paId: "pa-1", paNome: "PA Centro" }),
    ]);

    expect(grupos.map((g) => g.cooperativaId)).toEqual(["coop-1", "coop-2"]);
    expect(grupos[0].unidades.map((u) => u.id)).toEqual(["v1", "v3"]);
    expect(grupos[1].cooperativaNome).toBe("Singular Sul");
  });

  it("mantem o vinculo de cooperativa inteira (PA nulo) como uma unidade", () => {
    const grupos = agruparPorCooperativa([vinculo({ id: "v1", paId: null })]);

    expect(grupos[0].unidades).toHaveLength(1);
    expect(grupos[0].unidades[0].paId).toBeNull();
  });

  it("lista vazia nao gera grupo fantasma", () => {
    expect(agruparPorCooperativa([])).toEqual([]);
  });
});
