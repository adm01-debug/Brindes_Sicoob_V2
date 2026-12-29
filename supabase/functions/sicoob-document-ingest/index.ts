import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { getCorsHeaders, handleCorsPreflightIfNeeded } from '../_shared/cors.ts';
import { withStructuredLogging } from '../_shared/structured-logger.ts';
// Contrato de entrada do FormData: os campos (orderId, purpose, itemId,
// filePath) e a descrição do arquivo (`{ filename, size, type }`) passam por
// schema; os bytes seguem vindo do FormData já lido, devolvido em `form`.
import {
  type ContractFileInfo,
  contractResponseHeaders,
  parseContractFormData,
} from '../_shared/contract-envelope.ts';
import { EDGE_CONTRACT_LEGACY_MESSAGES, EDGE_CONTRACTS } from '../_shared/edge-contracts.ts';
import { z } from '../_shared/zod-validate.ts';
import { DocumentInspectionError, inspectDocumentBytes, sha256Hex, type DocumentPurpose } from './inspection.ts';
import { requireCleanScannerVerdict, ScannerGateError } from './scanner.ts';
import {
  getDocumentCleanupPlan,
  getVerifiedRegistrationState,
  isDefinitiveRpcRejection,
  type RegistrationState,
} from './registration-state.ts';

const QUARANTINE_BUCKET = 'sicoob-document-quarantine';
const FINAL_BUCKET = 'sicoob-order-documents';
const MAX_BYTES: Record<DocumentPurpose, number> = {
  invoice_pdf: 10 * 1024 * 1024,
  invoice_xml: 10 * 1024 * 1024,
  delivery_proof: 5 * 1024 * 1024,
  artwork: 20 * 1024 * 1024,
  artwork_pdf: 20 * 1024 * 1024,
};

function json(
  req: Request,
  body: Record<string, unknown>,
  status = 200,
  headers?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: headers ?? { ...getCorsHeaders(req), 'Content-Type': 'application/json' },
  });
}

interface CorpoDeIngestao {
  orderId: string;
  purpose: DocumentPurpose;
  file: ContractFileInfo;
  /** Na v1 seguem sem forma: cada um tem recusa própria, com outro texto. */
  itemId?: unknown;
  filePath?: unknown;
}

function isPurpose(value: unknown): value is DocumentPurpose {
  return value === 'invoice_pdf' || value === 'invoice_xml' || value === 'delivery_proof'
    || value === 'artwork' || value === 'artwork_pdf';
}

// A arte é a única finalidade que não entra no registro de documentos fiscais:
// ela alimenta as versões do pedido e precisa preservar o caminho escolhido pelo
// cliente. Por isso a extensão vem dele, não da inspeção.
const isArtwork = (purpose: DocumentPurpose) => purpose === 'artwork' || purpose === 'artwork_pdf';

function extensionFromPath(path: string): string {
  const extension = path.split('.').pop()?.toLowerCase() ?? '';
  if (!['pdf', 'png', 'jpg', 'jpeg', 'webp'].includes(extension)) {
    throw new DocumentInspectionError('Formato de arte não permitido.');
  }
  return extension === 'jpeg' ? 'jpg' : extension;
}

async function removeUploadedObject(
  client: { storage: { from: (bucket: string) => { remove: (paths: string[]) => Promise<{ error: unknown }> } } },
  bucket: string,
  path: string,
): Promise<void> {
  try {
    const { error } = await client.storage.from(bucket).remove([path]);
    if (error) console.error(`[sicoob-document-ingest] cleanup_failed bucket=${bucket} path=${path}`);
  } catch {
    console.error(`[sicoob-document-ingest] cleanup_unconfirmed bucket=${bucket} path=${path}`);
  }
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(withStructuredLogging('sicoob-document-ingest', async (req) => {
  const preflight = handleCorsPreflightIfNeeded(req);
  if (preflight) return preflight;
  if (req.method !== 'POST') return json(req, { error: 'Método não permitido.' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const scannerUrl = Deno.env.get('SICOOB_MALWARE_SCANNER_URL');
  const scannerToken = Deno.env.get('SICOOB_MALWARE_SCANNER_TOKEN');
  const authorization = req.headers.get('Authorization');
  if (!supabaseUrl || !anonKey || !serviceKey || !authorization) {
    return json(req, { error: 'Configuração ou autenticação indisponível.' }, 503);
  }
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });
  const adminClient = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const { data: authData, error: authError } = await userClient.auth.getUser();
  if (authError || !authData.user) return json(req, { error: 'Sessão inválida ou expirada.' }, 401);

  let quarantinePath: string | null = null;
  let finalPath: string | null = null;
  let registrationDocumentId: string | null = null;
  let registrationState: RegistrationState = 'not_attempted';
  try {
    // Validação depois da autenticação de propósito: sessão inválida recebe 401
    // (acima) e não aprende a forma do formulário.
    const contrato = await parseContractFormData<CorpoDeIngestao>(
      req,
      z,
      EDGE_CONTRACTS['sicoob-document-ingest'],
      {
        corsHeaders: getCorsHeaders(req),
        legacyMessages: EDGE_CONTRACT_LEGACY_MESSAGES['sicoob-document-ingest'],
      },
    );
    if (!contrato.ok) return contrato.response!;
    const contratoHeaders = contractResponseHeaders(contrato.version, getCorsHeaders(req));
    const form = contrato.form!;
    const orderId = form.get('orderId');
    const purpose = form.get('purpose');
    const file = form.get('file');
    // PLB-18: arte por item. Ausente = arte do pedido inteiro (fluxo anterior).
    const itemId = form.get('itemId');
    if (typeof orderId !== 'string' || !/^[0-9a-f-]{36}$/i.test(orderId) || !isPurpose(purpose) || !(file instanceof File)) {
      return json(req, { error: 'Pedido, finalidade ou arquivo inválido.' }, 400);
    }
    if (itemId !== null && (typeof itemId !== 'string' || !UUID_PATTERN.test(itemId))) {
      return json(req, { error: 'Item do pedido inválido.' }, 400);
    }
    const scopedItemId = typeof itemId === 'string' ? itemId : null;
    if (scopedItemId && !isArtwork(purpose)) {
      return json(req, { error: 'Arte por item só se aplica a arquivos de arte.' }, 400);
    }

    const { data: canManage, error: permissionError } = await userClient.rpc(
      'sicoob_current_actor_can_manage_fulfillment',
      { p_order_id: orderId },
    );
    if (permissionError || canManage !== true) return json(req, { error: 'Sem acesso ao pedido.' }, 403);

    if (scopedItemId) {
      const { data: itemRow, error: itemError } = await adminClient
        .from('sicoob_order_items')
        .select('id')
        .eq('id', scopedItemId)
        .eq('order_id', orderId)
        .maybeSingle();
      if (itemError) throw itemError;
      if (!itemRow) return json(req, { error: 'O item informado não pertence a este pedido.' }, 400);
    }
    if (file.size < 1 || file.size > MAX_BYTES[purpose]) return json(req, { error: 'Arquivo vazio ou acima do limite.' }, 413);

    const bytes = new Uint8Array(await file.arrayBuffer());
    const detected = inspectDocumentBytes(bytes, purpose);
    const sha256 = await sha256Hex(bytes);
    const documentId = crypto.randomUUID();
    registrationDocumentId = documentId;
    const declaredPath = form.get('filePath');
    const extension = isArtwork(purpose) && typeof declaredPath === 'string'
      ? extensionFromPath(declaredPath)
      : detected.extension;
    quarantinePath = `${authData.user.id}/${orderId}/${purpose}/${documentId}.${extension}`;
    const folder = purpose === 'delivery_proof' ? 'delivery' : isArtwork(purpose) ? 'artwork' : 'invoices';
    finalPath = `${orderId}/${folder}/${documentId}.${extension}`;

    const { error: quarantineError } = await adminClient.storage.from(QUARANTINE_BUCKET)
      .upload(quarantinePath, bytes, { contentType: detected.mime, upsert: false });
    if (quarantineError) throw quarantineError;

    const verdict = await requireCleanScannerVerdict({
      bytes,
      mime: detected.mime,
      purpose: purpose === 'artwork_pdf' ? 'invoice_pdf' : purpose,
      sha256,
      url: scannerUrl,
      token: scannerToken,
    });

    const { error: finalUploadError } = await adminClient.storage.from(FINAL_BUCKET)
      .upload(finalPath, bytes, { contentType: detected.mime, upsert: false });
    if (finalUploadError) throw finalUploadError;

    // `sha256` amarra a evidência ao arquivo inspecionado. A RPC
    // register_sicoob_clean_document e a constraint
    // sicoob_document_registry_scan_evidence_sha256_match exigem que este campo
    // seja igual a p_sha256; sem ele o registro falha com 22023 e o upload é
    // desfeito. Publicar esta função ANTES de aplicar a migration.
    const evidence = {
      clean: true,
      engine: verdict.engine,
      signatureVersion: verdict.signatureVersion,
      inspectedAt: new Date().toISOString(),
      sha256,
    };
    const expectedRegistration = {
      id: documentId,
      order_id: orderId,
      purpose,
      uploaded_by: authData.user.id,
      final_path: finalPath,
      quarantine_path: quarantinePath,
      sha256,
      detected_mime: detected.mime,
      byte_size: bytes.length,
    };
    registrationState = 'unknown';
    if (isArtwork(purpose)) {
      const { data: artworkId, error: artworkError } = await adminClient.rpc('create_sicoob_order_artwork_version', {
        p_actor_id: authData.user.id,
        p_order_id: orderId,
        p_file_path: finalPath,
        p_file_sha256: sha256,
        p_identity_snapshot: {
          bucket: FINAL_BUCKET,
          path: finalPath,
          sha256,
          byte_size: bytes.length,
          content_type: detected.mime,
          verified_at: evidence.inspectedAt,
          verifier: 'sicoob-artwork-register',
        },
        // Ausente no fluxo do pedido inteiro: a RPC usa DEFAULT NULL.
        ...(scopedItemId ? { p_item_id: scopedItemId } : {}),
      });
      if (artworkError || !artworkId) throw artworkError ?? new Error('O banco não confirmou o registro da arte.');
      await removeUploadedObject(adminClient, QUARANTINE_BUCKET, quarantinePath);
      return json(req, { documentId: artworkId, path: finalPath, sha256, detectedMime: detected.mime }, 200, contratoHeaders);
    }
    const { data: registeredId, error: registerError } = await adminClient.rpc('register_sicoob_clean_document', {
      p_document_id: documentId,
      p_actor_id: authData.user.id,
      p_order_id: orderId,
      p_purpose: purpose,
      p_quarantine_path: quarantinePath,
      p_final_path: finalPath,
      p_sha256: sha256,
      p_detected_mime: detected.mime,
      p_byte_size: bytes.length,
      p_scanner_name: verdict.engine,
      p_scanner_version: evidence.signatureVersion,
      p_scan_evidence: evidence,
    });
    if (!registerError && registeredId === documentId) {
      registrationState = 'confirmed';
    } else {
      const { data: existingRegistration, error: verificationError } = await adminClient
        .from('sicoob_document_registry')
        .select('id, order_id, purpose, uploaded_by, final_path, quarantine_path, sha256, detected_mime, byte_size, status')
        .eq('id', documentId)
        .maybeSingle();
      if (verificationError) {
        console.error(`[sicoob-document-ingest] registration_verification_failed document_id=${documentId}`);
        throw registerError ?? verificationError;
      }
      if (!existingRegistration) {
        // SQLSTATE presente = rejeição transacional comprovada pelo banco: os
        // objetos ficariam órfãos a cada tentativa, então podem ser removidos.
        if (isDefinitiveRpcRejection(registerError)) {
          registrationState = 'rejected';
          console.error(`[sicoob-document-ingest] registration_rejected document_id=${documentId}`);
          throw registerError;
        }
        // A leitura pode ocorrer antes de uma RPC que perdeu a resposta concluir.
        // Sem prova de rollback, preservar os objetos evita referências quebradas.
        throw registerError ?? new Error('O registro do documento não foi confirmado.');
      }
      registrationState = getVerifiedRegistrationState(existingRegistration, expectedRegistration);
      if (registrationState !== 'confirmed') {
        console.error(`[sicoob-document-ingest] registration_mismatch document_id=${documentId}`);
        throw registerError ?? new Error('O registro persistido diverge do documento enviado.');
      }
    }

    await removeUploadedObject(adminClient, QUARANTINE_BUCKET, quarantinePath);
    return json(req, { documentId, path: finalPath, sha256, detectedMime: detected.mime }, 200, contratoHeaders);
  } catch (error) {
    const cleanupPlan = getDocumentCleanupPlan(registrationState);
    if (registrationState === 'unknown') {
      console.error(`[sicoob-document-ingest] registration_outcome_unknown document_id=${registrationDocumentId ?? 'unavailable'}; objetos preservados para reconciliação`);
    }
    if (cleanupPlan.removeFinal && finalPath) {
      await removeUploadedObject(adminClient, FINAL_BUCKET, finalPath);
    }
    if (cleanupPlan.removeQuarantine && quarantinePath) {
      await removeUploadedObject(adminClient, QUARANTINE_BUCKET, quarantinePath);
    }
    if (error instanceof ScannerGateError) return json(req, { error: error.message }, error.status);
    if (error instanceof DocumentInspectionError) return json(req, { error: error.message }, 422);
    return json(req, { error: 'Não foi possível processar o documento com segurança.' }, 500);
  }
}));
