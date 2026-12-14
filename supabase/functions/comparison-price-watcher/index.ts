// PLC-36: logger estruturado SSOT, que injeta `request_id` em cada log.
import { withStructuredLogging } from '../_shared/structured-logger.ts';
import { getCorsHeaders } from "../_shared/cors.ts";
import { requireInternalService } from "../_shared/internal-service-auth.ts";
/**
 * comparison-price-watcher (C6 #7) — Cron diário.
 *
 * 1. Alimenta `price_history` com o preço de venda atual lido do catálogo
 *    externo (o portal não tem tabela `products`): é o que faz a série de
 *    preço e o comparador terem dado real.
 * 2. Cruza `user_comparisons` com `price_history`; queda > 5% em 7d vira
 *    notificação em `workspace_notifications`.
 */
import { createClient } from "npm:@supabase/supabase-js@2.45.0";
import { getReadOnlyCatalogClient, precoDoCatalogo } from "../_shared/catalog-client.ts";
import {
  CATEGORIA,
  agregarQuedasPorUsuario,
  incidentKeyDoDia,
  jaNotificado,
  montarNotificacao,
} from "../_shared/comparison-price-watcher-contract.ts";
import { guardPublicEndpoint, publicEndpointBudgets } from "../_shared/public-endpoint-guard.ts";

const THRESHOLD_PCT = 5;
const LOOKBACK_DAYS = 7;
Deno.serve(withStructuredLogging("comparison-price-watcher", async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response(null, { headers: getCorsHeaders(req) });

  // PLC-38: endpoint publico com teto por IP (check_rate_limit).
  const limitado = await guardPublicEndpoint(req, "comparison-price-watcher", publicEndpointBudgets.generic);
  if (limitado) return limitado;
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "metodo_nao_permitido" }), {
      status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  const denied = await requireInternalService(req);
  if (denied) return denied;

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  const stats = { comparisons: 0, products: 0, snapshots: 0, drops: 0, notifications: 0, deduplicadas: 0, errors: 0 };

  try {
    const { data: comparisons, error: cmpErr } = await supabase
      .from("user_comparisons")
      .select("id, user_id, items")
      .order("updated_at", { ascending: false })
      .limit(500);

    if (cmpErr) throw cmpErr;
    stats.comparisons = comparisons?.length ?? 0;

    const since = new Date(Date.now() - LOOKBACK_DAYS * 24 * 3600 * 1000).toISOString();
    const productSet = new Set<string>();
    const userByProduct = new Map<string, Set<string>>();

    for (const c of comparisons ?? []) {
      const items = (c.items as any[]) ?? [];
      for (const it of items) {
        const pid = it?.productId;
        if (!pid) continue;
        productSet.add(pid);
        if (!userByProduct.has(pid)) userByProduct.set(pid, new Set());
        userByProduct.get(pid)!.add(c.user_id);
      }
    }
    stats.products = productSet.size;

    // 1. Alimenta a série de preço com o valor de hoje. Um ponto por produto
    // por dia: rodar o cron duas vezes não duplica a série.
    const catalog = await getReadOnlyCatalogClient();
    if (catalog && productSet.size > 0) {
      const { data: catalogProducts, error: catErr } = await catalog
        .from("products")
        .select("id, sale_price, price")
        .in("id", Array.from(productSet));

      if (catErr) {
        console.warn("[comparison-price-watcher] falha ao ler catálogo:", catErr.message);
      } else {
        const inicioDoDia = new Date();
        inicioDoDia.setUTCHours(0, 0, 0, 0);
        const { data: jaGravados } = await supabase
          .from("price_history")
          .select("product_id")
          .in("product_id", Array.from(productSet))
          .gte("recorded_at", inicioDoDia.toISOString());
        const comPontoHoje = new Set((jaGravados ?? []).map((r: { product_id: string }) => r.product_id));

        const novos = (catalogProducts ?? [])
          .map((p: { id: string; sale_price?: number | null; price?: number | null }) => ({
            product_id: p.id,
            price: precoDoCatalogo(p),
          }))
          .filter((p: { product_id: string; price: number | null }) =>
            p.price !== null && !comPontoHoje.has(p.product_id));

        if (novos.length > 0) {
          const { error: histInsertErr } = await supabase.from("price_history").insert(novos);
          if (histInsertErr) console.warn("[comparison-price-watcher] falha ao gravar price_history:", histInsertErr.message);
          else stats.snapshots = novos.length;
        }
      }
    }

    if (productSet.size === 0) {
      return new Response(JSON.stringify({ ok: true, stats }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Tenta ler price_history; se não existir, encerra graciosamente
    const { data: history, error: histErr } = await supabase
      .from("price_history" as any)
      .select("product_id, price, recorded_at")
      .in("product_id", Array.from(productSet))
      .gte("recorded_at", since)
      .order("recorded_at", { ascending: false });

    if (histErr) {
      return new Response(JSON.stringify({ ok: true, stats, note: "price_history indisponível" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Agrupa por produto: pega mais antigo e mais recente da janela
    const byProduct = new Map<string, { oldest: number; newest: number }>();
    for (const h of (history ?? []) as any[]) {
      const cur = byProduct.get(h.product_id);
      const price = Number(h.price);
      if (!cur) byProduct.set(h.product_id, { oldest: price, newest: price });
      else byProduct.set(h.product_id, { oldest: price, newest: cur.newest });
    }

    // Uma linha por usuário, agregando as quedas — e não uma por produto.
    // Antes daqui saía um insert por (usuário × produto) sem nenhum dedupe:
    // como a janela de avaliação é de LOOKBACK_DAYS, cada execução diária
    // recalculava a MESMA queda e inseria notificação nova, com o trigger de
    // push disparando em cada uma. Três produtos em queda viravam 21 linhas no
    // sino para um único evento. `favorites-watcher` e `collections-watcher` já
    // agregavam e já tinham `alreadyNotified`; esta ficou de fora.
    const comQuedas: Array<{ pid: string; pct: number; usuarios: Iterable<string> }> = [];
    for (const [pid, { oldest, newest }] of byProduct) {
      if (!oldest || !newest) continue;
      const dropPct = ((oldest - newest) / oldest) * 100;
      if (dropPct < THRESHOLD_PCT) continue;
      stats.drops++;
      comQuedas.push({ pid, pct: dropPct, usuarios: userByProduct.get(pid) ?? [] });
    }

    const agora = new Date();
    const incidentKey = incidentKeyDoDia(agora);
    for (const [userId, quedas] of agregarQuedasPorUsuario(comQuedas)) {
      try {
        if (await jaNotificado(supabase as never, userId, incidentKey, agora)) {
          stats.deduplicadas++;
          continue;
        }

        const notificacao = montarNotificacao(quedas, LOOKBACK_DAYS);
        const { error: nErr } = await supabase.from("workspace_notifications" as any).insert({
          user_id: userId,
          type: "price_drop",
          category: CATEGORIA,
          title: notificacao.title,
          message: notificacao.message,
          metadata: {
            incident_key: incidentKey,
            source: "comparison-price-watcher",
            drops: notificacao.maiores.map((d) => ({ product_id: d.pid, drop_pct: d.pct })),
            total_drops: notificacao.totalDrops,
          },
          is_read: false,
        });
        if (!nErr) stats.notifications++;
        else stats.errors++;
      } catch { stats.errors++; }
    }

    return new Response(JSON.stringify({ ok: true, stats }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("[comparison-price-watcher]", e);
    return new Response(JSON.stringify({ ok: false, error: "erro_interno", stats }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
}));
