/**
 * PLC-39 — CSP sem `'unsafe-inline'` em `script-src`.
 *
 * Nonce não resolve aqui: a CSP é estática (`vercel.json` + `public/_headers`) e
 * nonce precisa mudar a cada resposta, o que exige servidor gerando o header.
 * A saída é tirar o script inline do `index.html`, que é o único motivo real do
 * `'unsafe-inline'`. Estes casos impedem que o inline volte.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const RAIZ = process.cwd();
const ler = (rel: string) => readFileSync(resolve(RAIZ, rel), 'utf8');

const FONTES_DE_CSP = ['vercel.json', 'public/_headers'];

describe('PLC-39 — CSP restritiva de verdade', () => {
  it.each(FONTES_DE_CSP)('%s não libera script inline', (arquivo) => {
    const conteudo = ler(arquivo);
    const politicas = conteudo.match(/script-src[^;"]*/g) ?? [];
    expect(politicas.length).toBeGreaterThan(0);
    for (const diretiva of politicas) {
      expect(diretiva).not.toContain("'unsafe-inline'");
    }
  });

  it('o index.html não tem nenhum script inline', () => {
    const html = ler('index.html');
    // <script> sem src e <script type="..."> sem src são inline
    const tags = html.match(/<script\b[^>]*>/g) ?? [];
    const semSrc = tags.filter((t) => !/\bsrc=/.test(t));
    expect(semSrc).toEqual([]);
  });

  it('o runtime config é servido da própria origem, antes do bundle', () => {
    const html = ler('index.html');
    const posConfig = html.indexOf('src="/runtime-config.js"');
    const posBundle = html.indexOf('src="/src/main.tsx"');
    expect(posConfig).toBeGreaterThan(-1);
    expect(posBundle).toBeGreaterThan(-1);
    expect(posConfig).toBeLessThan(posBundle);
    // sem `defer`/`async`: precisa executar antes do módulo
    const tag = html.slice(posConfig - 20, posConfig + 40);
    expect(tag).not.toContain('defer');
    expect(tag).not.toContain('async');
  });

  it('o runtime config mantém o contrato que o bundle espera', () => {
    const js = ler('public/runtime-config.js');
    expect(js).toContain('__PORTAL_SICOOB_RUNTIME_CONFIG__');
    expect(js).toContain('%VITE_SUPABASE_URL%');
    expect(js).toContain('%VITE_SUPABASE_PUBLISHABLE_KEY%');
  });
});
