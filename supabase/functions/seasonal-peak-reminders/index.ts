/**
 * seasonal-peak-reminders
 *
 * ADM-35 (parte que faltava): o aviso de "pico sazonal" só existia enquanto
 * alguém abria o BI daquele cliente — a regra vivia no hook
 * `useSeasonalPeakNotifications`, disparado pela tela. Quem não abria, nunca era
 * avisado. Aqui a regra roda por cron, para toda a carteira de cada vendedor.
 *
 * Regras (as mesmas da tela, para o aviso não divergir):
 *   - pico = os 3 meses de maior movimento do cliente nos últimos 24 meses;
 *   - pico mais próximo dentro de 7 dias;
 *   - cliente precisa de pelo menos 3 meses de histórico (amostra curta não vira
 *     pico inventado);
 *   - nunca para cliente de demonstração;
 *   - uma notificação por vendedor + cliente + mês de pico (a categoria carrega
 *     a chave, então rodar de novo no mesmo dia não duplica).
 *
 * Só quem enxerga o cliente recebe: o vendedor dono dos orçamentos e quem é
 * admin/manager, exatamente como `get_client_seasonality` autoriza na tela.
 */
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.49.4";
import { getCorsHeaders } from "../_shared/cors.ts";
import { requireInternalService } from "../_shared/internal-service-auth.ts";
import { guardPublicEndpoint, publicEndpointBudgets } from "../_shared/public-endpoint-guard.ts";
import { getOrCreateRequestId } from "../_shared/request-id.ts";
import { createStructuredLogger } from "../_shared/structured-logger.ts";

const WINDOW_MONTHS = 24;
const MIN_MONTHS = 3;
const PEAK_WINDOW_DAYS = 7;
const TOP_PEAKS = 3;
const CATEGORIA = "bi_seasonal_peak";
const STATUSES = ["sent", "viewed", "approved", "converted", "pending_approval"];
const MESES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

export interface LinhaSazonalidade {
  year: number;
  month: number;
  quotes_count: number;
}

/**
 * Mesmo cálculo de `findNextPeak`/`pickTop` do hook: devolve o mês de pico mais
 * próximo e quantos dias faltam, ou `null` quando não há pico elegível.
 */
export function proximoPico(
  linhas: LinhaSazonalidade[],
  hoje: Date = new Date(),
): { month: number; days: number } | null {
  const porMes = new Map<number, number>();
  for (const linha of linhas) {
    const mes = Number(linha?.month);
    const quantidade = Number(linha?.quotes_count) || 0;
    if (!Number.isInteger(mes) || mes < 1 || mes > 12 || quantidade <= 0) continue;
    porMes.set(mes, (porMes.get(mes) ?? 0) + quantidade);
  }
  if (porMes.size < MIN_MONTHS) return null;

  const picos = new Set(
    [...porMes.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, TOP_PEAKS)
      .map(([mes]) => mes),
  );

  const meiaNoite = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  for (let i = 0; i < 12; i++) {
    const candidato = new Date(hoje.getFullYear(), hoje.getMonth() + i, 1);
    const mes = candidato.getMonth() + 1;
    if (!picos.has(mes)) continue;
    const days = Math.max(0, Math.round((candidato.getTime() - meiaNoite.getTime()) / 86_400_000));
    return { month: mes, days };
  }
  return null;
}

export function tituloDoAviso(nomeCliente: string, days: number): string {
  if (days === 0) return `📅 ${nomeCliente} está em pico sazonal hoje`;
  return `📅 ${nomeCliente} entra em pico em ${days} ${days === 1 ? "dia" : "dias"}`;
}

export function categoriaDoAviso(mes: number): string {
  // A categoria repete a chave de deduplicação: o índice único de
  // workspace_notifications (user_id, category) impede repetir no mesmo mês.
  return `${CATEGORIA}:${mes}`;
}

interface Aviso {
  user_id: string;
  title: string;
  message: string;
  type: string;
  category: string;
  action_url: string;
  metadata: Record<string, unknown>;
}

interface Resultado {
  clientes_avaliados: number;
  avisos_criados: number;
  avisos_existentes: number;
  clientes_ignorados: number;
  erros: number;
}

async function clientesComMovimento(supabase: SupabaseClient, desde: string): Promise<string[]> {
  const ids = new Set<string>();
  const pagina = 1000;
  for (let inicio = 0; ; inicio += pagina) {
    const { data, error } = await supabase
      .from("quotes")
      .select("client_id")
      .in("status", STATUSES)
      .not("client_id", "is", null)
      .gte("created_at", desde)
      .range(inicio, inicio + pagina - 1);
    if (error) throw error;
    for (const linha of data ?? []) {
      const id = (linha as { client_id: string | null }).client_id;
      if (id) ids.add(id);
    }
    if (!data || data.length < pagina) break;
  }
  return [...ids];
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: getCorsHeaders(req) });
  const log = createStructuredLogger({
    fn: "seasonal-peak-reminders",
    requestId: getOrCreateRequestId(req),
    req,
  });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...getCorsHeaders(req), "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  if (req.method !== "POST") return json({ error: "metodo_nao_permitido" }, 405);

  // PLC-38: endpoint publico (verify_jwt=false) com teto por IP (check_rate_limit).
  const limitado = await guardPublicEndpoint(req, "seasonal-peak-reminders", publicEndpointBudgets.generic);
  if (limitado) return limitado;

  const denied = await requireInternalService(req);
  if (denied) return denied;

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false } },
    );
    const desde = new Date(Date.now() - WINDOW_MONTHS * 30 * 86_400_000).toISOString();
    const clientes = await clientesComMovimento(supabase, desde);
    const resultado: Resultado = {
      clientes_avaliados: 0,
      avisos_criados: 0,
      avisos_existentes: 0,
      clientes_ignorados: 0,
      erros: 0,
    };

    for (const clientId of clientes) {
      resultado.clientes_avaliados++;
      const { data: sazonalidade, error: erroSazonalidade } = await supabase.rpc("get_client_seasonality_para_lembrete", {
        _client_id: clientId,
        _months: WINDOW_MONTHS,
      });
      if (erroSazonalidade) {
        resultado.erros++;
        continue;
      }
      const pico = proximoPico((sazonalidade ?? []) as LinhaSazonalidade[]);
      if (!pico || pico.days > PEAK_WINDOW_DAYS) {
        resultado.clientes_ignorados++;
        continue;
      }

      const { data: orcamentos, error: erroOrcamentos } = await supabase
        .from("quotes")
        .select("seller_id")
        .eq("client_id", clientId)
        .not("seller_id", "is", null)
        .limit(1);
      if (erroOrcamentos) {
        resultado.erros++;
        continue;
      }
      const vendedores = new Set<string>();
      for (const linha of orcamentos ?? []) {
        const seller = (linha as { seller_id: string | null }).seller_id;
        if (seller) vendedores.add(seller);
      }

      const { data: gestores, error: erroGestores } = await supabase
        .from("user_roles")
        .select("user_id")
        .in("role", ["admin", "manager"]);
      if (erroGestores) {
        resultado.erros++;
        continue;
      }
      for (const linha of gestores ?? []) {
        const id = (linha as { user_id: string | null }).user_id;
        if (id) vendedores.add(id);
      }
      if (vendedores.size === 0) {
        resultado.clientes_ignorados++;
        continue;
      }

      const { data: cliente } = await supabase
        .from("companies")
        .select("name, is_demo")
        .eq("id", clientId)
        .maybeSingle();
      // Cliente de demonstração nunca gera aviso para a equipe real (ADM-35).
      if (!cliente || (cliente as { is_demo?: boolean | null }).is_demo === true) {
        resultado.clientes_ignorados++;
        continue;
      }
      const nome = ((cliente as { name?: string | null }).name ?? "").trim() || "Cliente";
      const mes = pico.month;

      const avisos: Aviso[] = [...vendedores].map((userId) => ({
        user_id: userId,
        title: tituloDoAviso(nome, pico.days),
        message: `${nome} historicamente concentra compras em ${MESES[mes - 1]}. Momento ideal para abordagem.`,
        type: "info",
        category: categoriaDoAviso(mes),
        action_url: `/ferramentas/bi?clientId=${encodeURIComponent(clientId)}`,
        metadata: { clientId, peakMonth: mes, daysToPeak: pico.days, origem: "cron" },
      }));

      const { data: inseridos, error: erroInsercao } = await supabase
        .from("workspace_notifications")
        .upsert(avisos, { onConflict: "user_id,category", ignoreDuplicates: true })
        .select("id");
      if (erroInsercao) {
        resultado.erros++;
        continue;
      }
      const criados = inseridos?.length ?? 0;
      resultado.avisos_criados += criados;
      resultado.avisos_existentes += avisos.length - criados;
    }

    log.info("seasonal_peak_reminders_concluido", { ...resultado });
    return json({ ok: true, ...resultado });
  } catch (error) {
    log.error("seasonal_peak_reminders_falhou", { err: error });
    return json({ error: "falha_no_lembrete_sazonal" }, 500);
  }
});