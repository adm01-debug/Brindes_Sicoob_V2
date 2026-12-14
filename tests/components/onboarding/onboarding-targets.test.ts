import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ONBOARDING_STEPS } from '@/constants/onboarding';

const SRC = join(process.cwd(), 'src');

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const sources = walk(SRC)
  .filter((file) => file.endsWith('.tsx') || file.endsWith('.ts'))
  .map((file) => readFileSync(file, 'utf8'));

/** `[data-tour='x']` -> x */
function targetId(selector: string): string | null {
  const match = /^\[data-tour='([^']+)'\]$/.exec(selector);
  return match ? match[1] : null;
}

function targetExists(selector: string): boolean {
  const id = targetId(selector);
  if (!id) return false;
  if (sources.some((source) => source.includes(`data-tour="${id}"`))) return true;
  // Grupos da sidebar usam `data-tour={group.tourId}`; o valor vive no config.
  return sources.some((source) => source.includes(`tourId: '${id}'`));
}

describe('tour de onboarding (FE-172)', () => {
  it('todo passo aponta para um marcador que existe no codigo', () => {
    const orfaos = ONBOARDING_STEPS.filter((step) => !targetExists(step.targetSelector)).map(
      (step) => `${step.id} -> ${step.targetSelector}`,
    );

    expect(orfaos).toEqual([]);
  });

  it('so os passos de abertura e fechamento destacam a sidebar inteira', () => {
    const genericos = ONBOARDING_STEPS.filter(
      (step) => step.targetSelector === "[data-tour='sidebar']",
    ).map((step) => step.id);

    expect(genericos).toEqual(['welcome', 'complete']);
  });

  it('cada passo de funcionalidade mira o grupo de menu onde ela vive', () => {
    const alvos = Object.fromEntries(
      ONBOARDING_STEPS.map((step) => [step.id, step.targetSelector]),
    );

    expect(alvos.collections).toBe("[data-tour='group-catalog']");
    expect(alvos.simulator).toBe("[data-tour='group-tools']");
    expect(alvos.mockup).toBe("[data-tour='group-tools']");
    expect(alvos.trends).toBe("[data-tour='group-insights']");
    expect(alvos.compare).toBe("[data-tour='group-catalog']");
    expect(alvos.orders).toBe("[data-tour='group-orders']");
    expect(alvos['expert-chat']).toBe("[data-tour='expert-chat']");
  });
});