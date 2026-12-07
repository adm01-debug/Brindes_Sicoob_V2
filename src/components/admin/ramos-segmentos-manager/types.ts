import type { RamoAtividade, RamoAtividadeFilho } from "@/types/ramo-atividade";

export interface RamoFormValues {
  nome: string;
  descricao: string;
  icone: string;
  cor: string;
  ordem: string;
  ativo: boolean;
}

export interface SegmentoFormValues {
  nome: string;
  descricao: string;
  icone: string;
  ordem: string;
  ativo: boolean;
}

export interface RamoComSegmentos {
  ramo: RamoAtividade;
  segmentos: RamoAtividadeFilho[];
}

export type PendingDelete =
  | { tipo: "ramo"; id: string; nome: string }
  | { tipo: "segmento"; id: string; nome: string };

export const EMPTY_RAMO_FORM: RamoFormValues = {
  nome: "",
  descricao: "",
  icone: "building-2",
  cor: "#0f172a",
  ordem: "0",
  ativo: true,
};

export const EMPTY_SEGMENTO_FORM: SegmentoFormValues = {
  nome: "",
  descricao: "",
  icone: "",
  ordem: "0",
  ativo: true,
};

export function fromRamo(ramo: RamoAtividade | null): RamoFormValues {
  if (!ramo) return { ...EMPTY_RAMO_FORM };
  return {
    nome: ramo.nome,
    descricao: ramo.descricao ?? "",
    icone: ramo.icone ?? "building-2",
    cor: ramo.cor ?? "#0f172a",
    ordem: String(ramo.ordem ?? 0),
    ativo: ramo.ativo !== false,
  };
}

export function fromSegmento(segmento: RamoAtividadeFilho | null): SegmentoFormValues {
  if (!segmento) return { ...EMPTY_SEGMENTO_FORM };
  return {
    nome: segmento.nome,
    descricao: segmento.descricao ?? "",
    icone: segmento.icone ?? "",
    ordem: String(segmento.ordem ?? 0),
    ativo: segmento.ativo !== false,
  };
}
