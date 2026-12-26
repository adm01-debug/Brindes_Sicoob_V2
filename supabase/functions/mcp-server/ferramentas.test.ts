import { assertEquals } from "jsr:@std/assert@1";
import {
  LIMITE_MAXIMO,
  LIMITE_PADRAO,
  normalizarLimite,
  resumirPedido,
  resumirProdutos,
  termoDeBuscaValido,
} from "./ferramentas.ts";

Deno.test("limite: vazio cai no padrao, acima do teto e cortado", () => {
  assertEquals(normalizarLimite(undefined), LIMITE_PADRAO);
  assertEquals(normalizarLimite(999), LIMITE_MAXIMO);
  assertEquals(normalizarLimite(0), 1);
  assertEquals(normalizarLimite(-5), 1);
  assertEquals(normalizarLimite("abc"), LIMITE_PADRAO);
  assertEquals(normalizarLimite(7.9), 7);
});

Deno.test("busca curta e recusada antes de virar varredura do catalogo", () => {
  const vazio = termoDeBuscaValido("");
  assertEquals(vazio.ok, false);
  assertEquals(termoDeBuscaValido(" a ").ok, false);
  const bom = termoDeBuscaValido("  caneca  ");
  assertEquals(bom, { ok: true, termo: "caneca" });
});

Deno.test("termo de busca e truncado em 80 caracteres", () => {
  const longo = termoDeBuscaValido("x".repeat(200));
  assertEquals(longo.ok, true);
  if (longo.ok) assertEquals(longo.termo.length, 80);
});

Deno.test("produto junta variantes e soma estoque", () => {
  const [p] = resumirProdutos(
    [{ id: "p1", name: "Caneca", sku: "CAN-1", category_name: "Casa", sale_price: 12.5 }],
    [
      { product_id: "p1", sku: "CAN-1-AZ", color_name: "Azul", stock_quantity: 3 },
      { product_id: "p1", sku: "CAN-1-VM", color_name: "Vermelho", stock_quantity: 4 },
    ],
  );
  assertEquals(p.estoque_total, 7);
  assertEquals(p.disponivel, true);
  assertEquals(p.preco, 12.5);
  assertEquals(p.variantes.length, 2);
});

Deno.test("produto sem variante aparece como indisponivel, nao desaparece", () => {
  const [p] = resumirProdutos([{ id: "p2", name: "Garrafa", price: 0 }], []);
  assertEquals(p.nome, "Garrafa");
  assertEquals(p.disponivel, false);
  assertEquals(p.estoque_total, 0);
  assertEquals(p.preco, null);
});

Deno.test("estoque so e disponivel quando positivo", () => {
  const [p] = resumirProdutos(
    [{ id: "p3", name: "Chaveiro" }],
    [
      { product_id: "p3", stock_quantity: 0 },
      { product_id: "p3", stock_quantity: -2 },
    ],
  );
  assertEquals(p.disponivel, false);
});

Deno.test("variante de outro produto nao contamina o estoque", () => {
  const [p] = resumirProdutos(
    [{ id: "p4", name: "Copo" }],
    [{ product_id: "p9", stock_quantity: 50 }],
  );
  assertEquals(p.estoque_total, 0);
});

Deno.test("pedido sai sem email e telefone do cliente", () => {
  const r = resumirPedido({
    id: "o1",
    order_number: "PED-1",
    status: "em_producao",
    fulfillment_status: "unfulfilled",
    total: 99,
    client_name: "ACME",
    tracking_number: "XY1",
  } as never);
  assertEquals(r.numero, "PED-1");
  assertEquals(r.rastreio, "XY1");
  assertEquals(Object.keys(r).includes("client_email" as never), false);
  assertEquals(Object.keys(r).includes("client_phone" as never), false);
});
