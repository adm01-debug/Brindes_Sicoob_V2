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

import {
  requireCleanScannerVerdict,
  ScannerGateError,
} from "../sicoob-document-ingest/scanner.ts";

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
    let blockMessage = "Arquivo bloqueado: Malware detectado";
    // A auditoria só diz `scanned: true` quando algum antivírus deu parecer.
    let scanDetails: Record<string, unknown> = {
      source: "nenhum",
      scanned: false,
      reason: "Nenhum scanner configurado: arquivo NÃO analisado",
      checked_at: new Date().toISOString(),
    };
    let targetBucket = destinationBucket;
    let targetPrefix = "verified";
    const vtApiKey = Deno.env.get("VIRUSTOTAL_API_KEY");

    if (vtApiKey) {
      scanDetails.source = "VirusTotal";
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
          scanDetails = {
            ...scanDetails,
            ...vtData.data.attributes.last_analysis_stats,
            scanned: true,
          };
          const malicious = (scanDetails.malicious as number | undefined) ?? 0;
          const suspicious = (scanDetails.suspicious as number | undefined) ?? 0;
          if (malicious > 0 || suspicious > 0) {
            isSuspicious = true;
            scanDetails.reason = `Detectado: ${malicious} maliciosos, ${suspicious} suspeitos`;
          } else {
            scanDetails.reason = "Arquivo limpo (base VirusTotal)";
          }
        } else if (vtRes.status === 404) {
          scanDetails.reason =
            "Hash desconhecido no VirusTotal: arquivo NÃO analisado (upload permitido)";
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

    // EDG-34: o mesmo scanner obrigatório de EDG-28. Com URL, token ou
    // UPLOAD_SCAN_REQUIRED=true, só parecer limpo libera o arquivo.
    const scannerUrl = Deno.env.get("SICOOB_MALWARE_SCANNER_URL");
    const scannerToken = Deno.env.get("SICOOB_MALWARE_SCANNER_TOKEN");
    const scannerRequired = Boolean(scannerUrl || scannerToken) ||
      Deno.env.get("UPLOAD_SCAN_REQUIRED") === "true";

    if (scannerRequired && !isSuspicious) {
      try {
        const verdict = await requireCleanScannerVerdict({
          bytes: new Uint8Array(fileBuffer),
          mime: file.type || "application/octet-stream",
          purpose: "generic_upload",
          sha256: hashHex,
          url: scannerUrl,
          token: scannerToken,
        });
        scanDetails = {
          ...scanDetails,
          source: verdict.engine,
          signatureVersion: verdict.signatureVersion,
          scanned: true,
          reason: "Arquivo limpo (scanner antimalware)",
        };
      } catch (err) {
        if (!(err instanceof ScannerGateError)) throw err;
        scanDetails = { ...scanDetails, source: "scanner", reason: err.message };

        if (err.status === 422) {
          isSuspicious = true;
          scanDetails.scanned = err.rejected;
          blockMessage = `Arquivo bloqueado: ${err.message}`;
        } else {
          log.error("security_check_failed", {
            err,
            reason: err.message,
            user_id: auth.userId,
          });
          await supabaseAdmin.from("file_scan_logs").insert({
            ...auditData,
            status_code: err.status,
            scan_result: { ...scanDetails, scanned: false, error: true },
          });
          return log.respond(
            new Response(JSON.stringify({ error: err.message, request_id: requestId }), {
              status: err.status,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            }),
          );
        }
      }
    }

    if (isSuspicious) {
      targetBucket = "quarantine";
      targetPrefix = "suspect";
    }

    // Em `mockup-art-files` a leitura e a remoção são por pasta de usuário: sem o
    // id no início do caminho quem enviou não abre o próprio arquivo.
    const ownerFolder = targetBucket === "mockup-art-files" ? `${auth.userId}/` : "";
    const fileName = `${ownerFolder}${targetPrefix}/${folder}/${Date.now()}-${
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
          JSON.stringify({ error: blockMessage, request_id: requestId }),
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
