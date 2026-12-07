import { describe, expect, it } from 'vitest';
import {
  getAllFlags,
  getFlagRegistry,
  isFeatureEnabled,
  isUserInCanary,
  setFeatureFlag,
} from '@/lib/feature-flags';
import { isUserInRollout } from '@/lib/system-features';

describe('registro legado de flags (FE-180)', () => {
  it('mantém os defaults documentados', () => {
    expect(isFeatureEnabled('ai_recommendations')).toBe(true);
    expect(isFeatureEnabled('mfa')).toBe(false);
    expect(isFeatureEnabled('custom_kits_v2')).toBe(false);
  });

  it('respeita papel e override de runtime', () => {
    expect(isFeatureEnabled('advanced_analytics', 'vendedor')).toBe(false);
    expect(isFeatureEnabled('advanced_analytics', 'admin')).toBe(true);
    setFeatureFlag('mfa', true);
    expect(isFeatureEnabled('mfa')).toBe(true);
    setFeatureFlag('mfa', false);
  });

  it('o inventário e o estado agregado cobrem as nove flags', () => {
    expect(Object.keys(getFlagRegistry())).toHaveLength(9);
    expect(Object.keys(getAllFlags())).toHaveLength(9);
  });

  it('o canary usa o mesmo hash do rollout', () => {
    for (const percentual of [0, 17, 50, 100]) {
      expect(isUserInCanary('usuario-abc', percentual)).toBe(
        isUserInRollout('usuario-abc', percentual),
      );
    }
    expect(isUserInCanary(undefined, 100)).toBe(false);
  });
});
