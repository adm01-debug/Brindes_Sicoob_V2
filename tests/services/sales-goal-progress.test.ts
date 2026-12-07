import { describe, expect, it } from 'vitest';
import { computeGoalProgress, type SalesGoal } from '@/services/sicoob/salesGoalService';

function goal(overrides: Partial<SalesGoal> = {}): SalesGoal {
  return {
    id: 'goal-1',
    user_id: 'user-1',
    goal_type: 'month',
    start_date: '2026-03-01',
    end_date: '2026-03-31',
    target_value: 100000,
    current_value: 25000,
    target_quotes: null,
    target_conversions: null,
    current_quotes: null,
    current_conversions: null,
    is_achieved: false,
    achieved_at: null,
    created_at: '2026-03-01T00:00:00Z',
    updated_at: '2026-03-01T00:00:00Z',
    ...overrides,
  };
}

describe('computeGoalProgress', () => {
  it('calcula percentual e valor restante', () => {
    const progress = computeGoalProgress(goal(), new Date('2026-03-10T12:00:00'));
    expect(progress.percent).toBe(25);
    expect(progress.remaining).toBe(75000);
  });

  it('conta os dias restantes a partir de hoje', () => {
    const progress = computeGoalProgress(goal(), new Date('2026-03-10T12:00:00'));
    expect(progress.daysLeft).toBe(21);
  });

  it('sinaliza ritmo abaixo do necessário no meio do mês', () => {
    const progress = computeGoalProgress(goal(), new Date('2026-03-20T12:00:00'));
    expect(progress.elapsedPercent).toBeGreaterThan(progress.percent);
    expect(progress.behindPace).toBe(true);
  });

  it('não sinaliza atraso quando a meta está à frente do período', () => {
    const progress = computeGoalProgress(
      goal({ current_value: 90000 }),
      new Date('2026-03-10T12:00:00'),
    );
    expect(progress.behindPace).toBe(false);
  });

  it('limita o percentual a 100 quando a meta é superada', () => {
    const progress = computeGoalProgress(
      goal({ current_value: 150000, is_achieved: true }),
      new Date('2026-03-31T12:00:00'),
    );
    expect(progress.percent).toBe(100);
    expect(progress.remaining).toBe(0);
  });

  it('não divide por zero quando a meta é zero', () => {
    const progress = computeGoalProgress(goal({ target_value: 0 }), new Date('2026-03-10T12:00:00'));
    expect(progress.percent).toBe(0);
  });

  it('zera os dias restantes depois do fim do período', () => {
    const progress = computeGoalProgress(goal(), new Date('2026-04-05T12:00:00'));
    expect(progress.daysLeft).toBe(0);
  });
});