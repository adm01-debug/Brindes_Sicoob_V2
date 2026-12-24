import { describe, expect, it } from "vitest";

import {
  SICOOB_BUCKETS,
  decidirDescarte,
  deveExecutar,
  idadeEmDias,
  resumir,
  type BucketRetention,
} from "@/lib/sicoob/storage-retention";

const agora = new Date("2026-12-21T12:00:00Z");
const dias = (n: number) => new Date(agora.getTime() - n * 86_400_000).toISOString();

const quarentena: BucketRetention = SICOOB_BUCKETS.find((b) => b.bucket === "sicoob-document-quarantine")!;

describe("retencao do Storage Sicoob (SIC-101)", () => {
  it("todo bucket declarado tem prazo, motivo e registro que comprova o arquivo", () => {
    for (const b of SICOOB_BUCKETS) {
      expect(b.retentionDays, b.bucket).toBeGreaterThan(0);
      expect(b.motivo.length, b.bucket).toBeGreaterThan(10);
      expect(b.registry, b.bucket).toBeTruthy();
      expect(b.pathColumn, b.bucket).toBeTruthy();
    }
  });

  it("documento fiscal tem guarda maior que a quarentena", () => {
    const fiscal = SICOOB_BUCKETS.find((b) => b.bucket === "sicoob-order-documents")!;
    expect(fiscal.retentionDays).toBeGreaterThan(quarentena.retentionDays * 10);
  });

  it("objeto sem linha no registro e orfao so depois da carencia", () => {
    const decisoes = decidirDescarte({
      objetos: [
        { path: "recente.pdf", created_at: dias(0) },
        { path: "antigo.pdf", created_at: dias(10) },
      ],
      registros: [],
      retencao: quarentena,
      agora,
    });
    expect(decisoes).toEqual([{ path: "antigo.pdf", motivo: "orfao" }]);
  });

  it("objeto registrado dentro do prazo e preservado", () => {
    const decisoes = decidirDescarte({
      objetos: [{ path: "ok.pdf", created_at: dias(3) }],
      registros: [{ path: "ok.pdf", created_at: dias(3) }],
      retencao: quarentena,
      agora,
    });
    expect(decisoes).toEqual([]);
  });

  it("objeto registrado acima do prazo expira", () => {
    const decisoes = decidirDescarte({
      objetos: [{ path: "velho.pdf", created_at: dias(30) }],
      registros: [{ path: "velho.pdf", created_at: dias(30) }],
      retencao: quarentena,
      agora,
    });
    expect(decisoes).toEqual([{ path: "velho.pdf", motivo: "expirado", idadeDias: 30 }]);
  });

  it("data ilegivel nunca leva a exclusao", () => {
    expect(idadeEmDias("nao-e-data", agora)).toBeNaN();
    const decisoes = decidirDescarte({
      objetos: [{ path: "estranho.pdf", created_at: "nao-e-data" }],
      registros: [],
      retencao: quarentena,
      agora,
    });
    expect(decisoes).toEqual([]);
  });

  it("o resumo separa orfao de expirado e soma o desperdicio", () => {
    const objetos = [
      { path: "a.pdf", created_at: dias(10), size: 100 },
      { path: "b.pdf", created_at: dias(10), size: 250 },
      { path: "c.pdf", created_at: dias(30) },
    ];
    const decisoes = decidirDescarte({
      objetos,
      registros: [{ path: "c.pdf", created_at: dias(30) }],
      retencao: quarentena,
      agora,
    });
    const resumo = resumir("sicoob-document-quarantine", objetos, decisoes);
    expect(resumo).toMatchObject({ totalObjetos: 3, paraApagar: 3, orfaos: 2, expirados: 1, bytesDesperdicados: 350 });
  });

  it("sem --executar o script so relata", () => {
    expect(deveExecutar([])).toBe(false);
    expect(deveExecutar(["--json"])).toBe(false);
    expect(deveExecutar(["--executar"])).toBe(true);
  });
});
