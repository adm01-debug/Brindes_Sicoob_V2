/**
 * ai-usage-pricing — tabela de preços e cálculo de custo por uso de IA.
 *
 * Extraído de ai-usage.ts (edge function, Deno) para um módulo puro importável
 * pelo Vitest. Nenhuma mudança de comportamento.
 */

// Cost per 1M tokens (USD) — updated 2026-04
export const MODEL_PRICING: Record<string, { input: number; output: number }> = {
  "google/gemini-2.5-pro":           { input: 1.25, output: 10.0 },
  "google/gemini-3.1-pro-preview":   { input: 1.25, output: 10.0 },
  "google/gemini-3-flash-preview":   { input: 0.10, output: 0.40 },
  "google/gemini-2.5-flash":         { input: 0.15, output: 0.60 },
  "google/gemini-2.5-flash-lite":    { input: 0.04, output: 0.15 },
  "google/gemini-2.5-flash-image":   { input: 0.10, output: 0.40 },
  "google/gemini-2.5-flash-image-preview": { input: 0.10, output: 0.40 },
  "google/gemini-3-pro-image-preview": { input: 1.25, output: 10.0 },
  "google/gemini-3.1-flash-image-preview": { input: 0.10, output: 0.40 },
  "openai/gpt-5":                    { input: 2.50, output: 10.0 },
  "openai/gpt-5-mini":              { input: 0.40, output: 1.60 },
  "openai/gpt-5-nano":              { input: 0.10, output: 0.40 },
  "openai/gpt-5.2":                 { input: 3.00, output: 12.0 },
};

export function estimateCost(model: string, inputTokens: number, outputTokens: number): number {
  const pricing = MODEL_PRICING[model] || { input: 0.50, output: 2.0 };
  return (inputTokens * pricing.input + outputTokens * pricing.output) / 1_000_000;
}
