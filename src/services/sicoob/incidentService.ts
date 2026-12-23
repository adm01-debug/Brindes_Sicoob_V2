import { supabase } from "@/integrations/supabase/client";

export const INCIDENT_CATEGORIES = ["avaria", "falta", "troca", "atraso", "divergencia"] as const;
export type IncidentCategory = (typeof INCIDENT_CATEGORIES)[number];

export const INCIDENT_STATUSES = [
  "aberta",
  "em_analise",
  "aguardando_cooperado",
  "resolvida",
  "recusada",
  "reaberta",
] as const;
export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];

export const INCIDENT_SOLUTIONS = ["reposicao", "coleta", "credito", "reembolso", "sem_acao"] as const;
export type IncidentSolution = (typeof INCIDENT_SOLUTIONS)[number];

export interface SicoobOrderIncident {
  id: string;
  order_id: string;
  order_item_id: string | null;
  protocol: string | null;
  categoria: IncidentCategory;
  status: IncidentStatus;
  descricao: string;
  evidencias: unknown[];
  solucao: IncidentSolution | null;
  solucao_detalhe: string | null;
  aberto_por: string | null;
  resolvido_por: string | null;
  resolvido_em: string | null;
  discordancia_motivo: string | null;
  reaberto_em: string | null;
  created_at: string;
  updated_at: string;
}

export interface SicoobOrderIncidentEvent {
  id: string;
  incident_id: string;
  from_status: string | null;
  to_status: string;
  solucao: string | null;
  note: string | null;
  actor_id: string | null;
  created_at: string;
}

/**
 * Mesma tabela de transicoes de `sicoob_transition_order_incident`. A tela usa
 * isto para nao oferecer botao que o servidor vai recusar; a autoridade
 * continua sendo a funcao no banco.
 */
const TRANSICOES: Record<IncidentStatus, IncidentStatus[]> = {
  aberta: ["em_analise", "recusada"],
  reaberta: ["em_analise", "recusada"],
  em_analise: ["aguardando_cooperado", "resolvida", "recusada"],
  aguardando_cooperado: ["em_analise", "resolvida", "recusada"],
  resolvida: ["reaberta"],
  recusada: ["reaberta"],
};

export function transicoesPermitidas(status: IncidentStatus): IncidentStatus[] {
  return TRANSICOES[status] ?? [];
}

export async function listarOcorrenciasDoPedido(orderId: string): Promise<SicoobOrderIncident[]> {
  const { data, error } = await supabase
    .from("sicoob_order_incidents" as never)
    .select("*")
    .eq("order_id", orderId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as SicoobOrderIncident[];
}

export async function listarEventosDaOcorrencia(incidentId: string): Promise<SicoobOrderIncidentEvent[]> {
  const { data, error } = await supabase
    .from("sicoob_order_incident_events" as never)
    .select("*")
    .eq("incident_id", incidentId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as unknown as SicoobOrderIncidentEvent[];
}

export async function abrirOcorrencia(input: {
  orderId: string;
  categoria: IncidentCategory;
  descricao: string;
  itemId?: string | null;
}): Promise<SicoobOrderIncident> {
  const { data, error } = await supabase.rpc(
    "sicoob_open_order_incident" as never,
    {
      p_order_id: input.orderId,
      p_categoria: input.categoria,
      p_descricao: input.descricao,
      p_item_id: input.itemId ?? null,
    } as never,
  );
  if (error) throw error;
  return data as unknown as SicoobOrderIncident;
}

export async function transicionarOcorrencia(input: {
  incidentId: string;
  toStatus: IncidentStatus;
  solucao?: IncidentSolution | null;
  note?: string | null;
}): Promise<SicoobOrderIncident> {
  const { data, error } = await supabase.rpc(
    "sicoob_transition_order_incident" as never,
    {
      p_incident_id: input.incidentId,
      p_to_status: input.toStatus,
      p_solucao: input.solucao ?? null,
      p_note: input.note ?? null,
    } as never,
  );
  if (error) throw error;
  return data as unknown as SicoobOrderIncident;
}