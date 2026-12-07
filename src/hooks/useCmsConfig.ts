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
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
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
  const query = useQuery<CmsConfig>({
    queryKey: ["cms-config"],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("cms_config")
        .select("key, value")
        .in("key", ["seo_global", "visual_identity"]);
      // Leitura pública e não essencial: falha aqui não pode derrubar a tela.
      if (error) return VAZIO;
      const porChave = new Map((data ?? []).map((linha) => [linha.key, linha.value]));
      return {
        seo: (porChave.get("seo_global") as SeoGlobalConfig | undefined) ?? {},
        visual: (porChave.get("visual_identity") as VisualIdentityConfig | undefined) ?? {},
      };
    },
  });

  const config = query.data ?? VAZIO;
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
    isLoading: query.isLoading,
  };
}