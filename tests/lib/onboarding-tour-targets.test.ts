/**
 * FE-172: o tour de onboarding apontava para elementos que nao existiam
 * (`[data-tour='clients']` e `[data-tour='notifications']`). O tour pulava os
 * passos e o cliente achava que a tela nao existia. Este teste trava a regra:
 * todo seletor data-tour citado nos passos precisa estar marcado em src/.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ONBOARDING_STEPS } from '@/constants/onboarding';

function raizDoRepositorio(): string {
  let atual = process.cwd();
  for (let i = 0; i < 6; i += 1) {
    if (existsSync(resolve(atual, 'src/constants/onboarding.ts'))) return atual;
    atual = resolve(atual, '..');
  }
  throw new Error('Raiz do repositorio nao encontrada a partir de ' + process.cwd());
}
const raiz = raizDoRepositorio();

function arquivosFonte(diretorio: string): string[] {
  return readdirSync(diretorio).flatMap((nome) => {
    const caminho = join(diretorio, nome);
    if (statSync(caminho).isDirectory()) return arquivosFonte(caminho);
    return /\.(ts|tsx)$/.test(nome) ? [caminho] : [];
  });
}

function fontesComDataTour(): string[] {
  return arquivosFonte(resolve(raiz, 'src')).map((caminho) => readFileSync(caminho, 'utf8'));
}

describe('FE-172 - alvos do tour de onboarding', () => {
  const fontes = fontesComDataTour();

  it('todo seletor data-tour do onboarding esta marcado no codigo', () => {
    const seletores = ONBOARDING_STEPS.map((passo) => /\[data-tour='([^']+)'\]/.exec(passo.targetSelector)?.[1]).filter(
      (valor): valor is string => Boolean(valor),
    );

    expect(seletores.length).toBeGreaterThan(0);

    const semAlvo = seletores.filter(
      (seletor) =>
        !fontes.some(
          (fonte) =>
            fonte.includes(`data-tour="${seletor}"`) ||
            fonte.includes(`tourId: '${seletor}'`) ||
            fonte.includes(`tourId: "${seletor}"`),
        ),
    );

    expect(semAlvo).toEqual([]);
  });

  it('o passo de clientes navega para a pagina onde o alvo vive', () => {
    const passo = ONBOARDING_STEPS.find((item) => item.id === 'clients');
    expect(passo?.route).toBe('/clientes');
  });
});
