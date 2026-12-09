import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cycleReferenceDate } from "../../supabase/functions/monthly-health-report/report-data";

const source = readFileSync("supabase/functions/monthly-health-report/index.ts", "utf8");

describe("monthly-health-report", () => {
  it("o ciclo do cron (dia 1o, 07:10 UTC) fecha o mês anterior, inclusive na virada de ano", () => {
    expect(cycleReferenceDate(new Date("2026-12-01T07:10:00Z")).toISOString().slice(0, 7)).toBe("2026-11");
    expect(cycleReferenceDate(new Date("2027-01-01T07:10:00Z")).toISOString().slice(0, 7)).toBe("2026-12");
    expect(cycleReferenceDate(new Date("2028-03-01T07:10:00Z")).toISOString().slice(0, 7)).toBe("2028-02");
  });

  it("só o cron usa o mês anterior; a consulta manual segue no mês corrente", () => {
    expect(source).toMatch(/reference: isCron \? cycleReferenceDate\(new Date\(\)\) : undefined/);
  });

  it("o teto por IP (PLC-38) roda no POST, não dentro do ramo OPTIONS", () => {
    const optionsBranch = source.slice(source.indexOf("req.method === 'OPTIONS'"), source.indexOf("req.method !== 'POST'"));
    expect(optionsBranch).not.toContain("guardPublicEndpoint");
    expect(source.indexOf("guardPublicEndpoint(req")).toBeGreaterThan(source.indexOf("req.method !== 'POST'"));
  });

  it("destinatários admin: profiles é consultado por user_id (id do perfil ≠ id do auth.users)", () => {
    expect(source).toMatch(/\.in\("user_id", ids\)/);
    expect(source).not.toMatch(/\.in\("id", ids\)/);
  });
});
