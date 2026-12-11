import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ler = (rel: string) => readFileSync(join(process.cwd(), rel), 'utf8');

describe('overlay de ambiente global', () => {
  const layout = ler('src/components/layout/MainLayout.tsx');

  it('monta o overlay junto aos utilitarios flutuantes do layout', () => {
    expect(layout).toContain("from '@/components/common/GlobalMotionOverlay'");
    expect(layout).toMatch(/<FloatingBackButton \/>\s*<GlobalMotionOverlay \/>/);
  });

  it('mantem o overlay sem captura de clique e atras do conteudo', () => {
    const overlay = ler('src/components/common/GlobalMotionOverlay.tsx');
    expect(overlay).toMatch(/pointer-events-none/);
    expect(overlay).toMatch(/z-\[-1\]/);
    expect(overlay).toMatch(/aria-hidden/);
  });
});
