import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const page = readFileSync(
  resolve(__dirname, "../../src/pages/BusinessIntelligencePage.tsx"),
  "utf8",
);

describe("ADM-36/ADM-37 dossie: exportar PDF e compartilhar ligados na tela", () => {
  it("o BI renderiza o botao de PDF que estava orfao", () => {
    expect(page).toContain("import { ExportDossierButton }");
    expect(page).toContain("<ExportDossierButton clientId={clientId} />");
  });

  it("o BI renderiza o botao de compartilhar com o cliente do dossie", () => {
    expect(page).toContain("import { ShareDossierButton }");
    const idx = page.indexOf("<ShareDossierButton");
    expect(idx).toBeGreaterThan(-1);
    const bloco = page.slice(idx, idx + 200);
    expect(bloco).toContain("clientId={clientId}");
    expect(bloco).toContain("clientName={clientName}");
  });

  it("a edge que assina o link entra na publicacao e na catraca", () => {
    const workflow = readFileSync(
      resolve(__dirname, "../../.github/workflows/deploy-sicoob-functions.yml"),
      "utf8",
    );
    const gate = readFileSync(
      resolve(__dirname, "../../scripts/ci/verify-supabase-functions-published.mjs"),
      "utf8",
    );
    expect(workflow).toContain("bi-share-dossier");
    expect(gate).toContain("'bi-share-dossier'");
  });

  it("o botao usa o contrato real da edge: POST com clientId e clientName", () => {
    const button = readFileSync(
      resolve(__dirname, "../../src/components/bi/ShareDossierButton.tsx"),
      "utf8",
    );
    expect(button).toContain('"bi-share-dossier"');
    expect(button).toContain('method: "POST"');
    for (const campo of ["clientId", "clientName", "ramoAtividade", "expiresInDays"]) {
      expect(button).toContain(campo);
    }
  });
});
