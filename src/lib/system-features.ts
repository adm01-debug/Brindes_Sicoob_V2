/**
 * ADM-19: feature flags de `system_settings` eram gravadas pelo admin e
 * nenhum código as lia — desligar "Carrinho" ou "Validação de Verbas" não
 * mudava nada. Este módulo concentra a leitura e o catálogo de flags em
 * um só lugar, com default explícito para quando a chave não existe.
 */

export type SystemFeatureKey =
  | "feature_cart_system"
  | "feature_marketing_newsletter"
  | "feature_budget_enforcement"
  | "feature_readonly_mode";

export interface SystemFeatureDefinition {
  key: SystemFeatureKey;
  /** Valor usado quando a linha não existe em `system_settings`. */
  defaultValue: boolean;
  description: string;
  /**
   * Papéis que podem usar a feature quando ela está ligada. Ausente = todos.
   * Os valores são os de `user_roles` (`rolesRaw`), não os normalizados.
   */
  allowedRoles?: readonly string[];
  /**
   * Percentual (0-100) de usuários que entram no rollout gradual (canary).
   * Ausente = todos os usuários com a feature ligada.
   */
  rolloutPercentage?: number;
}

export const SYSTEM_FEATURES: readonly SystemFeatureDefinition[] = [
  {
    key: "feature_cart_system",
    defaultValue: true,
    description: "Ativa o sistema de carrinhos persistentes (B2C/Legado)",
  },
  {
    key: "feature_marketing_newsletter",
    defaultValue: true,
    description: "Ativa o módulo de captura de newsletter",
  },
  {
    // DOC-37: a flag era gravada pelo admin e nenhum código a lia. Ela
    // controla a validação de verba do PA antes de enviar o orçamento.
    key: "feature_budget_enforcement",
    defaultValue: true,
    description: "Ativa a validação de verbas (PAC) no checkout",
  },
  {
    // DOC-35: durante um incidente ou logo após um restore, a escrita precisa
    // parar antes de o banco ser restaurado — senão o que se escreve no meio
    // do processo se perde no restore seguinte. Desligada por padrão: ligar
    // isto é uma ação de incidente, nunca um estado normal.
    key: "feature_readonly_mode",
    defaultValue: false,
    description: "Modo leitura: bloqueia escrita de usuários durante incidente/restore",
  },
] as const;

export type SystemFeatureState = Record<SystemFeatureKey, boolean>;

export function defaultFeatureState(): SystemFeatureState {
  const estado = {} as SystemFeatureState;
  for (const feature of SYSTEM_FEATURES) estado[feature.key] = feature.defaultValue;
  return estado;
}

export function isSystemFeatureKey(valor: string): valor is SystemFeatureKey {
  return SYSTEM_FEATURES.some((feature) => feature.key === valor);
}

/**
 * Converte as linhas de `system_settings` no estado tipado. JSONB `true`/`false`
 * valem como boolean; qualquer outro valor (inclusive string "false" gravada
 * à mão) cai no default — nunca liga uma feature por acidente de formato.
 */
export function resolveFeatureState(
  linhas: ReadonlyArray<{ key: string; value: unknown }> | null | undefined,
): SystemFeatureState {
  const estado = defaultFeatureState();
  for (const linha of linhas ?? []) {
    if (!isSystemFeatureKey(linha.key)) continue;
    if (typeof linha.value === "boolean") estado[linha.key] = linha.value;
  }
  return estado;
}

/**
 * Hash determinístico do id do usuário, para o rollout ser estável entre
 * sessões e navegadores (o mesmo usuário sempre cai no mesmo balde).
 *
 * Migrado do antigo `isUserInCanary` de `src/lib/feature-flags.ts`: a
 * capacidade é a mesma, mas passa a viver na fonte única de flags.
 */
export function isUserInRollout(userId: string | null | undefined, percentage: number): boolean {
  if (!userId) return false;
  if (percentage >= 100) return true;
  if (percentage <= 0) return false;
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = ((hash << 5) - hash) + userId.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash) % 100 < percentage;
}

export interface FeatureAccessContext {
  /** Papel como está em `user_roles` (`rolesRaw`), não o normalizado. */
  role?: string | null;
  userId?: string | null;
}

/**
 * Decisão final de acesso a uma feature: estado do banco + papel + rollout.
 * O estado vem de `system_settings`; papel e rollout são metadados do
 * catálogo (`SYSTEM_FEATURES`).
 */
export function resolveDefinitionAccess(
  definicao: SystemFeatureDefinition,
  enabled: boolean,
  context: FeatureAccessContext = {},
): boolean {
  if (!enabled) return false;

  if (definicao.allowedRoles && definicao.allowedRoles.length > 0) {
    const papel = context.role ?? null;
    if (!papel || !definicao.allowedRoles.includes(papel)) return false;
  }

  if (typeof definicao.rolloutPercentage === "number") {
    return isUserInRollout(context.userId, definicao.rolloutPercentage);
  }

  return true;
}

export function resolveFeatureAccess(
  key: SystemFeatureKey,
  state: SystemFeatureState,
  context: FeatureAccessContext = {},
): boolean {
  if (!state[key]) return false;
  const definicao = SYSTEM_FEATURES.find((feature) => feature.key === key);
  if (!definicao) return false;
  return resolveDefinitionAccess(definicao, true, context);
}
