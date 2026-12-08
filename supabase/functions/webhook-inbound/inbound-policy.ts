/**
 * EDG-56: nucleo de decisao do `webhook-inbound`, extraido do handler para
 * poder ser testado sem subir servidor.
 *
 * O handler chamava `Deno.serve` inline: nao havia como verificar que um POST
 * forjado e recusado, que o evento fora da allowlist vira 422 e que o corpo
 * invalido nao derruba o registro. Esses sao os cenarios P0 do webhook de
 * entrada, e cada um agora tem teste em `webhook-inbound.test.ts`.
 */

export const MAX_PAYLOAD_BYTES = 1_048_576;

/** Slug aceito na URL: 1-100 caracteres, comeca alfanumerico. */
export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9][a-z0-9_-]{0,99}$/i.test(slug);
}

/**
 * Normaliza a assinatura recebida para o formato `sha256=<hex>`.
 * O header pode vir com ou sem o prefixo (provedores variam).
 */
export function normalizeSignature(header: string): string {
  const value = header.trim();
  if (value === "") return "";
  return value.startsWith("sha256=") ? value : `sha256=${value}`;
}

/** Comparacao em tempo constante das assinaturas hex. */
export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export interface EndpointPolicy {
  hmac_secret_ref?: string | null;
  allowed_events?: string[] | null;
}

export interface DecisionInput {
  endpoint: EndpointPolicy;
  /** Segredo resolvido do `hmac_secret_ref` (null quando nao configurado). */
  secret: string | null;
  /** Header de assinatura cru. */
  signatureHeader: string;
  /** HMAC calculado do corpo cru com `secret`, sem o prefixo. */
  expectedHex: string | null;
  eventType: string;
}

export interface Decision {
  signatureValid: boolean;
  eventAllowed: boolean;
  accepted: boolean;
  /** Status HTTP devolvido ao emissor. */
  status: number;
  /** Motivo gravado em `inbound_webhook_events.error`. */
  error: string | null;
}

/**
 * Regra fail-closed: sem segredo nao ha assinatura valida, e sem assinatura
 * valida o evento nao e aceito. Antes o `accepted` dependia so de
 * `signatureValid && eventAllowed`, mas com `signatureValid` iniciando em
 * `false` e o segredo nunca encontrado, todo evento era recusado em silencio
 * (EDG-16). Aqui a decisao fica explicita e tem motivo.
 */
export function decideInbound(input: DecisionInput): Decision {
  const ref = typeof input.endpoint.hmac_secret_ref === "string"
    ? input.endpoint.hmac_secret_ref.trim()
    : "";

  let signatureValid = false;
  if (ref !== "" && input.secret && input.expectedHex) {
    const provided = normalizeSignature(input.signatureHeader);
    signatureValid = provided !== ""
      && timingSafeEqual(`sha256=${input.expectedHex}`, provided);
  }

  const allowed = Array.isArray(input.endpoint.allowed_events) ? input.endpoint.allowed_events : [];
  const eventAllowed = allowed.length === 0 || allowed.includes(input.eventType);
  const accepted = signatureValid && eventAllowed;

  if (!signatureValid) {
    return {
      signatureValid,
      eventAllowed,
      accepted,
      status: 401,
      error: "HMAC inválido ou ausente",
    };
  }
  if (!eventAllowed) {
    return {
      signatureValid,
      eventAllowed,
      accepted,
      status: 422,
      error: "Evento não permitido para este endpoint",
    };
  }
  return { signatureValid, eventAllowed, accepted, status: 200, error: null };
}

/** Corpo nunca derruba o registro: JSON invalido vira `null`. */
export function parsePayloadSafely(rawBody: string): unknown {
  try {
    return JSON.parse(rawBody);
  } catch {
    return null;
  }
}