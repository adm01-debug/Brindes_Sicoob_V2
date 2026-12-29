import { authenticateRequest, authErrorResponse } from "../_shared/auth.ts";
import { createStructuredLogger } from "../_shared/structured-logger.ts";
import { getOrCreateRequestId } from "../_shared/request-id.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
// Contrato de entrada do FormData: o arquivo é validado pela descrição
// (`{ filename, size, type }`), não pelos bytes — eles seguem vindo do FormData
// já lido, que o contrato devolve em `form`.
import {
  type ContractFileInfo,
  contractResponseHeaders,
  parseContractFormData,
} from "../_shared/contract-envelope.ts";
import { EDGE_CONTRACT_LEGACY_MESSAGES, EDGE_CONTRACTS } from "../_shared/edge-contracts.ts";
import { z } from "../_shared/zod-validate.ts";

function privateStorageReference(bucket: string, path: string): string {
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  return `supabase-storage://${bucket}/${encodedPath}`;
}

// Buckets que aceitam upload verificado. Qualquer outro valor vindo do cliente
// cai em `personalization-images`, para que o formData não escolha destino.
const VERIFIED_UPLOAD_BUCKETS = ["personalization-images", "mockup-art-files"] as const;

interface CorpoDeUploadSeguro {
  file: ContractFileInfo;
  /** Na v1 `folder` e `bucket` seguem sem forma: qualquer valor já passava. */
  folder?: unknown;
  bucket?: unknown;
}

interface ScanLog {
  user_id: string;
  bucket: string;
  path: string;
  hash: string;
  scan_result: Record<string, unknown>;
  status_code: number;
}

type ParecerDoScanner =
  | {
    ok: true;
    scanned: boolean;
    source: string;
    clean?: boolean;
    reason?: string;
    reprovado?: true;
  }
  | { ok: false; response: Response };

/**
 * EDG-34: o upload verificado usa o mesmo scanner obrigatório de EDG-28.
 * Sem scanner configurado o upload segue, mas a auditoria registra `scanned: false`.
 * Scanner configurado pela metade, fora do ar ou sem parecer reconhecível bloqueia: falha fechada.
 */
async function scannerObrigatorio(
  hashHex: string,
  estrito: boolean,
  engineLegado?: string,
): Promise<ParecerDoScanner> {
  const url = Deno.env.get("SICOOB_MALWARE_SCANNER_URL");
  const token = Deno.env.get("SICOOB_MALWARE_SCANNER_TOKEN");
  const exigido = Deno.env.get("UPLOAD_SCAN_REQUIRED") === "true";
  const vtApiKey = Deno.env.get("VIRUSTOTAL_API_KEY");

  if (!url) {
    if (token || exigido) return indisponivel("Scanner de malware configurado pela metade");
    if (!vtApiKey) return { ok: true, scanned: false, source: "nenhum" };
    return consultaVirusTotal(hashHex, vtApiKey);
  }
  if (!token) return indisponivel("Scanner de malware configurado pela metade");

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);
    const resposta = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Document-Purpose": "generic_upload" },
      body: JSON.stringify({ hash: hashHex, token, auth: token }),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    if (!resposta.ok) return indisponivel(`Scanner de malware respondeu ${resposta.status}`);

    const parecer = (await resposta.json().catch(() => null)) as
      | { clean?: unknown; engine?: unknown }
      | null;
    const engine = typeof parecer?.engine === "string" && parecer.engine
      ? parecer.engine
      : (engineLegado ?? "scanner");
    if (!parecer || typeof parecer.clean !== "boolean") {
      // v1 aceitava `clean` sem `engine`: a resposta é reaproveitada, mas o parecer
      // incompleto nunca conta como "analisado".
      const aceitoNaV1 = !estrito && parecer?.clean === true;
      if (!aceitoNaV1) {
        return { ok: true, scanned: false, source: "scanner", clean: false, reason: "Parecer ausente" };
      }
      return {
        ok: true,
        scanned: false,
        source: engine,
        clean: true,
        reason: "Parecer sem nome do scanner",
      };
    }
    if (estrito && !(typeof parecer.engine === "string" && parecer.engine)) {
      return { ok: true, scanned: false, source: "scanner", clean: false, reason: "Parecer sem scanner" };
    }
    return parecer.clean
      ? { ok: true, scanned: true, source: engine, clean: true }
      : { ok: true, scanned: true, source: engine, clean: false, reason: "Reprovado pelo scanner" };
  } catch (err) {
    const motivo = (err as { name?: string }).name === "AbortError"
      ? "Timeout na verificação (10s)"
      : ((err as { message?: string }).message ?? "Erro desconhecido");
    return indisponivel(motivo);
  }
}

function indisponivel(motivo: string): ParecerDoScanner {
  return {
    ok: false,
    response: new Response(JSON.stringify({ error: `Segurança: ${motivo}` }), {
      status: 503,
      headers: { "Content-Type": "application/json" },
    }),
  };
}

async function consultaVirusTotal(hashHex: string, apiKey: string): Promise<ParecerDoScanner> {
  try {
    const resposta = await fetch(`https://www.virustotal.com/api/v3/files/${hashHex}`, {
      headers: { "x-apikey": apiKey },
    });
    if (resposta.status === 404) {
      return {
        ok: true,
        scanned: false,
        source: "VirusTotal",
        clean: true,
        reason: "Arquivo novo no VirusTotal (análise pendente)",
      };
    }
    if (!resposta.ok) return indisponivel(`Falha na API de segurança (Status: ${resposta.status})`);

    const dados = (await resposta.json()) as {
      data?: { attributes?: { last_analysis_stats?: Record<string, number> } };
    };
    const stats = dados.data?.attributes?.last_analysis_stats ?? {};
    const maliciosos = stats.malicious ?? 0;
    const suspeitos = stats.suspicious ?? 0;
    const limpo = maliciosos === 0 && suspeitos === 0;
    return {
      ok: true,
      scanned: true,
      source: "VirusTotal",
      clean: limpo,
      ...(limpo
        ? { reason: "Arquivo limpo (base VirusTotal)" }
        : { reason: `Detectado: ${maliciosos} maliciosos, ${suspeitos} suspeitos` }),
    };
  } catch (err) {
    return indisponivel((err as { message?: string }).message ?? "Erro desconhecido");
  }
}

Deno.serve(async (req) => {
  const requestId = getOrCreateRequestId(req);
  const log = createStructuredLogger({ fn: "secure-upload", requestId, req });
  const corsHeaders = getCorsHeaders(req);

  if (req.method === "OPTIONS") {
    return log.respond(new Response("ok", { headers: corsHeaders }));
  }

  // 1. Autenticação obrigatória — rejeita anônimos antes de qualquer trabalho.
  let auth;
  try {
    auth = await authenticateRequest(req);
  } catch (err) {
    log.warn("auth_failed", { err });
    return log.respond(authErrorResponse(err, corsHeaders));
  }

  const supabaseAdmin = auth.localServiceClient;
  log.info("request_start", { user_id: auth.userId });

  // Variáveis para auditoria persistente mesmo em caso de erro
  let auditData: Partial<ScanLog> = {
    user_id: auth.userId,
    status_code: 500,
    scan_result: { message: "Iniciando processamento" },
  };

  try {
    // Validação depois da autenticação de propósito: quem não está autenticado
    // recebe 401 e não aprende a forma do formulário.
    const contrato = await parseContractFormData<CorpoDeUploadSeguro>(
      req,
      z,
      EDGE_CONTRACTS["secure-upload"],
      {
        corsHeaders,
        requestId,
        legacyMessages: EDGE_CONTRACT_LEGACY_MESSAGES["secure-upload"],
      },
    );
    if (!contrato.ok) return log.respond(contrato.response!);
    const formData = contrato.form!;
    const file = formData.get("file") as File;
    const folder = (formData.get("folder") as string) || "uploads";
    const requestedBucket = formData.get("bucket") as string | null;
    const destinationBucket = VERIFIED_UPLOAD_BUCKETS.includes(
      requestedBucket as (typeof VERIFIED_UPLOAD_BUCKETS)[number],
    )
      ? (requestedBucket as string)
      : "personalization-images";

    if (!file) throw new Error("Arquivo obrigatório");

    const fileBuffer = await file.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest("SHA-256", fileBuffer);
    const hashHex = Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");

    auditData = {
      user_id: auth.userId,
      bucket: destinationBucket,
      path: `verified/${folder}/${file.name}`,
      hash: hashHex,
      status_code: 200,
      scan_result: { message: "Arquivo recebido para análise" },
    };

    // v1 aceitava qualquer valor em `engine`; v2 exige o nome de quem analisou.
    const engineLegado = (formData.get("engine") as string | null) ?? undefined;
    // v2 exige o nome de quem analisou; v1 chegava sem ele.
    const clienteRecente = Boolean(req.headers.get("x-contract-version"));
    const parecer = await scannerObrigatorio(hashHex, clienteRecente, engineLegado);
    if (!parecer.ok) {
      await supabaseAdmin.from("file_scan_logs").insert({
        ...auditData,
        status_code: 503,
        scan_result: { scanned: false, error: true },
      } as ScanLog);
      return log.respond(parecer.response);
    }

    // `clean: false` e parecer incompleto vão para a quarentena; falta de scanner não.
    const isSuspicious = parecer.clean === false || "reprovado" in parecer;
    const scanDetails: Record<string, unknown> = {
      scanned: parecer.scanned,
      source: parecer.source,
      checked_at: new Date().toISOString(),
      ...(parecer.reason ? { reason: parecer.reason } : {}),
    };
    const targetBucket = isSuspicious ? "quarantine" : destinationBucket;
    const prefixoFinal = isSuspicious ? "suspect" : "verified";

    const fileName = `${prefixoFinal}/${isSuspicious ? "" : `${auth.userId}/`}${folder}/${Date.now()}-${
      Math.random().toString(36).substring(7)
    }.${file.name.split(".").pop()}`;
    const { data: uploadData, error: uploadError } = await supabaseAdmin.storage
      .from(targetBucket)
      .upload(fileName, fileBuffer, { contentType: file.type, upsert: false });

    if (uploadError) throw uploadError;

    auditData.path = uploadData.path;
    auditData.bucket = targetBucket;
    auditData.status_code = isSuspicious ? 403 : 200;
    auditData.scan_result = scanDetails;

    await supabaseAdmin.from("file_scan_logs").insert(auditData as ScanLog);

    if (isSuspicious) {
      log.warn("upload_blocked_malware", {
        bucket: targetBucket,
        path: uploadData.path,
        user_id: auth.userId,
      });
      return log.respond(
        new Response(
          JSON.stringify({ error: "Arquivo bloqueado: Malware detectado", request_id: requestId }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        ),
      );
    }

    log.info("upload_ok", {
      bucket: targetBucket,
      path: uploadData.path,
      user_id: auth.userId,
    });

    return log.respond(
      new Response(
        JSON.stringify({
          url: privateStorageReference(targetBucket, uploadData.path),
          bucket: targetBucket,
          path: uploadData.path,
          request_id: requestId,
        }),
        { headers: contractResponseHeaders(contrato.version, corsHeaders), status: 200 },
      ),
    );
  } catch (error) {
    const errorObj = error as { message?: string };
    log.error("upload_failed", { err: error, user_id: auth.userId });
    if (auditData.hash) {
      await supabaseAdmin.from("file_scan_logs").insert({
        ...auditData,
        status_code: 500,
        scan_result: { error: true, message: errorObj.message ?? "Erro desconhecido" },
      });
    }
    return log.respond(
      new Response(
        JSON.stringify({ error: errorObj.message ?? "Erro desconhecido", request_id: requestId }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 },
      ),
    );
  }
});
