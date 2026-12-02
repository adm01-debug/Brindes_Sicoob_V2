import { assertEquals, assertStringIncludes } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { decidirAssinatura, validateWebhookDispatchModes } from "./webhook-dispatcher-contract.ts";

Deno.test("webhook sem secret_ref nao exige assinatura e entrega", () => {
  for (const ref of [null, undefined, "", "   "]) {
    const d = decidirAssinatura(ref, null);
    assertEquals(d.exigeAssinatura, false);
    assertEquals(d.segredo, null);
    assertEquals(d.erro, null);
  }
});

Deno.test("webhook com secret_ref e segredo resolvido assina", () => {
  const d = decidirAssinatura("WEBHOOK_PEDIDOS", "s3gr3d0");
  assertEquals(d.exigeAssinatura, true);
  assertEquals(d.segredo, "s3gr3d0");
  assertEquals(d.erro, null);
});

Deno.test("webhook com secret_ref e sem segredo NAO entrega", () => {
  for (const valor of [null, undefined, ""]) {
    const d = decidirAssinatura("WEBHOOK_PEDIDOS", valor);
    assertEquals(d.exigeAssinatura, true);
    assertEquals(d.segredo, null, "sem segredo nao pode haver HMAC");
    assertEquals(typeof d.erro, "string");
    assertStringIncludes(d.erro ?? "", "WEBHOOK_PEDIDOS");
    assertStringIncludes(d.erro ?? "", "sem assinatura");
  }
});

Deno.test("secret_ref com espaco em volta nao vira webhook sem assinatura", () => {
  const d = decidirAssinatura("  WEBHOOK_PEDIDOS  ", null);
  assertEquals(d.exigeAssinatura, true);
  assertEquals(d.erro !== null, true);
});

Deno.test("os modos de despacho seguem exclusivos", () => {
  assertEquals(validateWebhookDispatchModes({}), null);
  assertEquals(
    validateWebhookDispatchModes({ target_webhook_id: "a" }),
    "target_webhook_id e retry_after_attempt devem ser informados juntos",
  );
  assertEquals(
    validateWebhookDispatchModes({ test_mode: true, replay_delivery_id: "b" }),
    "Retry, teste e replay são modos exclusivos",
  );
});
