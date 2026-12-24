import { describe, expect, it } from "vitest";
import {
  classificarTendencia,
  montarSeries,
  semanaDe,
  type FotoDeDivida,
} from "@/services/sicoob/technicalDebtService";

describe("semanaDe", () => {
  it("devolve a segunda-feira da mesma semana", () => {
    // 2026-12-24 e uma quinta-feira; a segunda da semana e 21/12.
    expect(semanaDe(new Date("2026-12-24T15:00:00Z"))).toBe("2026-12-21");
  });

  it("domingo pertence a semana que comecou na segunda anterior", () => {
    expect(semanaDe(new Date("2026-12-27T23:00:00Z"))).toBe("2026-12-21");
  });

  it("segunda-feira e a propria chave", () => {
    expect(semanaDe(new Date("2026-12-21T00:00:00Z"))).toBe("2026-12-21");
  });
});

describe("classificarTendencia", () => {
  it("menor melhor: queda melhora e alta piora", () => {
    expect(classificarTendencia(3, 7, true)).toBe("melhorou");
    expect(classificarTendencia(9, 7, true)).toBe("piorou");
  });

  it("maior melhor: cobertura subir e melhora", () => {
    expect(classificarTendencia(72, 68, false)).toBe("melhorou");
    expect(classificarTendencia(60, 68, false)).toBe("piorou");
  });

  it("valor igual e estavel, mesmo invertendo o sentido", () => {
    expect(classificarTendencia(5, 5, true)).toBe("estavel");
    expect(classificarTendencia(5, 5, false)).toBe("estavel");
  });

  it("sem historico ou sem medicao nao afirma tendencia", () => {
    expect(classificarTendencia(5, null, true)).toBe("sem_referencia");
    expect(classificarTendencia(null, 5, true)).toBe("sem_referencia");
    expect(classificarTendencia(null, null, true)).toBe("sem_referencia");
  });
});

describe("montarSeries", () => {
  const fotos: FotoDeDivida[] = [
    { semana: "2026-12-14", metrica: "erros_typecheck", valor: 12, meta: 0 },
    { semana: "2026-12-21", metrica: "erros_typecheck", valor: 0, meta: 0 },
    { semana: "2026-12-21", metrica: "cobertura_percentual", valor: 64, meta: 80 },
  ];

  it("ordena o historico do mais antigo para o mais recente", () => {
    const serie = montarSeries(fotos).find((s) => s.metrica === "erros_typecheck");
    expect(serie?.historico.map((h) => h.semana)).toEqual(["2026-12-14", "2026-12-21"]);
  });

  it("usa a ultima semana como atual e a anterior como referencia", () => {
    const serie = montarSeries(fotos).find((s) => s.metrica === "erros_typecheck");
    expect(serie?.atual).toBe(0);
    expect(serie?.anterior).toBe(12);
    expect(serie?.variacao).toBe(-12);
    expect(serie?.tendencia).toBe("melhorou");
    expect(serie?.meta).toBe(0);
  });

  it("metrica com uma unica medicao nao tem variacao", () => {
    const serie = montarSeries(fotos).find((s) => s.metrica === "cobertura_percentual");
    expect(serie?.variacao).toBeNull();
    expect(serie?.tendencia).toBe("sem_referencia");
  });

  it("devolve todas as metricas catalogadas, mesmo sem dados", () => {
    const series = montarSeries([]);
    expect(series.length).toBeGreaterThan(0);
    expect(series.every((s) => s.atual === null && s.tendencia === "sem_referencia")).toBe(true);
  });
});
