import { describe, expect, it } from 'vitest';
import { DEFAULT_MONTHLY_GOAL, parseGoalAmount } from '@/hooks/useMonthlySalesGoal';

describe('parseGoalAmount', () => {
  it('le a meta gravada em admin_settings', () => {
    expect(parseGoalAmount({ amount: 250000 })).toBe(250000);
  });

  it('descarta valores inutilizaveis e deixa o padrao entrar', () => {
    expect(parseGoalAmount(null)).toBeNull();
    expect(parseGoalAmount({})).toBeNull();
    expect(parseGoalAmount({ amount: 0 })).toBeNull();
    expect(parseGoalAmount({ amount: -5 })).toBeNull();
    expect(parseGoalAmount({ amount: '250000' })).toBeNull();
    expect(parseGoalAmount({ amount: Number.NaN })).toBeNull();
  });

  it('mantem o padrao separado do valor configurado', () => {
    expect(DEFAULT_MONTHLY_GOAL).toBe(100_000);
  });
});
