import { describe, it, expect } from "vitest";
import { deriveInitialState } from "@/pages/MeuPerfilPage";

describe("Meu perfil: estado inicial", () => {
  it("prefere o nome do perfil ao do metadata", () => {
    expect(deriveInitialState({ full_name: "Ana Souza" }, "Outro").name).toBe("Ana Souza");
  });

  it("cai no metadata quando o perfil não tem nome", () => {
    expect(deriveInitialState({ full_name: null }, "Vindo do Auth").name).toBe("Vindo do Auth");
  });

  it("devolve vazio quando não há nome em lugar nenhum", () => {
    expect(deriveInitialState(null, undefined).name).toBe("");
  });

  it("ignora metadata que não é texto", () => {
    expect(deriveInitialState(null, 12345).name).toBe("");
  });

  it("devolve telefone, avatar e assinatura vazios por padrão", () => {
    expect(deriveInitialState(null, "X")).toEqual({ name: "X", phone: "", avatar: null, signature: null });
  });

  it("preserva a assinatura salva", () => {
    const estado = deriveInitialState({ signature_url: "https://x/sig.png" }, undefined);
    expect(estado.signature).toBe("https://x/sig.png");
  });

  it("preserva telefone e avatar existentes", () => {
    const estado = deriveInitialState(
      { full_name: "Ana", phone: "(11) 99999-9999", avatar_url: "https://x/a.png" },
      undefined,
    );
    expect(estado.phone).toBe("(11) 99999-9999");
    expect(estado.avatar).toBe("https://x/a.png");
  });
});