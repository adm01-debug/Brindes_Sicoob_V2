import { describe, expect, it } from "vitest";
import { format } from "date-fns";
import { readFileSync } from "node:fs";
import { setupLocale } from "../../src/lib/locale-config";

describe("locale global pt-BR (DOC-58)", () => {
  it("forma mes por extenso em portugues mesmo sem locale explicito", () => {
    setupLocale();
    const data = new Date(2025, 11, 25);
    expect(format(data, "MMMM 'de' yyyy")).toBe("dezembro de 2025");
  });

  it("e chamado no arranque da aplicacao", () => {
    const main = readFileSync("src/main.tsx", "utf8");
    expect(main).toContain('from "@/lib/locale-config"');
    expect(main).toContain("setupLocale();");
  });
});
