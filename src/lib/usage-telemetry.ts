/**
 * Telemetria de uso do produto (`telemetry_logs`).
 * --------------------------------------------------------------
 * Diferente de `telemetry_events`, que guarda sinal técnico (web vitals e
 * erros): aqui ficam ações de negócio — quem criou orçamento, quem recomprou.
 * Nunca interrompe o fluxo do usuário e não grava nada do navegador.
 */
import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/lib/logger';

export const EVENTO_ORCAMENTO_CRIADO = 'orcamento_criado';
export const EVENTO_RECOMPRA = 'recompra_iniciada';

/** Caminho da tela, sem query string — evita gravar filtro com dado de cliente. */
function caminhoAtual(): string | null {
  if (typeof window === 'undefined') return null;
  return window.location.pathname;
}

export async function registrarEventoDeUso(
  eventName: string,
  metadata: Record<string, unknown> = {},
): Promise<void> {
  try {
    const { data } = await supabase.auth.getUser();
    const { error } = await supabase.from('telemetry_logs').insert({
      event_name: eventName,
      user_id: data?.user?.id ?? null,
      page_path: caminhoAtual(),
      metadata: metadata as never,
    });
    if (error) logger.warn('Falha ao registrar evento de uso', { eventName, error });
  } catch (err) {
    logger.warn('Falha ao registrar evento de uso', { eventName, err });
  }
}
