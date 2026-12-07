import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';

export type SalesGoal = Database['public']['Tables']['sales_goals']['Row'];

export interface GoalProgress {
  goal: SalesGoal;
  /** 0..100, arredondado. */
  percent: number;
  remaining: number;
  daysLeft: number;
  /** Dias corridos no período da meta. */
  totalDays: number;
  /** Fração do período já transcorrida (0..100). */
  elapsedPercent: number;
  /** true quando o ritmo atual não fecha a meta no prazo. */
  behindPace: boolean;
}

function startOfMonth(date: Date): string {
  return new Date(date.getFullYear(), date.getMonth(), 1).toISOString().slice(0, 10);
}

function endOfMonth(date: Date): string {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0).toISOString().slice(0, 10);
}

export function computeGoalProgress(goal: SalesGoal, today = new Date()): GoalProgress {
  const target = Number(goal.target_value) || 0;
  const current = Number(goal.current_value) || 0;
  const percent = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;
  const start = new Date(`${goal.start_date}T00:00:00`);
  const end = new Date(`${goal.end_date}T00:00:00`);
  const dayMs = 86_400_000;
  const totalDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / dayMs) + 1);
  const daysLeft = Math.max(0, Math.ceil((end.getTime() - new Date(today.toDateString()).getTime()) / dayMs));
  const elapsedDays = Math.min(totalDays, Math.max(0, totalDays - daysLeft));
  const elapsedPercent = Math.round((elapsedDays / totalDays) * 100);

  return {
    goal,
    percent,
    remaining: Math.max(0, target - current),
    daysLeft,
    totalDays,
    elapsedPercent,
    behindPace: percent < elapsedPercent,
  };
}

/** Meta mensal (goal_type = month) do vendedor no mês corrente. */
export async function fetchCurrentMonthlyGoal(userId: string, today = new Date()): Promise<SalesGoal | null> {
  const { data, error } = await supabase
    .from('sales_goals')
    .select('*')
    .eq('user_id', userId)
    .eq('goal_type', 'month')
    .lte('start_date', endOfMonth(today))
    .gte('end_date', startOfMonth(today))
    .order('start_date', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data ?? null;
}

export interface UpsertGoalInput {
  userId: string;
  targetValue: number;
  targetQuotes?: number | null;
  targetConversions?: number | null;
  month?: Date;
}

export async function upsertMonthlyGoal({ userId, targetValue, targetQuotes, targetConversions, month = new Date() }: UpsertGoalInput): Promise<SalesGoal> {
  const start = startOfMonth(month);
  const end = endOfMonth(month);
  const { data: existing, error: findError } = await supabase
    .from('sales_goals')
    .select('id')
    .eq('user_id', userId)
    .eq('goal_type', 'month')
    .eq('start_date', start)
    .maybeSingle();
  if (findError) throw findError;

  const payload = {
    user_id: userId,
    goal_type: 'month',
    start_date: start,
    end_date: end,
    target_value: targetValue,
    target_quotes: targetQuotes ?? null,
    target_conversions: targetConversions ?? null,
  };

  if (existing) {
    const { data, error } = await supabase.from('sales_goals').update(payload).eq('id', existing.id).select('*').single();
    if (error) throw error;
    return data;
  }
  const { data, error } = await supabase.from('sales_goals').insert(payload).select('*').single();
  if (error) throw error;
  return data;
}

/** Metas mensais de um conjunto de usuários no mês (visão do gestor). */
export async function fetchMonthlyGoalsFor(month = new Date()): Promise<SalesGoal[]> {
  const { data, error } = await supabase
    .from('sales_goals')
    .select('*')
    .eq('goal_type', 'month')
    .lte('start_date', endOfMonth(month))
    .gte('end_date', startOfMonth(month))
    .order('start_date', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export const salesGoalsQueryKey = (userId: string) => ['sales-goals', 'month', userId] as const;
export const salesGoalsMonthKey = (start: string) => ['sales-goals', 'month-all', start] as const;