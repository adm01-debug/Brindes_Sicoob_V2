/**
 * NOV-041 — a grade de novidades mostrava "Carregando 47% dos produtos..."
 * com um percentual sorteado por Math.random() a cada 300 ms. Era informacao
 * inventada apresentada como medida.
 *
 * Trava o contrato: nenhum percentual na tela de carregamento e nenhum
 * Math.random no caminho de progresso.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const fonte = readFileSync(
  resolve(process.cwd(), "src/components/novelties/NoveltyProductGrid.tsx"),
  "utf8",
);

describe("NOV-041 progresso de carregamento das novidades", () => {
  it("nao interpola percentual no texto de carregamento", () => {
    expect(fonte).not.toMatch(/Carregando\s*\{[^}]*%\}/);
    expect(fonte).toContain("Carregando produtos...");
  });

  it("nao inventa progresso com aleatoriedade", () => {
    const inicioHook = fonte.indexOf("function useLoadingProgress");
    expect(inicioHook).toBeGreaterThan(-1);
    const fimHook = fonte.indexOf("\nfunction ", inicioHook + 10);
    const corpo = fonte.slice(inicioHook, fimHook > 0 ? fimHook : inicioHook + 900);
    expect(corpo).not.toContain("Math.random");
    expect(corpo).not.toContain("setInterval");
  });

  it("usa barra indeterminada com repeticao infinita", () => {
    expect(fonte).toContain("repeat: Infinity");
    expect(fonte).toContain('role="status"');
  });
});
