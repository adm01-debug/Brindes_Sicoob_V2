/** P0 — contratos reais de resiliência dos webhooks e conectores. */
import { describe, expect, it } from "vitest";
import { expectContract, expectInOrder, source } from "./_contracts";

describe("P0 — webhooks resilientes", () => {
  it("bitrix-sync: valida a operação antes de consultar serviços", () => {
    const handler = source("supabase/functions/bitrix-sync/index.ts");

    expectContract(handler, [
      "const BitrixSyncSchema = z.object",
      "BitrixSyncSchema.safeParse(await req.json())",
      "parsed.error.flatten()",
      /status:\s*400/,
    ]);
    expect(handler.indexOf("safeParse(await req.json())")).toBeLessThan(handler.indexOf("switch (action)"));
  });

  it("bitrix-sync: protege o upstream com circuit breaker", () => {
    const handler = source("supabase/functions/bitrix-sync/index.ts");

    expectContract(handler, [
      'fetchWithBreaker("bitrix"',
      "error instanceof CircuitOpenError",
      "circuitOpenResponse(error, corsHeaders)",
    ]);
  });

  it("backoff compartilhado: limita tentativas, usa jitter e respeita orçamento", () => {
    const retry = source("supabase/functions/_shared/retry-backoff.ts");

    expectContract(retry, [
      "const maxAttempts = opts.maxAttempts ?? 3",
      "nextDelayMs(prevDelay, baseMs, capMs)",
      "remainingBudget",
      "attempt === maxAttempts",
    ]);
  });

  it("backoff compartilhado: não repete erros permanentes", () => {
    const retry = source("supabase/functions/_shared/retry-backoff.ts");

    expectContract(retry, [
      "export function isTransientError",
      "if (!transient(err) || attempt === maxAttempts)",
      "throw err",
    ]);
  });

  // quote-sync foi desativada em 28/11/2026 (aceitava chamada anônima e gravava
  // no CRM externo). Enquanto o corpo antigo não sai, no desligamento do
  // Bitrix24, o contrato P0 é o desligamento: nada roda antes do 410.
  it("quote-sync desativada: responde 410 antes de criar client ou chamar n8n", () => {
    const quoteSync = source("supabase/functions/quote-sync/index.ts");

    expectContract(quoteSync, ["const QUOTE_SYNC_DISABLED = true;"]);
    expectInOrder(quoteSync, [
      "Deno.serve(async (req) => {",
      "if (QUOTE_SYNC_DISABLED) {",
      "status: 410",
      "createClient(supabaseUrl, supabaseServiceKey)",
    ]);
  });

  it("quote-sync desativada: o manifesto a trata como stub público de 410", () => {
    const manifest = source("supabase/functions/_shared/edge-authz-manifest.ts");

    expectContract(manifest, ['"quote-sync": { category: "public", rationale: "Função desativada: responde só HTTP 410']);
  });

  it("sync-quote-bitrix: deriva destinos persistidos e protege o webhook", () => {
    const handler = source("supabase/functions/sync-quote-bitrix/index.ts");

    expectContract(handler, [
      "async function resolveBitrixTargets",
      ".from(\"companies\")",
      ".select(\"bitrix_company_id\")",
      'fetchWithBreaker("bitrix", webhookUrl',
      "if (!response.ok)",
      'admin.rpc("record_quote_bitrix_sync"',
    ]);
  });

  it("connection-tester: os diagnósticos não serializam valores de credenciais", () => {
    const tester = source("supabase/functions/connection-tester/index.ts");

    expectContract(tester, [
      /redact|mask|sanitize/i,
      /secret|credential|api.?key/i,
    ]);
    expect(tester).not.toMatch(/JSON\.stringify\([^)]*(?:secretValue|secret_value)\)/);
  });

  it("webhook inbound: rejeita HMAC inválido antes de processar o evento", () => {
    const handler = source("supabase/functions/webhook-inbound/index.ts");
    // A comparação de assinatura vive na política (inbound-policy.ts), extraída
    // para ser testada e reaproveitada; o handler só delega a decisão.
    const policy = source("supabase/functions/webhook-inbound/inbound-policy.ts");

    expectContract(handler, ["decideInbound", "signatureValid", "status: rejectionStatus"]);
    expectInOrder(policy, [
      "timingSafeEqual(`sha256=${input.expectedHex}`, provided)",
      "if (!signatureValid)",
      "status: 401",
    ]);
    expectContract(policy, ["eventAllowed", "signatureValid && eventAllowed"]);
  });

  it("webhooks: aplica limite ao stream de entrada e à resposta externa", () => {
    const inbound = source("supabase/functions/webhook-inbound/index.ts");
    const dispatcher = source("supabase/functions/webhook-dispatcher/index.ts");

    expectContract(inbound, [
      "readLimitedBody(req.body, MAX_PAYLOAD_BYTES)",
      "if (requestBody.truncated)",
    ]);
    expectContract(dispatcher, [
      "readLimitedBody(res.body, MAX_RESPONSE_BODY_BYTES)",
      "responseBody.truncated",
    ]);
  });
});
