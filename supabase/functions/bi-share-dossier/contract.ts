/**
 * VAR-224: `BI_SHARE_SECRET` chega em qualquer tamanho pela env e o token público
 * assina com HMAC-SHA256. Segredo de 3 caracteres produz assinatura que se adivinha
 * por força bruta — o segredo é a única barreira entre a URL pública e o dossiê do
 * cliente. 16 caracteres = 128 bits, o mínimo do próprio algoritmo.
 */
export const BI_SHARE_SECRET_MIN_LENGTH = 16;

/** A assinatura pública usa exclusivamente um segredo próprio, separado da service role. */
export function resolveBiShareSecret(env: {
  BI_SHARE_SECRET?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
}): string | null {
  const dedicatedSecret = env.BI_SHARE_SECRET?.trim();
  if (!dedicatedSecret || dedicatedSecret.length < BI_SHARE_SECRET_MIN_LENGTH) return null;
  return dedicatedSecret;
}

export function createBiShareUnavailableResponse(headers: Record<string, string>): Response {
  return new Response(JSON.stringify({ error: "Service unavailable" }), {
    status: 503,
    headers: { ...headers, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

/**
 * Comparação de assinaturas em tempo independente do conteúdo (VAR-224): `!==` em
 * string sai no primeiro byte diferente e vaza, por tempo de resposta, quantos
 * caracteres da assinatura esperada o atacante já acertou. Percorre sempre o
 * comprimento do maior valor e acumula a diferença; o comprimento também entra
 * no resultado.
 */
export function constantTimeEqual(a: string, b: string): boolean {
  const max = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < max; i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}
