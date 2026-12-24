// deno-lint-ignore-file no-import-prefix
import { assert, assertEquals, assertFalse } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  agruparQuedasPorUsuario,
  quedaSignificativa,
  selecionarSemSnapshot,
  type PrecoAtual,
} from "./price-drop-core.ts";

const LIMIAR = 5;

const catalogo = new Map<string, PrecoAtual>([
  ["p1", { name: "Caneca", price: 90 }],
  ["p2", { name: "Camiseta", price: 48 }],
]);

function item(over: Partial<{ user_id: string; list_id: string; product_id: string; price_at_save: number | null }> = {}) {
  return { user_id: "u1", list_id: "l1", product_id: "p1", price_at_save: 100, ...over };
}

Deno.test("FE-061: favorito sem snapshot entra na semeadura", () => {
  const semSnapshot = selecionarSemSnapshot(
    [item({ price_at_save: null }), item({ price_at_save: 100 })],
    catalogo,
  );
  assertEquals(semSnapshot.length, 1);
  assertEquals(semSnapshot[0].price_at_save, null);
});

Deno.test("FE-061: produto fora do catálogo não é semeado (não há preço de referência)", () => {
  const semSnapshot = selecionarSemSnapshot([item({ product_id: "ausente", price_at_save: null })], catalogo);
  assertEquals(semSnapshot.length, 0);
});

Deno.test("queda de 10% passa do limiar de 5%", () => {
  assert(quedaSignificativa(90, 100, LIMIAR));
});

Deno.test("queda exatamente no limiar conta", () => {
  assert(quedaSignificativa(95, 100, LIMIAR));
});

Deno.test("queda de 4% não conta", () => {
  assertFalse(quedaSignificativa(96, 100, LIMIAR));
});

Deno.test("alta de preço não gera alerta", () => {
  assertFalse(quedaSignificativa(120, 100, LIMIAR));
});

Deno.test("preço salvo inválido não quebra a comparação", () => {
  assertFalse(quedaSignificativa(90, 0, LIMIAR));
});

Deno.test("favorito sem snapshot NÃO gera alerta no ciclo em que é semeado", () => {
  const { porUsuario, totalQuedas } = agruparQuedasPorUsuario(
    [item({ price_at_save: null })],
    catalogo,
    LIMIAR,
  );
  assertEquals(totalQuedas, 0);
  assertEquals(porUsuario.size, 0);
});

Deno.test("agrupa por usuário e calcula o percentual de queda", () => {
  const { porUsuario, totalQuedas } = agruparQuedasPorUsuario(
    [
      item({ user_id: "u1", product_id: "p1", price_at_save: 100 }),
      item({ user_id: "u1", product_id: "p2", price_at_save: 60 }),
      item({ user_id: "u2", product_id: "p2", price_at_save: 80 }),
    ],
    catalogo,
    LIMIAR,
  );

  assertEquals(totalQuedas, 3);
  const u1 = porUsuario.get("u1")!;
  assertEquals(u1.length, 2);
  const caneca = u1.find((d) => d.productId === "p1")!;
  assertEquals(caneca.pct, 10);
  assertEquals(caneca.name, "Caneca");
  assertEquals(caneca.listId, "l1");
  assertEquals(porUsuario.get("u2")!.length, 1);
});

Deno.test("usuário sem queda não aparece no agrupamento", () => {
  const { porUsuario, totalQuedas } = agruparQuedasPorUsuario(
    [item({ user_id: "u3", product_id: "p1", price_at_save: 91 })],
    catalogo,
    LIMIAR,
  );
  assert(totalQuedas === 0);
  assertFalse(porUsuario.has("u3"));
});