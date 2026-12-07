/**
 * EDG-14 — segredos cadastráveis na tela de conexões que nenhuma função lia.
 *
 * `resolveBitrixWebhookBase` faz as três partes do Bitrix (`BITRIX24_DOMAIN`,
 * `BITRIX24_USER_ID`, `BITRIX24_TOKEN`) virarem a mesma base REST que a
 * "Webhook URL completa" produzia. Sem isso, quem preenchia as três partes
 * acreditava no Bitrix configurado e nenhuma chamada `crm.*` saía.
 */

import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  invalidateCredentialCache,
  resolveBitrixWebhookBase,
} from "../_shared/credentials.ts";

/** Mock mínimo de SupabaseClient — apenas o caminho usado por `resolveCredential`. */
function mockServiceClient(table: Record<string, string | null>) {
  // deno-lint-ignore no-explicit-any
  const builder: any = {
    _name: null as string | null,
    select() { return builder; },
    eq(_col: string, val: string) { builder._name = val; return builder; },
    async maybeSingle() {
      const v = table[builder._name ?? ""] ?? null;
      return v
        ? { data: { secret_value: v }, error: null }
        : { data: null, error: null };
    },
  };
  // deno-lint-ignore no-explicit-any
  return { from: (_t: string) => builder } as any;
}

const PARTES = ["BITRIX24_WEBHOOK_URL", "BITRIX24_DOMAIN", "BITRIX24_USER_ID", "BITRIX24_TOKEN"];

function limparEnv() {
  for (const nome of PARTES) Deno.env.delete(nome);
}

Deno.test("resolveBitrixWebhookBase: webhook completo vence e perde a barra final", async () => {
  limparEnv();
  invalidateCredentialCache();

  const client = mockServiceClient({
    BITRIX24_WEBHOOK_URL: "https://acme.bitrix24.com.br/rest/1/abc123/",
    BITRIX24_DOMAIN: "outro.bitrix24.com.br",
    BITRIX24_USER_ID: "9",
    BITRIX24_TOKEN: "zzzzzzzzzz",
  });

  const base = await resolveBitrixWebhookBase(client);

  assertEquals(base, "https://acme.bitrix24.com.br/rest/1/abc123");
});

Deno.test("resolveBitrixWebhookBase: dominio + user id + token montam a mesma base", async () => {
  limparEnv();
  invalidateCredentialCache();

  const client = mockServiceClient({
    BITRIX24_DOMAIN: "acme.bitrix24.com.br",
    BITRIX24_USER_ID: "12",
    BITRIX24_TOKEN: "tokem12345",
  });

  const base = await resolveBitrixWebhookBase(client);

  assertEquals(base, "https://acme.bitrix24.com.br/rest/12/tokem12345");
});

Deno.test("resolveBitrixWebhookBase: aceita dominio colado com https:// e barra", async () => {
  limparEnv();
  invalidateCredentialCache();

  const client = mockServiceClient({
    BITRIX24_DOMAIN: "https://acme.bitrix24.com.br/",
    BITRIX24_USER_ID: "1",
    BITRIX24_TOKEN: "tokem12345",
  });

  assertEquals(await resolveBitrixWebhookBase(client), "https://acme.bitrix24.com.br/rest/1/tokem12345");
});

Deno.test("resolveBitrixWebhookBase: partes incompletas não inventam URL", async () => {
  limparEnv();
  invalidateCredentialCache();

  const clienteSemToken = mockServiceClient({
    BITRIX24_DOMAIN: "acme.bitrix24.com.br",
    BITRIX24_USER_ID: "1",
  });
  assertEquals(await resolveBitrixWebhookBase(clienteSemToken), null);

  invalidateCredentialCache();
  assertEquals(await resolveBitrixWebhookBase(mockServiceClient({})), null);
});
