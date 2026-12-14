import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { escapeHtml, parseNewsletterPayload, renderNewsletterHtml } from "./newsletter-mail.ts";

Deno.test("parse: recusa assunto curto", () => {
  const result = parseNewsletterPayload({ subject: "oi", message: "mensagem suficientemente longa" });
  assertEquals(result.ok, false);
});

Deno.test("parse: recusa mensagem curta", () => {
  const result = parseNewsletterPayload({ subject: "Novidades do mes", message: "curta" });
  assertEquals(result.ok, false);
});

Deno.test("parse: limita o lote ao teto", () => {
  const result = parseNewsletterPayload({
    subject: "Novidades do mes",
    message: "Uma mensagem com tamanho suficiente.",
    batchSize: 9999,
  });
  assertEquals(result.ok, true);
  if (result.ok) assertEquals(result.value.batchSize, 200);
});

Deno.test("parse: lote invalido cai no default", () => {
  const result = parseNewsletterPayload({
    subject: "Novidades do mes",
    message: "Uma mensagem com tamanho suficiente.",
    batchSize: "abc",
  });
  assertEquals(result.ok, true);
  if (result.ok) assertEquals(result.value.batchSize, 100);
});

Deno.test("parse: includeInactive so vale com true literal", () => {
  const result = parseNewsletterPayload({
    subject: "Novidades do mes",
    message: "Uma mensagem com tamanho suficiente.",
    includeInactive: "true",
  });
  assertEquals(result.ok, true);
  if (result.ok) assertEquals(result.value.includeInactive, false);
});

Deno.test("escapeHtml neutraliza markup", () => {
  assertEquals(escapeHtml('<script>"x"</script>'), "&lt;script&gt;&quot;x&quot;&lt;/script&gt;");
});

Deno.test("render nao injeta markup do assunto nem da mensagem", () => {
  const html = renderNewsletterHtml({ subject: "<b>Promo</b>", message: "<img src=x onerror=alert(1)>" });
  assertEquals(html.includes("<img"), false);
  assertEquals(html.includes("&lt;img"), true);
});
