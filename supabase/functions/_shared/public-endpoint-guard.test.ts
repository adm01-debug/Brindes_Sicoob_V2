import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { callerIdentifier } from "./public-endpoint-guard.ts";

Deno.test("identifica o chamador pelo IP encaminhado", () => {
  const req = new Request("https://x/webhook-inbound", {
    headers: { "x-forwarded-for": "203.0.113.7, 10.0.0.1" },
  });
  assertEquals(callerIdentifier(req, "webhook-inbound"), "ip:203.0.113.7");
});

Deno.test("cai para x-real-ip quando x-forwarded-for falta", () => {
  const req = new Request("https://x/health-check", { headers: { "x-real-ip": "198.51.100.4" } });
  assertEquals(callerIdentifier(req, "health-check"), "ip:198.51.100.4");
});

Deno.test("sem cabecalho de IP compartilha um unico balde por funcao", () => {
  const req = new Request("https://x/process-queue");
  assertEquals(callerIdentifier(req, "process-queue"), "fn:process-queue");
});