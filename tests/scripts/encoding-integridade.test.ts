import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const RAIZ = process.cwd();
const PASTAS = ['src', 'supabase/functions'];
const EXTS = ['.ts', '.tsx'];

// Regex e identificadores legitimos: `timed?\s?out` e `jpe?g` sao padroes de
// busca, nao texto perdido. Qualquer outra ocorrencia de `?` no meio de uma
// palavra e acento que um editor salvou errado.
const PERMITIDOS = new Set(['src/lib/error-kind-inference.ts', 'supabase/functions/sicoob-artwork-register/identity.ts']);

// `\?+` cobre tambem duas letras acentuadas seguidas ("fun??o"), que um
// `\?` simples deixava passar.
const PALAVRA_QUEBRADA = /[A-Za-z\u00C0-\u024F]\?+[A-Za-z\u00C0-\u024F]/;

function arquivos(pasta: string): string[] {
  const saida: string[] = [];
  for (const entrada of readdirSync(join(RAIZ, pasta))) {
    const caminho = join(RAIZ, pasta, entrada);
    if (statSync(caminho).isDirectory()) {
      if (entrada === 'node_modules' || entrada === 'dist') continue;
      for (const item of readdirSync(caminho, { recursive: true })) {
        const filho = join(caminho, String(item));
        if (EXTS.some((ext) => filho.endsWith(ext)) && statSync(filho).isFile()) {
          saida.push(relative(RAIZ, filho));
        }
      }
      continue;
    }
    if (EXTS.some((ext) => caminho.endsWith(ext))) saida.push(relative(RAIZ, caminho));
  }
  return saida;
}

describe('integridade de acentuacao (texto de UI salvo em UTF-8)', () => {
  it('nenhum arquivo de codigo tem palavra com acento substituida por "?"', () => {
    const quebrados: string[] = [];

    for (const pasta of PASTAS) {
      for (const arquivo of arquivos(pasta)) {
        if (PERMITIDOS.has(arquivo.split('\\').join('/'))) continue;
        const linhas = readFileSync(join(RAIZ, arquivo), 'utf8').split('\n');
        linhas.forEach((linha, indice) => {
          if (!linha.includes('?')) return;
          if (linha.includes('http')) return;
          const trecho = linha.slice(Math.max(0, linha.indexOf('?') - 25));
          if (/\?[A-Za-z_][A-Za-z0-9_]*=/.test(trecho)) return;
          if (PALAVRA_QUEBRADA.test(linha)) quebrados.push(`${arquivo}:${indice + 1}`);
        });
      }
    }

    expect(quebrados).toEqual([]);
  });

  it('rotulos do menu lateral estao em portugues correto', () => {
    const menu = readFileSync(join(RAIZ, 'src/components/layout/SidebarReorganized.tsx'), 'utf8');
    expect(menu).toContain("label: 'Evidências'");
    expect(menu).toContain("label: 'Regras de negócio'");
    expect(menu).toContain("label: 'Governança de acesso'");
    expect(menu).toContain("label: 'Papéis'");
  });
});