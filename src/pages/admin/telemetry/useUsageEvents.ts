/**
 * useUsageEvents
 * --------------------------------------------------------------
 * Leitura dos eventos de uso do produto (`telemetry_logs`), gravados por
 * `registrarEventoDeUso`. A policy de SELECT libera admin e dev; demais
 * perfis só veem as próprias linhas.
 */
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export const USAGE_EVENTS_KEY = ['admin', 'usage-events'];

/** Teto de linhas lidas: a contagem por evento é feita sobre esta amostra. */
export const LIMITE_DE_LINHAS = 1000;
const DIAS = 7;

export interface UsageEvent {
  id: string;
  event_name: string;
  page_path: string | null;
  created_at: string;
}

export interface UsageEventCount {
  event_name: string;
  total: number;
}

function inicioDaJanela(): string {
  return new Date(Date.now() - DIAS * 24 * 60 * 60 * 1000).toISOString();
}

async function listarEventos(): Promise<UsageEvent[]> {
  const { data, error } = await supabase
    .from('telemetry_logs')
    .select('id, event_name, page_path, created_at')
    .gte('created_at', inicioDaJanela())
    .order('created_at', { ascending: false })
    .limit(LIMITE_DE_LINHAS);
  if (error) throw error;
  return (data ?? []) as UsageEvent[];
}

export function contarPorEvento(eventos: UsageEvent[]): UsageEventCount[] {
  const totais = new Map<string, number>();
  for (const evento of eventos) {
    totais.set(evento.event_name, (totais.get(evento.event_name) ?? 0) + 1);
  }
  return [...totais.entries()]
    .map(([nome, total]) => ({ event_name: nome, total }))
    .sort((a, b) => b.total - a.total);
}

export function useUsageEvents() {
  const query = useQuery<UsageEvent[]>({
    queryKey: USAGE_EVENTS_KEY,
    queryFn: listarEventos,
    refetchInterval: 60_000,
  });

  const eventos = query.data ?? [];

  return {
    eventos,
    contagens: contarPorEvento(eventos),
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
    dias: DIAS,
    truncado: eventos.length >= LIMITE_DE_LINHAS,
  };
}
