// recheck-file-scans (EDG-34): fecha a análise de arquivo enviado ao VirusTotal.
//
// O `secure-upload` envia o arquivo novo e marca `analise_pendente` em
// `file_scan_logs` — antes, ninguém voltava para ver o resultado, então um
// arquivo malicioso enviado como peça nova entrava e nunca era detectado.
// Este worker consulta `/analyses/<id>`, e quando o veredito sai:
//   • limpo      → limpa a marca;
//   • detectado  → move o arquivo para quarentena, marca 451 e limpa a marca;
//   • ainda novo → deixa pendente para a próxima rodada.
// Depois de 24 h a análise expira no VirusTotal e a marca é retirada para não
// varrer para sempre (o arquivo foi enviado; o veredito ficou fora do alcance).
import { createClient } from "npm:@supabase/supabase-js@2.95.0";
import { castSupabaseClient } from "../_shared/supabase-client-adapter.ts";
import { requireInternalService } from "../_shared/internal-service-auth.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { getOrCreateRequestId } from "../_shared/request-id.ts";
import { createStructuredLogger } from "../_shared/structured-logger.ts";

const LOTE = 25;
const IDADE_MAXIMA_MS = 24 * 60 * 60 * 1000;

interface LogPendente {
  id: string;
  bucket: string;
  path: string;
  hash: string;
  created_at: string;
  scan_result: Record<string, unknown> | null;
}

function json(body: unknown, status: number, headers: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

/** Lê o veredito da análise. `null` = ainda não concluiu. */
async function lerVeredito(apiKey: string, analysisId: string): Promise<Record<string, unknown> | null> {
  const resposta = await fetch(`https://www.virustotal.com/api/v3/analyses/${analysisId}`, {
    headers: { "x-apikey": apiKey },
    signal: AbortSignal.timeout(15000),
  });
  if (!resposta.ok) {
    throw new Error(`Falha na API de segurança (Status: ${resposta.status})`);
  }
  const corpo = await resposta.json();
  const atributos = corpo?.data?.attributes;
  if (atributos?.status !== "completed") return null;
  return (atributos?.stats ?? {}) as Record<string, unknown>;
}

export async function processarLote(
  supabaseAdmin: ReturnType<typeof castSupabaseClient>,
  apiKey: string,
): Promise<{ limpos: number; detectados: number; pendentes: number; erros: number }> {
  const resultado = { limpos: 0, detectados: 0, pendentes: 0, erros: 0 };

  const { data: pendentes, error } = await supabaseAdmin
    .from("file_scan_logs")
    .select("id, bucket, path, hash, created_at, scan_result")
    .eq("scan_result->>analise_pendente", "true")
    .order("created_at", { ascending: true })
    .limit(LOTE);
  if (error) throw new Error(`Falha ao listar análises pendentes: ${error.message}`);

  for (const log of (pendentes ?? []) as LogPendente[]) {
    const analysisId = log.scan_result?.analysis_id as string | undefined;
    const expirou = Date.now() - new Date(log.created_at).getTime() > IDADE_MAXIMA_MS;

    if (!analysisId || expirou) {
      // Sem id não há o que consultar; análise vencida não volta mais.
      await supabaseAdmin
        .from("file_scan_logs")
        .update({
          scan_result: { ...(log.scan_result ?? {}), analise_pendente: false, analise_expirada: expirou },
        })
        .eq("id", log.id);
      continue;
    }

    try {
      const stats = await lerVeredito(apiKey, analysisId);
      if (!stats) {
        resultado.pendentes += 1;
        continue;
      }

      const malicious = Number(stats.malicious ?? 0);
      const suspicious = Number(stats.suspicious ?? 0);
      const detectado = malicious > 0 || suspicious > 0;

      if (detectado) {
        const { error: moverErro } = await supabaseAdmin.storage
          .from(log.bucket)
          .move(log.path, `quarantine/${log.path}`);
        if (moverErro) {
          // Não marca como limpo: sem mover, o arquivo continua servível.
          resultado.erros += 1;
          continue;
        }
        resultado.detectados += 1;
      } else {
        resultado.limpos += 1;
      }

      await supabaseAdmin
        .from("file_scan_logs")
        .update({
          status_code: detectado ? 451 : 200,
          scan_result: {
            ...(log.scan_result ?? {}),
            ...stats,
            analise_pendente: false,
            recheck_em: new Date().toISOString(),
            reason: detectado
              ? `Detectado na rechecagem: ${malicious} maliciosos, ${suspicious} suspeitos`
              : "Arquivo limpo (rechecagem VirusTotal)",
          },
        })
        .eq("id", log.id);
    } catch (_err) {
      // Erro de API/timeout não decide nada: continua pendente para a próxima.
      resultado.erros += 1;
    }
  }

  return resultado;
}

Deno.serve(async (req) => {
  const cors = getCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  const requestId = getOrCreateRequestId(req);
  const log = createStructuredLogger({ fn: "recheck-file-scans", requestId, req });

  const authError = await requireInternalService(req);
  if (authError) return log.respond(authError);

  const apiKey = Deno.env.get("VIRUSTOTAL_API_KEY");
  if (!apiKey) {
    log.error("security_check_unavailable", { motivo: "VIRUSTOTAL_API_KEY ausente" });
    return json({ error: "Scanner de arquivos não configurado" }, 503, cors);
  }

  const supabaseAdmin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  try {
    const resultado = await processarLote(castSupabaseClient(supabaseAdmin), apiKey);
    log.info("recheck_file_scans", resultado);
    return json({ ok: true, ...resultado, request_id: requestId }, 200, cors);
  } catch (err) {
    log.error("recheck_file_scans_falhou", { err });
    return json({ error: "Falha na rechecagem de arquivos", request_id: requestId }, 500, cors);
  }
});