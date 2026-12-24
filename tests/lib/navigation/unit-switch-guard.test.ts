import { beforeEach, describe, expect, it } from "vitest";
import {
  haTrabalhoPendenteNoContexto,
  limparRegistroDeRotas,
  registrarTrabalhoPendente,
} from "@/lib/navigation/dirty-registry";

describe("registro de trabalho pendente na troca de unidade (PLB-47)", () => {
  beforeEach(() => {
    limparRegistroDeRotas();
  });

  it("sem tela registrada nao ha trabalho pendente", () => {
    expect(haTrabalhoPendenteNoContexto()).toBe(false);
  });

  it("tela com rascunho aberto segura a troca", () => {
    registrarTrabalhoPendente(() => true);

    expect(haTrabalhoPendenteNoContexto()).toBe(true);
  });

  it("qualquer tela suja basta, mesmo com outras limpas", () => {
    registrarTrabalhoPendente(() => false);
    registrarTrabalhoPendente(() => true);

    expect(haTrabalhoPendenteNoContexto()).toBe(true);
  });

  it("cancelar a inscricao libera a troca", () => {
    const cancelar = registrarTrabalhoPendente(() => true);
    cancelar();

    expect(haTrabalhoPendenteNoContexto()).toBe(false);
  });

  it("logout limpa as inscricoes: o proximo login nao e interrogado pelo trabalho de outro", () => {
    registrarTrabalhoPendente(() => true);
    limparRegistroDeRotas();

    expect(haTrabalhoPendenteNoContexto()).toBe(false);
  });
});
