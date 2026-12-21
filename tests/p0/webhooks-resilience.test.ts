/** P0 — contratos reais de resiliência dos webhooks e conectores. */
import { describe, expect, it } from "vitest";
import { expectContract, expectInOrder, source } from "./_contracts";

describe("P0 — webhooks resilientes", () => {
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

  // 21/12/2026: o Bitrix24 saiu do banco e do runtime (PLC-42). O contrato P0
  // agora é o CRM nativo escrever o negócio sem depender de serviço externo.
  it("CRM nativo: sync_quote_to_crm escreve o negócio local, sem chamada externa", () => {
    const migration = source(
      "supabase/migrations/20261221120000_plc42_crm_nativo_substitui_bitrix24.sql",
    );

    expectContract(migration, [
      "CREATE OR REPLACE FUNCTION public.sync_quote_to_crm(p_quote_id uuid)",
      "INSERT INTO public.crm_deals AS d (",
      "ON CONFLICT (quote_id) DO UPDATE SET",
      "'channel', 'crm_nativo'",
      "GRANT EXECUTE ON FUNCTION public.sync_quote_to_crm(uuid) TO authenticated, service_role",
    ]);
    expect(migration).not.toMatch(/net\.(http_post|http_get)|extensions\.http/i);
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
