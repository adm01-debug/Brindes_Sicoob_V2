// supabase/functions/webauthn/index.ts
// --------------------------------------------------------------
// PLC-48 / DOC-13 / FE-161 / ADM-20: servidor do login por passkey.
//
// Antes desta função o login biométrico era s? aparência: useWebAuthn devolvia
// valores fixos, nao existia tabela aplicada em producao e nenhuma rota emitia
// desafio. Aqui ficam as 4 operacoes que o navegador precisa:
//
//   POST { action: "registration-options" }  -> options + guarda o desafio
//   POST { action: "verify-registration", credential }  -> grava a passkey
//   POST { action: "authentication-options" } -> options + guarda o desafio
//   POST { action: "verify-authentication", credential } -> atualiza last_used_at
//
// O desafio fica em public.webauthn_challenges e e consumido uma unica vez,
// dentro da validade de 5 minutos ? sem isso a assinatura nao prova posse de
// nada (replay). RP ID e origem vem de RP_ID / RP_ORIGINS, nunca do cliente.

import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "npm:@simplewebauthn/server@13";
import { authorize } from "../_shared/authorize.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { createStructuredLogger } from "../_shared/structured-logger.ts";
import { getOrCreateRequestId } from "../_shared/request-id.ts";
import {
  contractResponseHeaders,
  parseContractBody,
  type ContractVersion,
} from "../_shared/contract-envelope.ts";
import { EDGE_CONTRACT_LEGACY_MESSAGES, EDGE_CONTRACTS } from "../_shared/edge-contracts.ts";
import { z } from "../_shared/zod-validate.ts";

type ClienteAdmin = Extract<Awaited<ReturnType<typeof authorize>>, { ok: true }>["supabaseAdmin"];

const FN = "webauthn";
const DESAFIO_VALIDADE_MS = 5 * 60 * 1000;

interface CorpoPedido {
  action?: string;
  credential?: Record<string, unknown>;
  deviceName?: string;
  /** Enviado por useWebAuthn.ts:220 e ignorado aqui: o usuario vem do JWT. */
  email?: string;
}

/** Repete a versao negociada do contrato na resposta, sem tocar no corpo. */
function comVersaoDoContrato(resposta: Response, version: ContractVersion): Response {
  return new Response(resposta.body, {
    status: resposta.status,
    headers: contractResponseHeaders(version, Object.fromEntries(resposta.headers.entries())),
  });
}

function responder(
  req: Request,
  body: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...getCorsHeaders(req),
      ...extraHeaders,
      "Content-Type": "application/json",
    },
  });
}

/** RP ID e origens aceitas. Sem env configurado a funcao recusa operar. */
function configRp(): { rpID: string; origins: string[] } | null {
  const rpID = Deno.env.get("RP_ID")?.trim();
  const brutas = Deno.env.get("RP_ORIGINS") ?? Deno.env.get("APP_ORIGIN") ?? "";
  const origins = brutas
    .split(",")
    .map((o) => o.trim().replace(/\/$/, ""))
    .filter(Boolean);
  if (!rpID || origins.length === 0) return null;
  return { rpID, origins };
}

function origemDaRequisicao(req: Request): string | null {
  const origin = req.headers.get("origin");
  if (!origin) return null;
  return origin.replace(/\/$/, "");
}

/** Consome o desafio mais recente daquele tipo. Retorna null se nao houver. */
async function consumirDesafio(
  admin: ClienteAdmin,
  userId: string,
  kind: "registration" | "authentication",
): Promise<string | null> {
  const { data } = await admin
    .from("webauthn_challenges")
    .select("id, challenge")
    .eq("user_id", userId)
    .eq("kind", kind)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return null;
  await admin.from("webauthn_challenges").delete().eq("id", data.id);
  return data.challenge as string;
}

async function guardarDesafio(
  admin: ClienteAdmin,
  userId: string,
  kind: "registration" | "authentication",
  challenge: string,
): Promise<void> {
  await admin
    .from("webauthn_challenges")
    .delete()
    .eq("user_id", userId)
    .eq("kind", kind);
  await admin.from("webauthn_challenges").insert({ user_id: userId, kind, challenge });
}

async function opcoesDeRegistro(
  req: Request,
  admin: ClienteAdmin,
  userId: string,
  email: string | undefined,
  cfg: { rpID: string; origins: string[] },
): Promise<Response> {
  const { data: existentes } = await admin
    .from("user_passkeys")
    .select("credential_id, transports")
    .eq("user_id", userId);

  const options = await generateRegistrationOptions({
    rpName: "Sicoob Brindes",
    rpID: cfg.rpID,
    userID: new TextEncoder().encode(userId),
    userName: email ?? userId,
    userDisplayName: email ?? userId,
    attestationType: "none",
    excludeCredentials: (existentes ?? []).map((p) => ({
      id: p.credential_id as string,
      transports: (p.transports ?? undefined) as never,
    })),
    authenticatorSelection: {
      residentKey: "preferred",
      userVerification: "preferred",
    },
  });

  await guardarDesafio(admin, userId, "registration", options.challenge);
  return responder(req, options);
}

async function verificarRegistro(
  req: Request,
  admin: ClienteAdmin,
  userId: string,
  credential: Record<string, unknown> | undefined,
  deviceName: string | undefined,
  cfg: { rpID: string; origins: string[] },
): Promise<Response> {
  if (!credential) return responder(req, { error: "credential obrigatorio" }, 400);

  const esperado = await consumirDesafio(admin, userId, "registration");
  if (!esperado) {
    return responder(req, { error: "Desafio expirado. Tente novamente." }, 400);
  }

  const origin = origemDaRequisicao(req);
  if (!origin || !cfg.origins.includes(origin)) {
    return responder(req, { error: "Origem nao autorizada" }, 403);
  }

  try {
    const verificacao = await verifyRegistrationResponse({
      response: credential as never,
      expectedChallenge: esperado,
      expectedOrigin: origin,
      expectedRPID: cfg.rpID,
      requireUserVerification: false,
    });

    if (!verificacao.verified || !verificacao.registrationInfo) {
      return responder(req, { error: "Registro nao verificado" }, 400);
    }

    const { credential: cred } = verificacao.registrationInfo;
    const { error } = await admin.from("user_passkeys").insert({
      user_id: userId,
      credential_id: cred.id,
      public_key: btoa(String.fromCharCode(...cred.publicKey)),
      counter: cred.counter ?? 0,
      device_name: deviceName?.slice(0, 120) ?? null,
      transports: (credential.response as { transports?: string[] })?.transports ?? null,
    });

    if (error) {
      const duplicada = error.code === "23505";
      return responder(
        req,
        { error: duplicada ? "Este dispositivo ja esta cadastrado." : "Falha ao gravar passkey" },
        duplicada ? 409 : 500,
      );
    }
    return responder(req, { verified: true });
  } catch (erro) {
    return responder(req, { error: (erro as Error).message || "Falha na verificacao" }, 400);
  }
}

async function opcoesDeLogin(
  req: Request,
  admin: ClienteAdmin,
  userId: string,
  cfg: { rpID: string; origins: string[] },
): Promise<Response> {
  const { data: existentes } = await admin
    .from("user_passkeys")
    .select("credential_id, transports")
    .eq("user_id", userId);

  if (!existentes || existentes.length === 0) {
    return responder(req, { error: "Nenhuma passkey cadastrada" }, 404);
  }

  const options = await generateAuthenticationOptions({
    rpID: cfg.rpID,
    allowCredentials: existentes.map((p) => ({
      id: p.credential_id as string,
      transports: (p.transports ?? undefined) as never,
    })),
    userVerification: "preferred",
  });

  await guardarDesafio(admin, userId, "authentication", options.challenge);
  return responder(req, options);
}

async function verificarLogin(
  req: Request,
  admin: ClienteAdmin,
  userId: string,
  credential: Record<string, unknown> | undefined,
  cfg: { rpID: string; origins: string[] },
): Promise<Response> {
  if (!credential) return responder(req, { error: "credential obrigatorio" }, 400);
  const id = credential.id as string | undefined;
  if (!id) return responder(req, { error: "credential.id obrigatorio" }, 400);

  const esperado = await consumirDesafio(admin, userId, "authentication");
  if (!esperado) {
    return responder(req, { error: "Desafio expirado. Tente novamente." }, 400);
  }

  const origin = origemDaRequisicao(req);
  if (!origin || !cfg.origins.includes(origin)) {
    return responder(req, { error: "Origem nao autorizada" }, 403);
  }

  const { data: passkey } = await admin
    .from("user_passkeys")
    .select("id, public_key, counter")
    .eq("user_id", userId)
    .eq("credential_id", id)
    .maybeSingle();

  if (!passkey) return responder(req, { error: "Passkey nao encontrada" }, 404);

  try {
    const chave = Uint8Array.from(atob(passkey.public_key as string), (c) => c.charCodeAt(0));
    const verificacao = await verifyAuthenticationResponse({
      response: credential as never,
      expectedChallenge: esperado,
      expectedOrigin: origin,
      expectedRPID: cfg.rpID,
      credential: {
        id,
        publicKey: chave,
        counter: Number(passkey.counter ?? 0),
      },
      requireUserVerification: false,
    });

    if (!verificacao.verified) {
      return responder(req, { error: "Assinatura invalida" }, 401);
    }

    await admin
      .from("user_passkeys")
      .update({
        counter: verificacao.authenticationInfo.newCounter,
        last_used_at: new Date().toISOString(),
      })
      .eq("id", passkey.id);

    return responder(req, { verified: true });
  } catch (erro) {
    return responder(req, { error: (erro as Error).message || "Falha na verificacao" }, 401);
  }
}

Deno.serve(async (req) => {
  const requestId = getOrCreateRequestId(req);
  const logger = createStructuredLogger({ fn: FN, requestId, req });
  const corsHeaders = getCorsHeaders(req);

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return responder(req, { error: "Metodo nao permitido" }, 405);
  }

  try {
    const auth = await authorize(req);
    if (!auth.ok) return auth.response;

    const cfg = configRp();
    if (!cfg) {
      logger.error("rp-nao-configurado", { detalhe: "RP_ID/RP_ORIGINS ausentes" });
      return responder(req, { error: "Login por passkey nao configurado" }, 503);
    }

    // Contrato depois do `authorize` e da config de RP, na mesma posicao em que
    // o corpo ja era lido: quem nao tem sessao recebe 401 e nao aprende a forma
    // do contrato.
    const contrato = await parseContractBody<CorpoPedido>(
      req,
      z,
      EDGE_CONTRACTS["webauthn"],
      {
        corsHeaders,
        requestId,
        legacyMessages: EDGE_CONTRACT_LEGACY_MESSAGES["webauthn"],
      },
    );
    if (!contrato.ok) return contrato.response;
    const corpo = contrato.data;
    const { supabaseAdmin, user } = auth;

    switch (corpo.action) {
      case "registration-options":
        return comVersaoDoContrato(
          await opcoesDeRegistro(req, supabaseAdmin, user.id, user.email, cfg),
          contrato.version,
        );
      case "verify-registration":
        return comVersaoDoContrato(
          await verificarRegistro(
            req,
            supabaseAdmin,
            user.id,
            corpo.credential,
            corpo.deviceName,
            cfg,
          ),
          contrato.version,
        );
      case "authentication-options":
        return comVersaoDoContrato(
          await opcoesDeLogin(req, supabaseAdmin, user.id, cfg),
          contrato.version,
        );
      case "verify-authentication":
        return comVersaoDoContrato(
          await verificarLogin(req, supabaseAdmin, user.id, corpo.credential, cfg),
          contrato.version,
        );
      default:
        return responder(req, { error: "action invalida" }, 400);
    }
  } catch (erro) {
    logger.error("falha-webauthn", { erro: (erro as Error).message });
    return responder(req, { error: "Erro interno" }, 500);
  }
});
