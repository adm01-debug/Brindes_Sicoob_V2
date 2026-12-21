import { describe, it, expect } from "vitest";
import { validateSecret, MIN_SUFFIX_LENGTH } from "@/components/admin/connections/secretValidators";

describe("validateSecret — guarda de sufixo mínimo (4 chars)", () => {
  it("expõe MIN_SUFFIX_LENGTH = 4", () => {
    expect(MIN_SUFFIX_LENGTH).toBe(4);
  });

  it("rejeita valor vazio sem mensagem (apenas hint)", () => {
    const r = validateSecret("ANY_SECRET", "");
    expect(r.ok).toBe(false);
    expect(r.message).toBeUndefined();
  });

  it("rejeita 1 char com mensagem específica de sufixo (singular)", () => {
    const r = validateSecret("ANY_SECRET", "a");
    expect(r.ok).toBe(false);
    expect(r.message).toContain("1 caractere");
    expect(r.message).toContain("••••XXXX");
    expect(r.message).toContain("4 caracteres");
  });

  it("rejeita 3 chars com mensagem específica (plural)", () => {
    const r = validateSecret("ANY_SECRET", "abc");
    expect(r.ok).toBe(false);
    expect(r.message).toContain("3 caracteres");
    expect(r.message).toContain("••••XXXX");
  });

  it("aceita 4 chars genéricos via DEFAULT_RULE", () => {
    expect(validateSecret("RANDOM_GENERIC_NAME", "abcd").ok).toBe(true);
  });

  it("guarda de 4 chars vence sobre validador específico (N8N_API_KEY exige mais) — mensagem de sufixo", () => {
    // O validador específico exige mais que 4 chars — valor "ab" (2 chars) deve
    // cair primeiro na guarda inviolável de 4 chars, com mensagem de sufixo.
    const r = validateSecret("N8N_API_KEY", "ab");
    expect(r.ok).toBe(false);
    expect(r.message).toContain("••••XXXX");
  });

  it("validador específico ainda funciona quando valor passa do mínimo de 4", () => {
    // 5 chars: passa da guarda mas ainda é inválido para N8N_API_KEY.
    const r = validateSecret("N8N_API_KEY", "abcde");
    expect(r.ok).toBe(false);
    expect(r.message).not.toContain("••••XXXX");
  });
});
