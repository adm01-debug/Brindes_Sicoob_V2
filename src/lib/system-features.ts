/**
 * ADM-19: feature flags de `system_settings` eram gravadas pelo admin e
 * nenhum código as lia — desligar "Carrinho" ou "Validação de Verbas" não
 * mudava nada. Este módulo concentra a leitura e o catálogo de flags em
 * um só lugar, com default explícito para quando a chave não existe.
 */

export type SystemFeatureKey =
  | "feature_cart_system"
  | "feature_marketing_newsletter";

export interface SystemFeatureDefinition {
  key: SystemFeatureKey;
  /** Valor usado quando a linha não existe em `system_settings`. */
  defaultValue: boolean;
  description: string;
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
