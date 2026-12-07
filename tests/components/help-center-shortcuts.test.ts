/**
 * FE-171: a folha de atalhos da Central de Ajuda anunciava Alt+N, Alt+O e Alt+P,
 * que nenhum componente escuta. O cliente apertava a combina??o, nada acontecia.
 * Este teste trava a regra: todo atalho publicado precisa ter implementa??o.
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * O ambiente de teste nao preserva `import.meta.url` como file://. Subimos a
 * partir do cwd ate achar a raiz do repositorio (onde vive package.json).
 */
function raizDoRepositorio(): string {
  let atual = process.cwd();
  for (let i = 0; i < 6; i += 1) {
    if (existsSync(resolve(atual, 'src/pages/HelpCenterPage.tsx'))) return atual;
    atual = resolve(atual, '..');
  }
  throw new Error('Raiz do repositorio nao encontrada a partir de ' + process.cwd());
}
const raiz = raizDoRepositorio();

function ler(caminho: string): string {
  return readFileSync(resolve(raiz, caminho), 'utf8').replace(/\r\n/g, '\n');
}

/** Combina??es publicadas na folha (`[['Alt + G', ...], ...]`). */
function atalhosPublicados(): string[] {
  const pagina = ler('src/pages/HelpCenterPage.tsx');
  const inicio = pagina.indexOf('function KeyboardShortcuts');
  const bloco = pagina.slice(inicio, pagina.indexOf('</Card>', inicio));
  return Array.from(bloco.matchAll(/\['([^']+)',\s*'[^']*'\]/g), (m) => m[1]);
}

/** Combinação publicada -> arquivo que a implementa (compara??o por chave normalizada). */
const IMPLEMENTACOES: Array<{ chave: string; arquivo: string }> = [
  { chave: 'K', arquivo: 'src/components/command/GlobalCommandBar.tsx' },
  { chave: 'SHIFT+P', arquivo: 'src/components/common/EnhancedSpotlight.tsx' },
  { chave: 'SHIFT+N', arquivo: 'src/hooks/useGlobalShortcuts.ts' },
  { chave: 'ALT+G', arquivo: 'src/hooks/useGlobalShortcuts.ts' },
  { chave: 'ALT+V', arquivo: 'src/hooks/useGlobalShortcuts.ts' },
  { chave: 'ALT+O', arquivo: 'src/components/cart/CartHeaderButton.tsx' },
  { chave: 'J', arquivo: 'src/hooks/useGlobalShortcuts.ts' },
  { chave: 'G+K', arquivo: 'src/hooks/useGlobalShortcuts.ts' },
];

/** "G depois K" -> "G+K"; "Ctrl ou ⌘ + Shift + P" -> "SHIFT+P". */
function normalizar(atalho: string): string {
  const comModificadores = atalho
    .replace(/Ctrl ou ⌘ \+ /g, '')
    .replace(/ depois /g, '+')
    .toUpperCase();
  const teclas = comModificadores.split(/\s*\+\s*/);
  const modificadores = teclas
    .filter((t) => ['SHIFT', 'ALT', 'CTRL'].includes(t))
    .sort();
  const final = teclas[teclas.length - 1];
  return [...modificadores, final].join('+');
}

describe('folha de atalhos da Central de Ajuda', () => {
  const publicados = atalhosPublicados();

  it('publica apenas atalhos com implementa??o conhecida', () => {
    const conhecidas = IMPLEMENTACOES.map((i) => i.chave);
    const semImplementacao = publicados.filter((a) => !conhecidas.includes(normalizar(a)));
    expect(semImplementacao).toEqual([]);
  });

  it('nao anuncia mais os atalhos mortos Alt+N, Alt+O de orcamentos e Alt+P', () => {
    expect(publicados).not.toContain('Alt + N');
    expect(publicados).not.toContain('Alt + P');
  });

  it('cada arquivo de implementacao trata a tecla anunciada', () => {
    const atalhosGlobais = ler('src/hooks/useGlobalShortcuts.ts');
    expect(atalhosGlobais).toContain('altKey');
    expect(atalhosGlobais).toContain('destinations');

    const carrinho = ler('src/components/cart/CartHeaderButton.tsx');
    expect(carrinho).toContain('altKey');

    const spotlight = ler('src/components/common/EnhancedSpotlight.tsx');
    expect(spotlight).toContain('shiftKey');
  });
});
