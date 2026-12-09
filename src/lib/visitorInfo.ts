import { supabase } from '@/integrations/supabase/client';

/**
 * Dados do visitante resolvidos NO SERVIDOR pela edge `get-visitor-info`
 * (IP vem do cabeçalho do proxy, não do cliente; geolocalização via ipwho.is).
 * Substitui as consultas diretas a api.ipify.org e ipapi.co, que a CSP
 * (`connect-src` em vercel.json e public/_headers) não permite.
 */
export interface VisitorInfo {
  ip: string | null;
  city: string | null;
  countryCode: string | null;
}

const CACHE_TTL_MS = 60_000;

let cached: { value: VisitorInfo; expiresAt: number } | null = null;
let inFlight: Promise<VisitorInfo | null> | null = null;

function textOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}

async function requestVisitorInfo(): Promise<VisitorInfo | null> {
  try {
    const { data, error } = await supabase.functions.invoke('get-visitor-info');
    if (error || !data || typeof data !== 'object') return null;
    const body = data as Record<string, unknown>;
    const value: VisitorInfo = {
      ip: textOrNull(body.ip),
      city: textOrNull(body.city),
      countryCode: textOrNull(body.country_code)?.toUpperCase() ?? null,
    };
    if (!value.ip && !value.countryCode) return null;
    cached = { value, expiresAt: Date.now() + CACHE_TTL_MS };
    return value;
  } catch {
    return null;
  }
}

/**
 * Devolve IP/cidade/país do visitante ou `null` quando a edge falha.
 * Cache de 60 s e deduplicação de chamadas simultâneas: a edge tem limite de
 * 30 req/min por IP (PLC-38) e várias telas pedem o mesmo dado ao montar.
 * Falhas não são cacheadas.
 */
export function fetchVisitorInfo(): Promise<VisitorInfo | null> {
  if (cached && cached.expiresAt > Date.now()) return Promise.resolve(cached.value);
  if (!inFlight) {
    inFlight = requestVisitorInfo().finally(() => {
      inFlight = null;
    });
  }
  return inFlight;
}

/** Nome do país em português a partir do código ISO-3166 (ex.: BR → Brasil). */
export function countryNameFromCode(code: string): string {
  try {
    return new Intl.DisplayNames(['pt-BR'], { type: 'region' }).of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

/** Só para testes: limpa o cache de sessão. */
export function resetVisitorInfoCache(): void {
  cached = null;
  inFlight = null;
}
