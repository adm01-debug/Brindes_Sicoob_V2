/**
 * Cliente de leitura do catálogo externo (`doufsxqlfjyuvxuezpln`).
 *
 * O portal local NÃO tem tabela `products` — ela vive no sistema de origem.
 * Credencial resolvida DB-first (`integration_credentials`), com fallback para
 * env, igual ao `external-db-bridge`.
 */
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import { resolveCredential } from "./credentials.ts";
import { castSupabaseClient, type ServiceClient } from "./supabase-client-adapter.ts";
import { createReadOnlyCatalogFetch } from "./external-read-only.ts";

let cached: ServiceClient | null = null;

export function resetCatalogClientCache() {
  cached = null;
}

export async function getReadOnlyCatalogClient(): Promise<ServiceClient | null> {
  if (cached) return cached;
  const [{ value: url }, { value: key }] = await Promise.all([
    resolveCredential("EXTERNAL_PROMOBRIND_URL"),
    resolveCredential("EXTERNAL_PROMOBRIND_SERVICE_ROLE_KEY"),
  ]);
  if (!url || !key) return null;
  cached = castSupabaseClient(
    createClient(url, key, {
      db: { schema: "public" },
      global: {
        fetch: createReadOnlyCatalogFetch(),
        headers: { "x-connection-timeout": "15000" },
      },
    }),
  );
  return cached;
}

/** `sale_price` é o campo canônico de venda; `price` fica como legado. */
export function precoDoCatalogo(p: { sale_price?: number | null; price?: number | null }): number | null {
  const valor = Number(p.sale_price ?? p.price ?? 0);
  return Number.isFinite(valor) && valor > 0 ? valor : null;
}