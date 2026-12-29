import { describe, expect, it, vi, afterEach } from "vitest";
import {
  REVOGACAO_CARENCIA_DIAS,
  amostraDoEnsaio,
  avaliarEnsaioDeRecuperacao,
  calcularExpurgo,
  podeDesfazerRevogacao,
  validarRevogacao,
  SICOOB_BUCKETS,
} from "@/lib/sicoob/storage-retention";
import { PRIVATE_STORAGE_URL_TTL_SECONDS } from "@/lib/private-storage";

afterEach(() => vi.useRealTimers());

describe("PLA-T076 retenção, revogação e recuperação", () => {
  it("prazo de URL assinada é de uma hora, não de uma semana", () => {
    expect(PRIVATE_STORAGE_URL_TTL_SECONDS).toBe(60 * 60);
  });

  it("todo bucket tem prazo e motivo declarados", () => {
    for (const bucket of SICOOB_BUCKETS) {
      expect(bucket.retentionDays).toBeGreaterThan(0);
      expect(bucket.motivo.length).toBeGreaterThan(10);
    }
  });

  it("revogação exige motivo válido e arquivo existente", () => {
    expect(validarRevogacao({ motivo: "pedido_lgpd", registrosAfetados: 0 }).ok).toBe(false);
    expect(validarRevogacao({ motivo: "qualquer", registrosAfetados: 1 }).ok).toBe(false);
    expect(validarRevogacao({ motivo: "pedido_cancelado", registrosAfetados: 1 }).ok).toBe(true);
  });

  it("motivo sensível exige detalhe para a trilha", () => {
    const curto = validarRevogacao({ motivo: "pedido_lgpd", detalhe: "curto", registrosAfetados: 1 });
    expect(curto.ok).toBe(false);
    const ok = validarRevogacao({
      motivo: "pedido_lgpd",
      detalhe: "Titular solicitou exclusão por e-mail em 30/12/2026",
      registrosAfetados: 1,
    });
    expect(ok.ok).toBe(true);
  });

  it("revogação desfazível só dentro da carência", () => {
    const agora = new Date("2026-12-30T12:00:00Z");
    const recente = { revoked_at: "2026-12-20T12:00:00Z", revoked_reason: "pedido_lgpd" };
    const antiga = { revoked_at: "2026-10-01T12:00:00Z", revoked_reason: "pedido_lgpd" };
    expect(podeDesfazerRevogacao(recente, agora)).toBe(true);
    expect(podeDesfazerRevogacao(antiga, agora)).toBe(false);
    expect(podeDesfazerRevogacao({ revoked_at: null, revoked_reason: null }, agora)).toBe(false);
    expect(REVOGACAO_CARENCIA_DIAS).toBe(30);
  });

  it("expurgo é derivado da política, com data legível", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-30T00:00:00Z"));
    const fiscal = SICOOB_BUCKETS.find((b) => b.bucket === "sicoob-order-documents")!;
    const r = calcularExpurgo("2026-01-01T00:00:00Z", fiscal);
    expect(r.dias_restantes).toBeGreaterThan(1400);
    expect(r.expurgo_em).toContain("2030");
    expect(calcularExpurgo("data-ruim", fiscal)).toEqual({ expurgo_em: null, dias_restantes: null });
  });

  it("ensaio aponta falhas com vocabulário de operação", () => {
    const amostra = [
      { bucket: "b", path: "a", criado_em: "2026-01-01T00:00:00Z" },
      { bucket: "b", path: "c", criado_em: "2026-01-02T00:00:00Z" },
      { bucket: "b", path: "d", criado_em: "2026-01-03T00:00:00Z" },
    ];
    const respostas = new Map([
      ["b/a", "ok"],
      ["b/c", "ausente"],
      ["b/d", "sem_permissao"],
    ] as const);
    const r = avaliarEnsaioDeRecuperacao(amostra, respostas as never);
    expect(r.recuperados).toBe(1);
    expect(r.falhas).toHaveLength(2);
    expect(r.falhas[0]?.motivo).toMatch(/restaurar do backup/);
  });

  it("amostra pega os mais antigos primeiro", () => {
    const itens = [
      { id: "novo", criado_em: "2026-12-01T00:00:00Z" },
      { id: "velho", criado_em: "2025-01-01T00:00:00Z" },
    ];
    expect(amostraDoEnsaio(itens, 1)[0]?.id).toBe("velho");
  });
});