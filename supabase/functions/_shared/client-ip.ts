// supabase/functions/_shared/client-ip.ts
//
// Ordem única de leitura do IP do chamador para TODA decisão de segurança
// (rate limit, bloqueio, allowlist de login, trilha de auditoria).
//
// `cf-connecting-ip` -> `x-real-ip` -> primeiro valor de `x-forwarded-for`:
// os dois primeiros são escritos pela borda (Cloudflare/proxy do Supabase) e o
// cliente não consegue sobrepor; `x-forwarded-for` é só uma lista que o próprio
// cliente pode iniciar, então ele fica por último — lido antes, o atacante
// escolhe a identidade usada no teto, no bloqueio e no registro forense.

/** IP do chamador pela ordem segura, ou `null` quando nenhum cabeçalho confiável veio. */
export function findClientIp(req: Request): string | null {
  const direct = req.headers.get("cf-connecting-ip")?.trim()
    || req.headers.get("x-real-ip")?.trim();
  if (direct) return direct;
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || null;
}

/** Mesma ordem de `findClientIp`, com `"unknown"` no lugar do nulo. */
export function getClientIp(req: Request): string {
  return findClientIp(req) ?? "unknown";
}
