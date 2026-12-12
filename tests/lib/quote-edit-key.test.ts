import { describe, expect, it } from "vitest";
import { chaveDeEdicao, fingerprintDeEdicao, type ChaveDeEdicao } from "@/lib/quotes/quote-edit-key";

const orcamento = { status: "draft", row_version: 3 };
const itens = [{ id: "item-1", quantity: 10 }];

describe("chave de edição do orçamento (SIC-051)", () => {
  it("reaproveita a chave quando o conteúdo enviado é o mesmo (retry)", () => {
    const fingerprint = fingerprintDeEdicao("quote-1", orcamento, itens);
    const primeira = chaveDeEdicao(null, fingerprint);
    const retry = chaveDeEdicao(primeira, fingerprint);

    expect(retry.key).toBe(primeira.key);
    expect(retry).toBe(primeira);
  });

  it("cria chave nova quando o vendedor muda o conteúdo", () => {
    const primeira = chaveDeEdicao(null, fingerprintDeEdicao("quote-1", orcamento, itens));
    const segunda = chaveDeEdicao(
      primeira,
      fingerprintDeEdicao("quote-1", { ...orcamento, row_version: 4 }, itens),
    );

    expect(segunda.key).not.toBe(primeira.key);
    expect(segunda.fingerprint).not.toBe(primeira.fingerprint);
  });

  it("separa orçamentos diferentes mesmo com conteúdo idêntico", () => {
    const a = chaveDeEdicao(null, fingerprintDeEdicao("quote-1", orcamento, itens));
    const b = chaveDeEdicao(null, fingerprintDeEdicao("quote-2", orcamento, itens));

    expect(a.fingerprint).not.toBe(b.fingerprint);
  });

  it("mantém a chave anterior quando recebe o mesmo conteúdo já guardado", () => {
    const fingerprint = fingerprintDeEdicao("quote-1", orcamento, itens);
    const guardada: ChaveDeEdicao = { fingerprint, key: crypto.randomUUID() };

    expect(chaveDeEdicao(guardada, fingerprint).key).toBe(guardada.key);
  });
});