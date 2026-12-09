import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import type { Json } from '@/integrations/supabase/types';

export type ReportFrequency = 'daily' | 'weekly' | 'monthly';
export type ReportType = 'sales' | 'quotes' | 'clients' | 'products' | 'orders';

export interface ScheduledReport {
  id: string;
  user_id: string;
  report_type: ReportType;
  frequency: ReportFrequency;
  email_to: string;
  report_name: string;
  filters: Record<string, Json>;
  is_active: boolean;
  last_sent_at: string | null;
  next_run_at: string;
  created_at: string;
  updated_at: string;
}

export interface CreateReportInput {
  report_type: ReportType;
  frequency: ReportFrequency;
  email_to: string;
  report_name: string;
  filters?: Record<string, Json>;
}

// Mesmo deslocamento fixo do servidor (Brasília não tem mais horário de
// verão desde 2019), para o dia da âncora bater nos dois lados.
const BRASILIA_OFFSET_MS = 3 * 60 * 60 * 1000;

const FREQUENCY_LABELS: Record<ReportFrequency, string> = {
  daily: 'Diário',
  weekly: 'Semanal',
  monthly: 'Mensal',
};

const REPORT_TYPE_LABELS: Record<ReportType, string> = {
  sales: 'Vendas',
  quotes: 'Orçamentos',
  clients: 'Clientes',
  products: 'Produtos',
  orders: 'Pedidos',
};

/** Motivos que o worker grava em `filters.deactivated_reason` ao pausar um agendamento. */
export const DEACTIVATED_REASON_LABELS: Record<string, string> = {
  acesso_revogado: 'seu acesso foi revogado',
  conta_inativa: 'sua conta está inativa',
  email_desatualizado: 'o e-mail do agendamento não confere mais com o do seu perfil',
};

/** Texto do motivo da pausa automática; `null` quando o agendamento não foi pausado pelo worker. */
export function getDeactivatedReason(filters: Record<string, Json> | null | undefined): string | null {
  const reason = filters?.deactivated_reason;
  if (typeof reason !== 'string' || reason === '') return null;
  return DEACTIVATED_REASON_LABELS[reason] ?? 'motivo não identificado';
}

/**
 * Payload do toggle de agendamento. Ao reativar, o destinatário volta a ser o
 * e-mail atual do dono — o worker pula agendamento com `email_to` divergente do
 * perfil, então sem isso o relatório ficaria ativo e mudo. O motivo da pausa
 * automática também sai de `filters`, para não reaparecer numa pausa manual.
 */
export function buildTogglePatch(
  active: boolean,
  currentEmail: string | undefined,
  now: string,
  filters?: Record<string, Json> | null,
): { is_active: boolean; updated_at: string; email_to?: string; filters?: Record<string, Json> } {
  const patch: { is_active: boolean; updated_at: string; email_to?: string; filters?: Record<string, Json> } = {
    is_active: active,
    updated_at: now,
  };
  if (active && currentEmail) patch.email_to = currentEmail;
  if (active && filters && 'deactivated_reason' in filters) {
    const { deactivated_reason: _motivo, ...rest } = filters;
    patch.filters = rest;
  }
  return patch;
}

/** Mensagem para o usuário a partir do código devolvido pela edge `process-scheduled-reports`. */
export function describeSendNowFailure(code: string | null, status: number | null): string {
  switch (code) {
    case 'agendamento_pausado':
      return 'Este agendamento está pausado. Reative-o para enviar.';
    case 'agendamento_nao_encontrado':
      return 'Agendamento não encontrado. Atualize a lista.';
    case 'provedor_email_nao_configurado':
      return 'O envio de e-mail ainda não está configurado. Tente mais tarde.';
    case 'rate_limit_exceeded':
      return 'Muitos envios seguidos. Aguarde alguns minutos para enviar de novo.';
    default:
      return status === 429
        ? 'Muitos envios seguidos. Aguarde alguns minutos para enviar de novo.'
        : 'Não foi possível enviar o relatório agora.';
  }
}

async function readInvokeFailure(error: unknown): Promise<{ code: string | null; status: number | null }> {
  const context = (error as { context?: unknown } | null)?.context;
  if (!(context instanceof Response)) return { code: null, status: null };
  try {
    const body = (await context.json()) as { error?: unknown };
    return { code: typeof body.error === 'string' ? body.error : null, status: context.status };
  } catch {
    return { code: null, status: context.status };
  }
}

async function fetchProfileEmail(userId: string): Promise<string | undefined> {
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('email')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return String(profile?.email ?? '').trim() || undefined;
}

function applyTogglePatch(report: ScheduledReport, patch: ReturnType<typeof buildTogglePatch>): ScheduledReport {
  return {
    ...report,
    is_active: patch.is_active,
    ...(patch.email_to ? { email_to: patch.email_to } : {}),
    ...(patch.filters ? { filters: patch.filters } : {}),
  };
}

export function useScheduledReports() {
  const { user } = useAuth();
  const [reports, setReports] = useState<ScheduledReport[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);

  const fetchReports = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);
    setLoadError(false);
    try {
      const { data, error } = await supabase
        .from('scheduled_reports')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setReports((data || []) as unknown as ScheduledReport[]);
    } catch (err) {
      console.error('Error fetching scheduled reports:', err);
      setLoadError(true);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  const createReport = useCallback(async (input: CreateReportInput): Promise<boolean> => {
    if (!user) {
      toast.error('Usuário não autenticado');
      return false;
    }

    try {
      const nextRun = calculateNextRun(input.frequency);
      const { error } = await supabase
        .from('scheduled_reports')
        .insert({
          user_id: user.id,
          report_type: input.report_type,
          frequency: input.frequency,
          email_to: input.email_to,
          report_name: input.report_name,
          filters: (input.filters || {}) as Json,
          next_run_at: nextRun.toISOString(),
        });

      if (error) throw error;
      toast.success('Relatório agendado criado!', {
        description: `${REPORT_TYPE_LABELS[input.report_type]} — ${FREQUENCY_LABELS[input.frequency]}`,
      });
      await fetchReports();
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao criar relatório';
      toast.error('Erro ao agendar relatório', { description: msg });
      return false;
    }
  }, [user, fetchReports]);

  const toggleActive = useCallback(async (reportId: string, active: boolean) => {
    try {
      // Reativar com `email_to` antigo deixava o relatório ativo mas mudo: o
      // worker compara com o perfil e pula por `email_desatualizado`.
      const currentEmail = active && user ? await fetchProfileEmail(user.id) : undefined;
      const current = reports.find(r => r.id === reportId);
      const patch = buildTogglePatch(active, currentEmail, new Date().toISOString(), current?.filters);

      const { error } = await supabase
        .from('scheduled_reports')
        .update(patch)
        .eq('id', reportId);

      if (error) throw error;
      setReports(prev => prev.map(r => r.id === reportId ? applyTogglePatch(r, patch) : r));
      toast.success(active ? 'Relatório ativado' : 'Relatório pausado');
    } catch {
      toast.error('Erro ao atualizar relatório');
    }
  }, [user, reports]);

  /**
   * "Enviar agora": a edge confere a posse do agendamento pelo JWT e envia o
   * relatório ao e-mail do dono sem mexer no próximo envio agendado.
   */
  const sendNow = useCallback(async (reportId: string): Promise<boolean> => {
    setSendingId(reportId);
    try {
      const { data, error } = await supabase.functions.invoke('process-scheduled-reports', {
        body: { report_id: reportId },
      });
      if (error) {
        const failure = await readInvokeFailure(error);
        toast.error('Relatório não enviado', { description: describeSendNowFailure(failure.code, failure.status) });
        return false;
      }
      const result = data as { status?: string; error?: string } | null;
      if (result?.status === 'sent') {
        toast.success('Relatório enviado', { description: 'Confira a caixa de entrada do e-mail do agendamento.' });
        await fetchReports();
        return true;
      }
      if (result?.status === 'deactivated') {
        // O worker pausou o agendamento: a lista recarrega e mostra o motivo.
        toast.warning('Agendamento pausado', {
          description: getDeactivatedReason({ deactivated_reason: result.error ?? '' }) ?? undefined,
        });
        await fetchReports();
        return false;
      }
      toast.error('Relatório não enviado', { description: describeSendNowFailure(null, null) });
      return false;
    } catch {
      toast.error('Relatório não enviado', { description: describeSendNowFailure(null, null) });
      return false;
    } finally {
      setSendingId(null);
    }
  }, [fetchReports]);

  const deleteReport = useCallback(async (reportId: string) => {
    try {
      const { error } = await supabase
        .from('scheduled_reports')
        .delete()
        .eq('id', reportId);

      if (error) throw error;
      setReports(prev => prev.filter(r => r.id !== reportId));
      toast.success('Relatório excluído');
    } catch {
      toast.error('Erro ao excluir relatório');
    }
  }, []);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  return {
    reports,
    isLoading,
    loadError,
    sendingId,
    createReport,
    toggleActive,
    sendNow,
    deleteReport,
    fetchReports,
    FREQUENCY_LABELS,
    REPORT_TYPE_LABELS,
  };
}

export function calculateNextRun(frequency: ReportFrequency, now: Date = new Date()): Date {
  switch (frequency) {
    case 'daily':
      return new Date(now.getTime() + 24 * 60 * 60 * 1000);
    case 'weekly':
      return new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    case 'monthly': {
      // `setMonth(+1)` em 31/01 cai em 03/03 e pula fevereiro; ancorar no dia
      // 1 e limitar ao último dia do mês destino mantém o agendamento mensal.
      // Dia no calendário de Brasília, não no do navegador: a âncora do
      // agendamento é recalculada no servidor por `getAnchorDay` (UTC-3). Com
      // o dia local um relatório criado às 22h30 em UTC-3 nascia com âncora
      // 28 e passava a rodar dia 27 nas entregas seguintes.
      const brasilia = new Date(now.getTime() - BRASILIA_OFFSET_MS);
      const day = brasilia.getUTCDate();
      // Mês e ano também no calendário de Brasília: o servidor ancora em
      // `brasiliaDay(created_at)`. Com o mês local, em Fernando de Noronha um
      // relatório criado em 15/07 às 00h30 (14/07 em Brasília) estreava em
      // agosto e depois passava a rodar dia 14.
      const monthIndex = brasilia.getUTCFullYear() * 12 + brasilia.getUTCMonth() + 1;
      const ano = Math.floor(monthIndex / 12);
      const mes = monthIndex % 12;
      const lastDay = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
      // Instante montado em UTC com a hora de Brasília e o offset somado de
      // volta: 10/03 21h de Brasília continua sendo 10/03 21h, e não 21h UTC
      // (18h de Brasília), que faria o worker liberar o envio 3h antes.
      // Monta no calendario de Brasilia e so entao converte para o instante UTC
      // somando o offset. Somar a hora dentro de `Date.UTC` rolava o dia.
      const local = Date.UTC(
        ano,
        mes,
        Math.min(day, lastDay),
        brasilia.getUTCHours(),
        brasilia.getUTCMinutes(),
        brasilia.getUTCSeconds(),
        brasilia.getUTCMilliseconds(),
      );
      return new Date(local + BRASILIA_OFFSET_MS);
    }
  }
}
