// PLC-36: logger estruturado SSOT, que injeta `request_id` em cada log.
import { withStructuredLogging } from '../_shared/structured-logger.ts';
import { getCorsHeaders } from "../_shared/cors.ts";
import { requireInternalService } from "../_shared/internal-service-auth.ts";
// collections-watcher: cron diário que detecta quedas de preço em itens de coleções
// e gera workspace_notifications (categoria "collections") com dedupe 24h.
import { createClient } from "npm:@supabase/supabase-js@2.95.0";
import { castSupabaseClient } from "../_shared/supabase-client-adapter.ts";
import { getReadOnlyCatalogClient, precoDoCatalogo } from "../_shared/catalog-client.ts";
import { guardPublicEndpoint, publicEndpointBudgets } from "../_shared/public-endpoint-guard.ts";


const DEDUPE_WINDOW_HOURS = 24;
const DROP_THRESHOLD_PCT = 5;

interface ColRow {
  id: string;
  collection_id: string;
  product_id: string;
  price_at_save: number | null;
}

async function alreadyNotified(service: import("../_shared/supabase-client-adapter.ts").CompatibleSupabaseClient, userId: string, key: string) {
  const since = new Date(Date.now() - DEDUPE_WINDOW_HOURS * 3600 * 1000).toISOString();
  const { data } = await service
    .from("workspace_notifications")
    .select("id")
    .eq("user_id", userId)
    .eq("category", "collections")
    .gte("created_at", since)
    .filter("metadata->>incident_key", "eq", key)
    .limit(1);
  return (data ?? []).length > 0;
}

Deno.serve(withStructuredLogging("collections-watcher", async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  // PLC-38: endpoint publico com teto por IP (check_rate_limit).
  const limitado = await guardPublicEndpoint(req, "collections-watcher", publicEndpointBudgets.generic);
  if (limitado) return limitado;
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "metodo_nao_permitido" }), {
      status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  const denied = await requireInternalService(req);
  if (denied) return denied;

  try {
    const service = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // FE-061: mesmo defeito do favorites-watcher -- o filtro por
    // `price_at_save IS NOT NULL` impedia que item sem snapshot fosse lido, logo
    // ele nunca ganhava ponto base e o alerta nunca acontecia. Todos entram; o
    // snapshot ausente é semeado depois que o catálogo é lido.
    const { data: items, error: itemErr } = await service
      .from("collection_items")
      .select("id, collection_id, product_id, price_at_save");
    if (itemErr) throw itemErr;
    const rows = (items ?? []) as ColRow[];

    if (rows.length === 0) {
      return new Response(JSON.stringify({ ok: true, scanned: 0, drops: 0 }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Map collection -> user
    const colIds = [...new Set(rows.map((r) => r.collection_id))];
    const { data: cols } = await service
      .from("collections")
      .select("id, user_id")
      .in("id", colIds);
    const colUserMap = new Map<string, string>();
    (cols ?? []).forEach((c: { id: string; user_id: string }) => colUserMap.set(c.id, c.user_id));

    // Preços vêm do catálogo externo: `products` não existe no banco do portal.
    const productIds = [...new Set(rows.map((r) => r.product_id))];
    const priceMap = new Map<string, { name: string; price: number }>();
    const catalog = await getReadOnlyCatalogClient();
    if (!catalog) {
      console.warn("[collections-watcher] catálogo não configurado — sem preço para comparar");
      return new Response(JSON.stringify({ ok: true, scanned: rows.length, drops: 0, note: "catalogo_nao_configurado" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { data: products, error: prodErr } = await catalog
      .from("products")
      .select("id, name, sale_price, price")
      .in("id", productIds);

    if (prodErr) {
      console.warn("[collections-watcher] falha ao ler catálogo:", prodErr.message);
      return new Response(JSON.stringify({ ok: true, scanned: rows.length, drops: 0, note: "catalogo_indisponivel" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    (products ?? []).forEach((p: { id: string; name: string | null; sale_price?: number | null; price?: number | null }) => {
      const preco = precoDoCatalogo(p);
      if (preco !== null) priceMap.set(p.id, { name: p.name ?? "Produto", price: preco });
    });

    // FE-061: item sem snapshot recebe o preço de hoje como ponto base. Sem isso
    // ficava fora do cálculo para sempre. A referência vale do próximo ciclo em
    // diante -- este ainda não tem com o que comparar.
    let semeados = 0;
    for (const item of rows) {
      if (item.price_at_save) continue;
      const atual = priceMap.get(item.product_id);
      if (!atual) continue;
      const { error: seedErr } = await service
        .from("collection_items")
        .update({ price_at_save: atual.price })
        .eq("id", item.id)
        .is("price_at_save", null);
      if (seedErr) {
        console.warn("[collections-watcher] falha ao semear price_at_save:", seedErr.message);
        continue;
      }
      item.price_at_save = atual.price;
      semeados++;
    }

    const userDrops = new Map<string, Array<{ name: string; pct: number; productId: string; collectionId: string }>>();
    let totalDrops = 0;

    for (const item of rows) {
      const userId = colUserMap.get(item.collection_id);
      if (!userId) continue;
      const current = priceMap.get(item.product_id);
      if (!current || !item.price_at_save) continue;
      const diffPct = ((current.price - item.price_at_save) / item.price_at_save) * 100;
      if (diffPct >= -DROP_THRESHOLD_PCT) continue;
      totalDrops++;
      if (!userDrops.has(userId)) userDrops.set(userId, []);
      userDrops.get(userId)!.push({
        name: current.name,
        pct: Math.abs(diffPct),
        productId: item.product_id,
        collectionId: item.collection_id,
      });
    }

    let notified = 0;
    for (const [userId, drops] of userDrops.entries()) {
      const dayKey = new Date().toISOString().slice(0, 10);
      const incidentKey = `collections_drop:${dayKey}`;
      if (await alreadyNotified(castSupabaseClient(service), userId, incidentKey)) continue;

      const top = drops.sort((a, b) => b.pct - a.pct).slice(0, 3);
      const message = drops.length === 1
        ? `${top[0].name} caiu ${top[0].pct.toFixed(0)}% desde que você adicionou à coleção.`
        : `${drops.length} produtos em coleções com queda de preço. Maior: ${top[0].name} (−${top[0].pct.toFixed(0)}%).`;

      await service.from("workspace_notifications").insert({
        user_id: userId,
        title: "💸 Queda de preço nas coleções",
        message,
        type: "success",
        category: "collections",
        action_url: `/colecoes/${top[0].collectionId}`,
        is_read: false,
        metadata: {
          incident_key: incidentKey,
          source: "collections-watcher",
          drops_count: drops.length,
          top_drops: top,
        },
      });
      notified++;
    }

    return new Response(
      JSON.stringify({ ok: true, scanned: rows.length, seeded: semeados, drops: totalDrops, users_notified: notified }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("[collections-watcher]", e);
    return new Response(JSON.stringify({ ok: false, error: "erro_interno" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
}));
