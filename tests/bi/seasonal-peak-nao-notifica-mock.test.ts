import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const hook = readFileSync(
  resolve(__dirname, "../../src/hooks/bi/useSeasonalPeakNotifications.ts"),
  "utf8",
);
const seasonality = readFileSync(
  resolve(__dirname, "../../src/hooks/bi/useClientSeasonality.ts"),
  "utf8",
);

describe("ADM-35 pico sazonal nao notifica dado simulado", () => {
  it("o hook aborta quando isMock", () => {
    expect(hook).toMatch(/if \(isMock\) return;/);
  });

  it("a pagina BI propaga seasonality.isMock para o hook", () => {
    const page = readFileSync(
      resolve(__dirname, "../../src/pages/BusinessIntelligencePage.tsx"),
      "utf8",
    );
    expect(page).toMatch(/isMock: seasonality\.isMock/);
  });

  it("dado real nunca e marcado como mock e cliente demo sempre e", () => {
    const demoBlock = seasonality.slice(seasonality.indexOf("if (useDemoData)"));
    const realBlock = seasonality.slice(seasonality.indexOf("if (monthsCovered < 3)"));
    expect(demoBlock).toMatch(/isMock: true/);
    expect(realBlock).not.toMatch(/isMock: true/);
    expect(realBlock).toMatch(/isMock: false/);
  });
});
