/**
 * Registro legado de feature flags (FE-180).
 *
 * A fonte única para flags novas é `src/lib/system-features.ts`: catálogo
 * fechado, lido de `public.system_settings` e consumido por
 * `SystemFeaturesContext` (com papel e rollout — ver `resolveFeatureAccess`).
 *
 * Este arquivo foi mantido íntegro porque o inventário abaixo é a única
 * descrição existente de nove funcionalidades planejadas do produto, com seus
 * defaults e restrições de papel. Nenhuma das funções tinha importador, então
 * nada aqui estava valendo em runtime — mas apagar o inventário perderia a
 * decisão de produto de outro agente.
 *
 * Regra: flag que vale alguma coisa entra em `SYSTEM_FEATURES` e é lida do
 * banco. Nada novo deve ser ligado por default escrito no código.
 */

import { isUserInRollout } from '@/lib/system-features';

export type FeatureFlag =
  | 'mfa'
  | 'ai_recommendations'
  | 'presentation_mode'
  | 'voice_commands'
  | 'magic_up'
  | 'e2e_tests'
  | 'advanced_analytics'
  | 'custom_kits_v2'
  | 'canary_release';

interface FlagConfig {
  /** Default enabled state */
  enabled: boolean;
  /** Human description */
  description: string;
  /** Roles that can access (empty = all) */
  allowedRoles?: string[];
}

const FLAG_REGISTRY: Record<FeatureFlag, FlagConfig> = {
  mfa: {
    enabled: false,
    description: 'Autenticação multifator (TOTP)',
  },
  ai_recommendations: {
    enabled: true,
    description: 'Recomendações de produtos via IA',
  },
  presentation_mode: {
    enabled: true,
    description: 'Modo apresentação para orçamentos',
  },
  voice_commands: {
    enabled: true,
    description: 'Comandos de voz para busca e navegação',
  },
  magic_up: {
    enabled: true,
    description: 'Geração de mockups com IA',
  },
  e2e_tests: {
    enabled: false,
    description: 'Funcionalidades de testes E2E',
  },
  advanced_analytics: {
    enabled: true,
    description: 'Dashboard avançado de analytics',
    allowedRoles: ['admin', 'manager'],
  },
  custom_kits_v2: {
    enabled: false,
    description: 'Nova versão do montador de kits',
  },
  canary_release: {
    enabled: false,
    description: 'Release gradual para novas funcionalidades (canary)',
  },
};

// Runtime overrides (can be set via Supabase or localStorage in dev)
const runtimeOverrides = new Map<FeatureFlag, boolean>();

/**
 * Check if a feature flag is enabled.
 */
export function isFeatureEnabled(flag: FeatureFlag, userRole?: string): boolean {
  // Runtime override takes precedence
  if (runtimeOverrides.has(flag)) {
    return runtimeOverrides.get(flag) ?? false;
  }

  const config = FLAG_REGISTRY[flag];
  if (!config) return false;

  // Check role restriction
  if (config.allowedRoles && config.allowedRoles.length > 0 && userRole) {
    if (!config.allowedRoles.includes(userRole)) return false;
  }

  // Dev override via localStorage
  if (import.meta.env.DEV) {
    const stored = localStorage.getItem(`ff_${flag}`);
    if (stored !== null) return stored === 'true';
  }

  return config.enabled;
}

/**
 * Set a runtime override for a feature flag.
 */
export function setFeatureFlag(flag: FeatureFlag, enabled: boolean): void {
  runtimeOverrides.set(flag, enabled);
}

/**
 * Get all flags with their current state.
 */
export function getAllFlags(userRole?: string): Record<FeatureFlag, boolean> {
  const result = {} as Record<FeatureFlag, boolean>;
  for (const key of Object.keys(FLAG_REGISTRY) as FeatureFlag[]) {
    result[key] = isFeatureEnabled(key, userRole);
  }
  return result;
}

/**
 * Get flag metadata for admin UI.
 */
export function getFlagRegistry(): Record<FeatureFlag, FlagConfig> {
  return { ...FLAG_REGISTRY };
}

/**
 * Canary Rollout Helper - Determina se um usuário específico entra no rollout baseado em porcentagem.
 *
 * Delega para `isUserInRollout` de `@/lib/system-features`: o hash determinístico
 * existe em um lugar só, então o balde do usuário é o mesmo nas duas leituras.
 *
 * @param userId UUID do usuário
 * @param percentage Porcentagem alvo (0-100)
 */
export function isUserInCanary(userId: string | undefined, percentage: number): boolean {
  return isUserInRollout(userId, percentage);
}
