/**
 * useCmsConfig — aplica o que o administrador salva em `cms_config`.
 *
 * ADM-26: as abas SEO e Visual do CMS gravavam `seo_global` e
 * `visual_identity` em `cms_config` e **nada** no app lia essas chaves. O
 * marketing editava e nada acontecia.
 *
 * Aqui as duas chaves são lidas de uma vez e viram: meta keywords/og:image
 * padrão (via `PageSEO`), `google_analytics_id` carregado depois do consent
 * (IP anonimizado) e as variáveis CSS de marca (`--primary`,
 * `--accent`, `--radius`, `--font-display`).
 */
import { useEffect, useState, useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface SeoGlobalConfig {
  site_title?: string;
  site_description?: string;
  keywords?: string;
  og_image?: string;
  google_analytics_id?: string;
}

export interface VisualIdentityConfig {
  primary_color?: string;
  accent_color?: string;
  border_radius?: string;
  font_family?: string;
}

export interface CmsConfig {
  seo: SeoGlobalConfig;
  visual: VisualIdentityConfig;
}

const VAZIO: CmsConfig = { seo: {}, visual: {} };
const GA_SCRIPT_ID = "cms-google-analytics";
const CACHE_TTL_MS = 5 * 60_000;

/**
 * Cache de módulo: `PageSEO` é montado em praticamente toda tela, então a
 * mesma leitura não pode virar 32 consultas. Guardar em singleton também
 * mantém `useCmsConfig` independente de `QueryClientProvider` — `PageSEO`
 * precisa funcionar em qualquer árvore (inclusive em teste).
 */
let cache: CmsConfig = VAZIO;
let carregadoEm = 0;
let emVoo: Promise<CmsConfig> | null = null;
const ouvintes = new Set<() => void>();

function publicar(config: CmsConfig) {
  cache = config;
  carregadoEm = Date.now();
  ouvintes.forEach((ouvir) => ouvir());
}

async function buscarConfig(): Promise<CmsConfig> {
  // Leitura pública e não essencial: qualquer falha vira configuração vazia,
  // nunca exceção não tratada nem tela derrubada.
  try {
    const { data, error } = await supabase
      .from("cms_config")
      .select("key, value")
      .in("key", ["seo_global", "visual_identity"]);
    if (error) return VAZIO;
    const porChave = new Map((data ?? []).map((linha) => [linha.key, linha.value]));
    return {
      seo: (porChave.get("seo_global") as SeoGlobalConfig | undefined) ?? {},
      visual: (porChave.get("visual_identity") as VisualIdentityConfig | undefined) ?? {},
    };
  } catch {
    return VAZIO;
  }
}

function garantirConfig(): Promise<CmsConfig> {
  if (Date.now() - carregadoEm < CACHE_TTL_MS) return Promise.resolve(cache);
  emVoo ??= buscarConfig()
    .then((config) => {
      publicar(config);
      return config;
    })
    .finally(() => {
      emVoo = null;
    });
  return emVoo;
}

function assinar(ouvir: () => void) {
  ouvintes.add(ouvir);
  return () => {
    ouvintes.delete(ouvir);
  };
}

/** Descarta o cache — usado depois que o admin salva o CMS. */
export function invalidarCmsConfig() {
  carregadoEm = 0;
  publicar(VAZIO);
}

/** Só aceita valor que o CSS entende: `#rgb`, `#rrggbb`, `hsl(...)`, `oklch(...)`. */
function corSegura(valor: string | undefined): string | null {
  if (!valor) return null;
  const limpo = valor.trim();
  if (/^#[0-9a-f]{3,8}$/i.test(limpo)) return limpo;
  if (/^(hsl|oklch|rgb)a?\([\d\s.,%/-]+\)$/i.test(limpo)) return limpo;
  return null;
}

/** Só aceita um id de medição do GA4 (`G-XXXXXXX`) ou Universal (`UA-...`). */
export function gaIdSeguro(valor: string | undefined): string | null {
  if (!valor) return null;
  const limpo = valor.trim();
  return /^(G-[A-Z0-9]{4,20}|UA-\d{4,12}-\d{1,4})$/i.test(limpo) ? limpo : null;
}


function aplicarVisual(visual: VisualIdentityConfig): () => void {
  const alvo = document.documentElement;
  const aplicados: Array<[string, string]> = [];
  const aplicar = (variavel: string, valor: string | null) => {
    if (!valor) return;
    aplicados.push([variavel, alvo.style.getPropertyValue(variavel)]);
    alvo.style.setProperty(variavel, valor);
  };

  aplicar("--primary", corSegura(visual.primary_color));
  aplicar("--accent", corSegura(visual.accent_color));
  aplicar("--radius", visual.border_radius?.trim() || null);
  aplicar("--font-display", visual.font_family ? `"${visual.font_family.replace(/[";{}]/g, "")}", sans-serif` : null);

  return () => {
    for (const [variavel, anterior] of aplicados) {
      if (anterior) alvo.style.setProperty(variavel, anterior);
      else alvo.style.removeProperty(variavel);
    }
  };
}

function carregarAnalytics(id: string): () => void {
  if (document.getElementById(GA_SCRIPT_ID)) return () => {};

  const script = document.createElement("script");
  script.id = GA_SCRIPT_ID;
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(script);

  (window as unknown as { dataLayer: unknown[] }).dataLayer ??= [];
  (window as unknown as { gtag: (...args: unknown[]) => void }).gtag = (...args: unknown[]) => {
    ((window as unknown as { dataLayer: unknown[] }).dataLayer).push(args);
  };
  (window as unknown as { gtag: (...args: unknown[]) => void }).gtag("js", new Date());
  (window as unknown as { gtag: (...args: unknown[]) => void }).gtag("config", id, { anonymize_ip: true });

  return () => {
    script.remove();
    document.getElementById(GA_SCRIPT_ID)?.remove();
  };
}

export function useCmsConfig() {
  const config = useSyncExternalStore(assinar, () => cache, () => VAZIO);
  const [isLoading, setIsLoading] = useState(() => carregadoEm === 0);

  useEffect(() => {
    let ativo = true;
    garantirConfig().finally(() => {
      if (ativo) setIsLoading(false);
    });
    return () => {
      ativo = false;
    };
  }, []);

  const gaId = gaIdSeguro(config.seo.google_analytics_id);

  useEffect(() => aplicarVisual(config.visual), [config.visual]);

  useEffect(() => {
    if (!gaId) return;
    return carregarAnalytics(gaId);
  }, [gaId]);

  return {
    seo: config.seo,
    visual: config.visual,
    keywords: config.seo.keywords?.trim() || undefined,
    ogImagePadrao: config.seo.og_image?.trim() || undefined,
    isLoading,
  };
}