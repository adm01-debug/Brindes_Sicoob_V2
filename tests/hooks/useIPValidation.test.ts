/**
 * useIPValidation — testes funcionais.
 * Mocks: supabase.functions.invoke (get-visitor-info / validate-access / log-login-attempt).
 * O IP vem da edge get-visitor-info (a CSP bloqueava o ipify) e o cliente não declara IP ao servidor.
 */
import { describe, it, expect, vi, beforeEach, afterEach, type Mock } from "vitest";
import "../components/render-helpers"; // mocks globais
import { act } from "@testing-library/react";
import { renderHookWithProviders } from "./_helpers/render-hook-providers";
import { resetSupabaseMocks } from "./_helpers/mock-supabase-builder";
import { supabase } from "@/integrations/supabase/client";
import { resetVisitorInfoCache } from "@/lib/visitorInfo";
import { useIPValidation } from "@/hooks/useIPValidation";

type InvokeResult = { data: unknown; error: { message: string } | null };

/** Roteia supabase.functions.invoke por nome da edge. */
function mockInvoke(routes: Record<string, InvokeResult>) {
  (supabase.functions.invoke as unknown as Mock).mockImplementation(async (name: string) =>
    routes[name] ?? { data: null, error: null });
}

const VISITOR_OK: InvokeResult = { data: { ip: "1.2.3.4", city: "Sao Paulo", country_code: "BR" }, error: null };

/** Atalho: validate-access responde `validate`; get-visitor-info devolve 1.2.3.4. */
function mockFunctionsInvoke(validate: InvokeResult, visitor: InvokeResult = VISITOR_OK) {
  mockInvoke({ "get-visitor-info": visitor, "validate-access": validate });
}

beforeEach(() => {
  resetSupabaseMocks();
  resetVisitorInfoCache();
  mockInvoke({ "get-visitor-info": VISITOR_OK });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useIPValidation", () => {
  it("fetchCurrentIP retorna o IP da edge get-visitor-info", async () => {
    const { result } = renderHookWithProviders(() => useIPValidation());
    let ip: string | null = null;
    await act(async () => { ip = await result.current.fetchCurrentIP(); });
    expect(ip).toBe("1.2.3.4");
  });

  it("validateIPForUser retorna allowed=true (validação real é pós-login)", async () => {
    const { result } = renderHookWithProviders(() => useIPValidation());
    let r: Awaited<ReturnType<typeof result.current.validateIPForUser>> | null = null;
    await act(async () => { r = await result.current.validateIPForUser("a@b.com"); });
    expect(r!.isAllowed).toBe(true);
    expect(r!.currentIP).toBe("1.2.3.4");
  });

  it("validateIPForAuthenticatedUser bloqueia quando edge function diz no", async () => {
    mockFunctionsInvoke({
      data: { allowed: false, reason: "ip_not_whitelisted" },
      error: null,
    });
    const { result } = renderHookWithProviders(() => useIPValidation());
    let r: Awaited<ReturnType<typeof result.current.validateIPForAuthenticatedUser>> | null = null;
    await act(async () => { r = await result.current.validateIPForAuthenticatedUser("u-1"); });
    expect(r!.isAllowed).toBe(false);
    expect(r!.reason).toBe("ip_not_whitelisted");
    expect(r!.error).toContain("1.2.3.4");
  });

  it("fail-closed quando edge function dá erro", async () => {
    mockFunctionsInvoke({ data: null, error: { message: "boom" } });
    const { result } = renderHookWithProviders(() => useIPValidation());
    let r: Awaited<ReturnType<typeof result.current.validateIPForAuthenticatedUser>> | null = null;
    await act(async () => { r = await result.current.validateIPForAuthenticatedUser("u-1"); });
    expect(r!.isAllowed).toBe(false);
    expect(r!.hasRestrictions).toBe(true);
    expect(r!.error).toBe("boom");
  });

  it("retorna mensagem específica para city_not_whitelisted", async () => {
    mockFunctionsInvoke({
      data: { allowed: false, reason: "city_not_whitelisted", details: { detected_city: "São Paulo" } },
      error: null,
    });
    const { result } = renderHookWithProviders(() => useIPValidation());
    let r: Awaited<ReturnType<typeof result.current.validateIPForAuthenticatedUser>> | null = null;
    await act(async () => { r = await result.current.validateIPForAuthenticatedUser("u-1"); });
    expect(r!.error).toContain("São Paulo");
  });

  it("fetchCurrentIP devolve null quando a edge falha (sem recorrer a terceiros)", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    mockInvoke({ "get-visitor-info": { data: null, error: { message: "boom" } } });
    const { result } = renderHookWithProviders(() => useIPValidation());
    let ip: string | null = "x";
    await act(async () => { ip = await result.current.fetchCurrentIP(); });
    expect(ip).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("sem IP conhecido ainda chama validate-access (sem body.ip) e respeita o bloqueio do servidor", async () => {
    mockFunctionsInvoke(
      { data: { allowed: false, reason: "ip_not_whitelisted", details: { detected_ip: "7.7.7.7" } }, error: null },
      { data: null, error: { message: "offline" } },
    );
    const { result } = renderHookWithProviders(() => useIPValidation());
    let r: Awaited<ReturnType<typeof result.current.validateIPForAuthenticatedUser>> | null = null;
    await act(async () => { r = await result.current.validateIPForAuthenticatedUser("u-1"); });
    expect(r!.isAllowed).toBe(false);
    expect(r!.hasRestrictions).toBe(true);
    expect(r!.currentIP).toBe("7.7.7.7");
    expect(r!.error).toContain("7.7.7.7");
    const chamada = (supabase.functions.invoke as unknown as Mock).mock.calls.find(([nome]) => nome === "validate-access");
    expect(chamada![1].body).not.toHaveProperty("ip");
  });

  it("sem IP conhecido e sem restrição no servidor libera (decisão é do servidor)", async () => {
    mockFunctionsInvoke(
      { data: { allowed: true, reason: "no_settings" }, error: null },
      { data: null, error: { message: "offline" } },
    );
    const { result } = renderHookWithProviders(() => useIPValidation());
    let r: Awaited<ReturnType<typeof result.current.validateIPForAuthenticatedUser>> | null = null;
    await act(async () => { r = await result.current.validateIPForAuthenticatedUser("u-1"); });
    expect(r!.isAllowed).toBe(true);
    expect(r!.hasRestrictions).toBe(false);
    expect(r!.currentIP).toBeNull();
  });

  it("logLoginAttempt não declara IP (a edge deriva dos cabeçalhos)", async () => {
    mockFunctionsInvoke({ data: null, error: null });
    const { result } = renderHookWithProviders(() => useIPValidation());
    await act(async () => {
      await result.current.logLoginAttempt("a@b.com", "u-1", true);
    });
    const chamada = (supabase.functions.invoke as unknown as Mock).mock.calls.find(([nome]) => nome === "log-login-attempt");
    expect(chamada![1].body).toMatchObject({ email: "a@b.com", success: true });
    expect(chamada![1].body).not.toHaveProperty("ip_address");
  });
});
