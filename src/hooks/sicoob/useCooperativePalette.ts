import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { logger } from "@/lib/logger";

/**
 * E408: paleta de tela por SISTEMA de cooperativa.
 *
 * Decisao do dono (04/12/2026): cor em 3 niveis e, por sistema, neutras + verde
 * (Sicoob, Sicredi, Unimed) ou neutras + laranja (Cresol). A cor sai do cadastro
 * (sicoob_centrais.primary_color) e o sistema da coluna `sistema`; neutros, textos
 * e superficies continuam os tokens do design system.
 *
 * O que muda na tela: os tokens de marca (--brand, --brand-hover, --brand-active,
 * --brand-foreground) e os aliases que apontam para ela (--interactive, --ring,
 * --orange*), no elemento raiz. Sem central cadastrada nada e tocado, entao o portal
 * segue exatamente como hoje (turquesa Sicoob).
 */
export type SistemaCooperativa = "sicoob" | "sicredi" | "unimed" | "cresol";

export interface CooperativePalette {
  sistema: SistemaCooperativa;
  corBase: string;
}

interface PaletteRow {
  sistema: string | null;
  cor_base: string | null;
  brand_hsl: string | null;
  brand_hover_hsl: string | null;
  brand_active_hsl: string | null;
  brand_foreground_hsl: string | null;
}

const TOKENS = ["--brand", "--brand-hover", "--brand-active", "--brand-foreground", "--interactive", "--ring", "--orange", "--orange-hover", "--orange-active"] as const;

type Tokens = Partial<Record<(typeof TOKENS)[number], string | null>>;

function applyTokens(tokens: Tokens) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  for (const token of TOKENS) {
    const value = tokens[token];
    if (value) root.style.setProperty(token, value);
    else root.style.removeProperty(token);
  }
}

function tokensFromRow(row: PaletteRow): Tokens {
  const fg = row.brand_foreground_hsl;
  return {
    "--brand": row.brand_hsl,
    "--brand-hover": row.brand_hover_hsl,
    "--brand-active": row.brand_active_hsl,
    "--brand-foreground": fg,
    "--interactive": row.brand_hsl,
    "--ring": row.brand_hsl,
    "--orange": row.brand_hsl,
    "--orange-hover": row.brand_hover_hsl,
    "--orange-active": row.brand_active_hsl,
  };
}

async function fetchCentralId(cooperativaId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from("cooperativas")
    .select("central_id")
    .eq("id", cooperativaId)
    .maybeSingle();
  if (error) throw error;
  return (data as { central_id: string | null } | null)?.central_id ?? null;
}

async function fetchPalette(centralId: string): Promise<{ row: PaletteRow | null; palette: CooperativePalette | null }> {
  const { data, error } = await supabase.rpc("paleta_da_central", { p_central_id: centralId });
  if (error) throw error;
  const row = (Array.isArray(data) ? data[0] : data) as PaletteRow | null;
  if (!row) return { row: null, palette: null };
  return {
    row,
    palette: {
      sistema: (row.sistema as SistemaCooperativa | null) ?? "sicoob",
      corBase: row.cor_base ?? "",
    },
  };
}

export function useCooperativePalette() {
  const { cooperativaId } = useAuth();

  const centralQuery = useQuery({
    queryKey: ["cooperative_central_id", cooperativaId],
    enabled: Boolean(cooperativaId),
    staleTime: 30 * 60 * 1000,
    queryFn: () => fetchCentralId(cooperativaId as string),
  });

  const centralId = centralQuery.data ?? null;

  const query = useQuery({
    queryKey: ["cooperative_palette", centralId],
    enabled: Boolean(centralId),
    staleTime: 10 * 60 * 1000,
    queryFn: () => fetchPalette(centralId as string),
  });

  useEffect(() => {
    if (!query.data?.row) return;
    applyTokens(tokensFromRow(query.data.row));
    return () => applyTokens({});
  }, [query.data]);

  useEffect(() => {
    if (query.error) logger.warn("E408: paleta da cooperativa indisponivel, mantendo a do portal", query.error);
  }, [query.error]);

  return {
    palette: query.data?.palette ?? null,
    isLoading: Boolean(centralId) && query.isLoading,
    error: query.error as Error | null,
  };
}
