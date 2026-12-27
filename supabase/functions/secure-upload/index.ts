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


/**
 * EDG-34: enviar o arquivo para análise é o que faltava.
 *
 * A varredura olhava só o hash na base do VirusTotal. Arquivo NOVO (404) e —
 * pior — ambiente SEM chave passavam como limpos e iam direto para o bucket
 * verificado. Peça de arte é sempre arquivo novo, então não havia proteção
 * efetiva nenhuma. Agora o arquivo é submetido: ou entra na fila de análise
 * (com nova checagem pelo cron), ou o upload é recusado. Falha fechada.
 */
export async function submeterParaAnalise(
  vtApiKey: string | null,
  fileBuffer: ArrayBuffer,
  fileName: string,
  mimeType: string,
): Promise<{ analise: { analysis_id: string | null; status: string }; motivo: string }> {
  if (!vtApiKey) {
    return {
      analise: { analysis_id: null, status: "sem_analise" },
      motivo:
        "Scanner de arquivos não configurado (VIRUSTOTAL_API_KEY ausente): upload recusado",
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 20000);
  try {
    const form = new FormData();
    form.append("file", new Blob([fileBuffer], { type: mimeType }), fileName);
    const resposta = await fetch("https://www.virustotal.com/api/v3/files", {
      method: "POST",
      headers: { "x-apikey": vtApiKey },
      body: form,
      signal: controller.signal,
    });
    if (!resposta.ok) {
      const detalhe = (await resposta.text().catch(() => "")).slice(0, 200);
      throw new Error(
        "Falha ao enviar arquivo para análise (Status: " + resposta.status + ") " + detalhe,
      );
    }
    const corpo = await resposta.json() as { data?: { id?: string } };
    return {
      analise: { analysis_id: corpo.data?.id ?? null, status: "na_fila" },
      motivo: "Arquivo enviado para análise do VirusTotal",
    };
  } finally {
    clearTimeout(timeoutId);
  }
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

    let isSuspicious = false;
    let scanDetails: Record<string, unknown> = {
      source: "VirusTotal",
      checked_at: new Date().toISOString(),
    };
    let targetBucket = destinationBucket;
    let targetPrefix = "verified";
    const vtApiKey = Deno.env.get("VIRUSTOTAL_API_KEY");

    // EDG-34: sem chave, não há varredura — e upload sem varredura não passa como
    // verificado (antes ia direto para 'verified' sem uma única checagem).
    if (!vtApiKey) {
      const motivo = "Scanner de arquivos indisponível: upload recusado";
      log.error("security_check_unavailable", { user_id: auth.userId });
      await supabaseAdmin.from("file_scan_logs").insert({
        ...auditData,
        status_code: 403,
        scan_result: { ...scanDetails, error: true, reason: motivo },
      });
      return log.respond(
        new Response(JSON.stringify({ error: "Segurança: " + motivo, request_id: requestId }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }),
      );
    }

    if (vtApiKey) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000);
        const vtRes = await fetch(
          `https://www.virustotal.com/api/v3/files/${hashHex}`,
          {
            headers: { "x-apikey": vtApiKey },
            signal: controller.signal,
          },
        );
        clearTimeout(timeoutId);

        if (vtRes.ok) {
          const vtData = await vtRes.json();
          scanDetails = { ...scanDetails, ...vtData.data.attributes.last_analysis_stats };
          const malicious = (scanDetails.malicious as number | undefined) ?? 0;
          const suspicious = (scanDetails.suspicious as number | undefined) ?? 0;
          if (malicious > 0 || suspicious > 0) {
            isSuspicious = true;
            scanDetails.reason = `Detectado: ${malicious} maliciosos, ${suspicious} suspeitos`;
          } else {
            scanDetails.reason = "Arquivo limpo (base VirusTotal)";
          }
        } else if (vtRes.status === 404) {
          // EDG-34: arquivo novo NÃO é arquivo limpo. Antes ele subia como
          // verificado e nunca era analisado (peça de arte é sempre arquivo novo).
          const { analise } = await submeterParaAnalise(vtApiKey, fileBuffer, file.name, file.type);
          scanDetails.analise_pendente = true;
          scanDetails.analysis_id = analise.analysis_id;
          scanDetails.reason = "Arquivo novo: enviado para análise do VirusTotal";
        } else {
          throw new Error(`Falha na API de segurança (Status: ${vtRes.status})`);
        }
      } catch (err) {
        const errorObj = err as { name?: string; message?: string };
        const reason = errorObj.name === "AbortError"
          ? "Timeout na verificação (10s)"
          : (errorObj.message ?? "Erro desconhecido");
        log.error("security_check_failed", { err, reason, user_id: auth.userId });

        await supabaseAdmin.from("file_scan_logs").insert({
          ...auditData,
          status_code: 403,
          scan_result: { ...scanDetails, error: true, reason: `Bloqueio preventivo: ${reason}` },
        });

        return log.respond(
          new Response(JSON.stringify({ error: `Segurança: ${reason}`, request_id: requestId }), {
            status: 403,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }),
        );
      }
    }

    if (isSuspicious) {
      targetBucket = "quarantine";
      targetPrefix = "suspect";
    }

    const fileName = `${targetPrefix}/${folder}/${Date.now()}-${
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
