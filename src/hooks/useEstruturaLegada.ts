/**
 * useEstruturaLegada — reconciliação somente leitura entre as tabelas legadas
 * (`singulares`, `pa_singularidades`, `pontos_atendimento`) e o modelo vivo
 * (`sicoob_centrais` -> `cooperativas` -> `postos_atendimento`).
 * A RPC `reconciliar_estrutura_legada` só lê; nada aqui grava nem apaga dado.
 */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

export type TabelaLegada = "singulares" | "pa_singularidades" | "pontos_atendimento";

export const SITUACAO_LABELS: Record<string, string> = {
  codigo_ausente: "Sem código",
  sem_equivalente: "Sem equivalente no modelo atual",
  singular_sem_equivalente: "Singular do posto sem equivalente",
  nome_diferente: "Mesmo código, nome diferente",
  central_diferente: "Mesmo código, central diferente",
};

export interface TabelaLegadaResumo {
  tabela: TabelaLegada;
  substituta: string;
  linhas: number;
  dependentes_fk: number;
  dependentes_views: number;
  vazia_sem_dependentes: boolean;
}

export interface DivergenciaLegada {
  tabela: TabelaLegada;
  id: string;
  nome: string | null;
  codigo: string | null;
  situacao: string;
}

export interface EstruturaLegada {
  gerado_em: string;
  modelo_atual: { centrais: number; cooperativas: number; postos: number };
  tabelas: TabelaLegadaResumo[];
  divergencias_total: number;
  divergencias: DivergenciaLegada[];
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/** Valida o JSON da RPC; formato inesperado vira erro visível na tela, nunca número inventado. */
export function parseEstruturaLegada(raw: Json | null): EstruturaLegada {
  if (!isObject(raw) || !isObject(raw.modelo_atual) || !Array.isArray(raw.tabelas) || !Array.isArray(raw.divergencias)) {
    throw new Error("Resposta inesperada da reconciliação da estrutura legada.");
  }
  const modelo = raw.modelo_atual;
  return {
    gerado_em: typeof raw.gerado_em === "string" ? raw.gerado_em : "",
    modelo_atual: { centrais: num(modelo.centrais), cooperativas: num(modelo.cooperativas), postos: num(modelo.postos) },
    tabelas: (raw.tabelas as unknown[]).filter(isObject).map((t) => ({
      tabela: String(t.tabela) as TabelaLegada,
      substituta: String(t.substituta ?? ""),
      linhas: num(t.linhas),
      dependentes_fk: num(t.dependentes_fk),
      dependentes_views: num(t.dependentes_views),
      vazia_sem_dependentes: t.vazia_sem_dependentes === true,
    })),
    divergencias_total: num(raw.divergencias_total),
    divergencias: (raw.divergencias as unknown[]).filter(isObject).map((d) => ({
      tabela: String(d.tabela) as TabelaLegada,
      id: String(d.id ?? ""),
      nome: typeof d.nome === "string" ? d.nome : null,
      codigo: typeof d.codigo === "string" ? d.codigo : null,
      situacao: String(d.situacao ?? ""),
    })),
  };
}

export function useEstruturaLegada() {
  return useQuery({
    queryKey: ["estrutura-legada"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("reconciliar_estrutura_legada");
      if (error) throw error;
      return parseEstruturaLegada(data);
    },
  });
}
