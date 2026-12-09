// -*- coding: utf-8 -*-
/**
 * Catraca de instalabilidade do PWA. Os criterios do Chrome para oferecer
 * `beforeinstallprompt` sao: manifest linkado no HTML, icone raster de 192 e
 * 512 px, e service worker com handler de fetch. A tela /instalar e o hook
 * estavam prontos, mas o HTML nunca linkava o manifest, entao o convite nativo
 * nao existia e a pagina caia sempre nas instrucoes manuais.
 */
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const raiz = join(__dirname, '..', '..');
const html = readFileSync(join(raiz, 'index.html'), 'utf8');
const manifest = JSON.parse(readFileSync(join(raiz, 'public', 'manifest.json'), 'utf8')) as {
  icons: Array<{ src: string; sizes: string; type: string; purpose?: string }>;
};

describe('PWA instalavel', () => {
  it('linka o manifest no HTML', () => {
    expect(html).toContain('<link rel="manifest" href="/manifest.json" />');
  });

  it('declara icone raster de 192 e 512 px (Chrome ignora SVG em manifest)', () => {
    const raster = manifest.icons.filter((icon) => icon.type === 'image/png');
    expect(raster.some((icon) => icon.sizes === '192x192')).toBe(true);
    expect(raster.some((icon) => icon.sizes === '512x512')).toBe(true);
    expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(true);
  });

  it('todo icone do manifest existe em public/', () => {
    for (const icon of manifest.icons) {
      expect(existsSync(join(raiz, 'public', icon.src)), icon.src).toBe(true);
    }
  });

  it('o service worker tem handler de fetch', () => {
    const sw = readFileSync(join(raiz, 'public', 'sw.js'), 'utf8');
    expect(sw).toContain("addEventListener('fetch'");
  });
});