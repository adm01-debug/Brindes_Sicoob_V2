import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  FINAL_BUCKET,
  IDADE_MINIMA_MS,
  QUARANTINE_BUCKET,
  coletarOrfaos,
  decidirColeta,
  interpretarCaminho,
  type ObjetoStorage,
  type Referencias,
} from "./policy.ts";

const PEDIDO = "11111111-1111-4111-8111-111111111111";
const USUARIO = "22222222-2222-4222-8222-222222222222";
const HOJE = new Date("2026-12-22T12:00:00.000Z");

const diasAtras = (dias: number): string =>
  new Date(HOJE.getTime() - dias * 24 * 60 * 60 * 1000).toISOString();

const objeto = (name: string, dias = 10): ObjetoStorage => ({
  name,
  updated_at: diasAtras(dias),
  created_at: diasAtras(dias),
});

const referencias = (caminhos: string[] = [], pedidos: string[] = [PEDIDO]): Referencias => ({
  caminhos: new Set(caminhos),
  pedidos: new Set(pedidos),
});

const quarentena = (finalidade = "invoice_pdf") =>
  `${USUARIO}/${PEDIDO}/${finalidade}/33333333-3333-4333-8333-333333333333.pdf`;
const final = (pasta = "invoices") => `${PEDIDO}/${pasta}/44444444-4444-4444-8444-444444444444.pdf`;

Deno.test("interpretarCaminho reconhece quarentena com 4 segmentos", () => {
  assertEquals(interpretarCaminho(quarentena()), {
    tipo: "quarentena",
    usuario: USUARIO,
    pedido: PEDIDO,
    finalidade: "invoice_pdf",
  });
});

Deno.test("interpretarCaminho reconhece caminho final com 3 segmentos", () => {
  assertEquals(interpretarCaminho(final()), { tipo: "final", pedido: PEDIDO, pasta: "invoices" });
  assertEquals(interpretarCaminho(final("delivery")), { tipo: "final", pedido: PEDIDO, pasta: "delivery" });
  assertEquals(interpretarCaminho(final("artwork")), { tipo: "final", pedido: PEDIDO, pasta: "artwork" });
});

Deno.test("interpretarCaminho recusa o que não é layout do ingest", () => {
  const invalidos = [
    "",
    "arquivo.pdf",
    `${PEDIDO}/invoices`,
    `${PEDIDO}/outra-pasta/44444444-4444-4444-8444-444444444444.pdf`,
    `nao-e-uuid/invoices/44444444-4444-4444-8444-444444444444.pdf`,
    `${PEDIDO}/invoices/sem-extensao`,
    `${PEDIDO}/invoices/arquivo.exe`,
    `${USUARIO}/${PEDIDO}/finalidade_estranha/33333333-3333-4333-8333-333333333333.pdf`,
    `${USUARIO}/${PEDIDO}/invoice_pdf/33333333-3333-4333-8333-333333333333.pdf/extra`,
    `${PEDIDO}//44444444-4444-4444-8444-444444444444.pdf`,
  ];
  for (const caminho of invalidos) {
    assertEquals(interpretarCaminho(caminho), null, caminho);
  }
});

Deno.test("interpretarCaminho aceita todas as finalidades de quarentena do ingest", () => {
  for (const finalidade of ["artwork", "artwork_pdf", "invoice_pdf", "invoice_xml", "delivery_proof"]) {
    const caminho = interpretarCaminho(quarentena(finalidade));
    assertEquals(caminho?.tipo, "quarentena", finalidade);
  }
});

Deno.test("objeto mais novo que a idade mínima é preservado", () => {
  const quase = new Date(HOJE.getTime() - IDADE_MINIMA_MS + 60_000).toISOString();
  const decisoes = decidirColeta(
    QUARANTINE_BUCKET,
    [{ name: quarentena(), updated_at: quase, created_at: quase }],
    referencias(),
    HOJE,
  );
  assertEquals(decisoes[0].remover, false);
});

Deno.test("objeto sem data confiável é preservado", () => {
  const decisoes = decidirColeta(
    FINAL_BUCKET,
    [{ name: final(), updated_at: null, created_at: "data-invalida" }],
    referencias([]),
    HOJE,
  );
  assertEquals(decisoes[0].remover, false);
  assertEquals(decisoes[0].idadeHoras, -1);
});

Deno.test("órfão com pedido existente e sem referência é recolhido", () => {
  const decisoes = decidirColeta(QUARANTINE_BUCKET, [objeto(quarentena())], referencias(), HOJE);
  assertEquals(decisoes[0].remover, true);
  assertEquals(decisoes[0].motivo, "referencia_ausente");
});

Deno.test("objeto de pedido inexistente é recolhido", () => {
  const decisoes = decidirColeta(QUARANTINE_BUCKET, [objeto(quarentena())], referencias([], []), HOJE);
  assertEquals(decisoes[0].motivo, "pedido_inexistente");
});

Deno.test("documento citado por tabela é preservado, mesmo antigo", () => {
  const antigo = final();
  const decisoes = decidirColeta(FINAL_BUCKET, [objeto(antigo, 900)], referencias([antigo]), HOJE);
  assertEquals(decisoes[0].remover, false);
});

Deno.test("caminho fora do layout nunca é apagado, só reportado", () => {
  const foraDoLayout = `${PEDIDO}/relatorios/estranho.bin`;
  const decisoes = decidirColeta(FINAL_BUCKET, [objeto(foraDoLayout)], referencias(), HOJE);
  assertEquals(decisoes[0].remover, false);
});

Deno.test("bucket desconhecido não decide nada", () => {
  assertEquals(decidirColeta("outro-bucket", [objeto(quarentena())], referencias(), HOJE), []);
});

Deno.test("coletarOrfaos apaga em lotes e preserva o citado", async () => {
  const referenciado = final();
  const orfaos = Array.from({ length: 5 }, (_, indice) =>
    `${PEDIDO}/delivery/0000000${indice}-0000-4000-8000-000000000000.pdf`
  );
  const objetos = [...orfaos.map((caminho) => objeto(caminho)), objeto(referenciado)];
  const lotes: string[][] = [];
  const resultado = await coletarOrfaos(
    FINAL_BUCKET,
    objetos,
    referencias([referenciado]),
    (_bucket, paths) => {
      lotes.push([...paths]);
      return Promise.resolve({ error: null });
    },
    HOJE,
    2,
  );
  assertEquals(lotes, [orfaos.slice(0, 2), orfaos.slice(2, 4), orfaos.slice(4)]);
  assertEquals(resultado.removidos.length, 5);
  assertEquals(resultado.preservados, [referenciado]);
  assertEquals(resultado.falhas, []);
});

Deno.test("ensaio de interrupção: lote com erro não derruba os outros e nada referenciado é tocado", async () => {
  const referenciado = final();
  const orfaos = Array.from({ length: 4 }, (_, indice) =>
    `${PEDIDO}/invoices/0000000${indice}-0000-4000-8000-000000000000.pdf`
  );
  const apagados: string[] = [];
  let chamada = 0;
  const resultado = await coletarOrfaos(
    FINAL_BUCKET,
    [...orfaos.map((caminho) => objeto(caminho)), objeto(referenciado)],
    referencias([referenciado]),
    (_bucket, paths) => {
      chamada += 1;
      if (chamada === 2) return Promise.resolve({ error: { message: "storage fora do ar" } });
      apagados.push(...paths);
      return Promise.resolve({ error: null });
    },
    HOJE,
    2,
  );
  // Primeiro lote apagado, segundo recusado pelo Storage; o arquivo referenciado
  // nunca entrou no plano e não depende do resultado do Storage.
  assertEquals(apagados, [orfaos[0], orfaos[1]]);
  assertEquals(resultado.removidos.length, 2);
  assertEquals(resultado.falhas.length, 1);
  assertEquals(resultado.falhas[0].erro, "storage fora do ar");
  assertEquals(apagados.includes(referenciado), false);
  assertEquals(resultado.preservados, [referenciado]);
});

Deno.test("rodada repetida é idempotente: o que sumiu do bucket não volta ao plano", async () => {
  const orfao = quarentena();
  const primeira = await coletarOrfaos(
    QUARANTINE_BUCKET,
    [objeto(orfao)],
    referencias(),
    () => Promise.resolve({ error: null }),
    HOJE,
  );
  assertEquals(primeira.removidos, [orfao]);
  const segunda = await coletarOrfaos(
    QUARANTINE_BUCKET,
    [],
    referencias(),
    () => Promise.resolve({ error: null }),
    HOJE,
  );
  assertEquals(segunda.removidos, []);
  assertEquals(segunda.falhas, []);
});
