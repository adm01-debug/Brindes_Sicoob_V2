import { describe, expect, it } from "vitest";

import { OCCASIONS, productMatchesOccasion } from "@/components/sicoob/store/StoreOccasions";

const tags = (patch: Record<string, string[]> = {}) => ({
  publicoAlvo: [],
  datasComemorativas: [],
  endomarketing: [],
  ramo: [],
  nicho: [],
  ...patch,
});

describe("StoreOccasions — casamento produto x ocasião", () => {
  it("casa por tag quando a origem traz tags", () => {
    expect(productMatchesOccasion("sustentaveis", {
      tags: tags({ nicho: ["Sustentável"] }),
      categoryName: "Garrafas",
    })).toBe(true);

    expect(productMatchesOccasion("boas-vindas", {
      tags: tags({ endomarketing: ["Onboarding"] }),
      categoryName: "Garrafas",
    })).toBe(true);
  });

  it("cai na categoria quando as tags não dizem nada", () => {
    expect(productMatchesOccasion("sustentaveis", {
      tags: tags(),
      categoryName: "Caderno Eco",
    })).toBe(true);

    expect(productMatchesOccasion("eventos", {
      tags: tags(),
      categoryName: "Caneca porcelana",
    })).toBe(true);
  });

  it("não casa produto sem tag e sem categoria aderente", () => {
    expect(productMatchesOccasion("relacionamento", {
      tags: tags(),
      categoryName: "Camiseta",
    })).toBe(false);
  });

  it("casa sem diferenciar maiúsculas", () => {
    expect(productMatchesOccasion("sustentaveis", {
      tags: tags({ temas: ["SUSTENTABILIDADE"] }),
      categoryName: "X",
    })).toBe(true);
  });

  it("toda ocasião exposta tem ícone, tom e casamento", () => {
    expect(OCCASIONS).toHaveLength(4);
    for (const occasion of OCCASIONS) {
      expect(typeof occasion.Icon).toBe("object");
      expect(occasion.tone.length).toBeGreaterThan(0);
      expect(typeof occasion.match).toBe("function");
    }
  });
});
