import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  REFERENCE_FILE,
  REFERENCE_TABLES,
  normalizarDadosDeReferencia,
} from '../../scripts/db/dump-schema-baseline.mjs';

const DUMP = [
  '--',
  '-- PostgreSQL database dump',
  '--',
  '-- Dumped from database version 17.6',
  '-- Dumped by pg_dump version 17.6',
  '\\restrict abc123',
  '',
  'INSERT INTO public.permissions VALUES (2, \'quotes.read\');',
  'INSERT INTO public.permissions VALUES (1, \'quotes.write\');',
  '',
  'INSERT INTO public.sicoob_temas VALUES (1, \'{"cor":"#006633"}\');',
  '',
  '\\unrestrict abc123',
  '',
].join('\n');

describe('normalizarDadosDeReferencia (PLC-25)', () => {
  it('ordena as linhas de cada tabela', () => {
    const saida = normalizarDadosDeReferencia(DUMP);
    const linhas = saida.split('\n').filter((l) => l.startsWith('INSERT INTO public.permissions'));
    expect(linhas).toHaveLength(2);
    // Ordem lexicografica da linha inteira: 'write' vem antes de 'read'.
    expect(linhas[0]).toContain("'quotes.write'");
    expect(linhas[1]).toContain("'quotes.read'");
  });

  it('remove o token aleatorio \\restrict e o cabecalho de versao', () => {
    const saida = normalizarDadosDeReferencia(DUMP);
    expect(saida).not.toContain('restrict');
    expect(saida).not.toContain('abc123');
    expect(saida).not.toContain('Dumped by pg_dump version');
  });

  it('rotula cada tabela com a contagem de linhas', () => {
    const saida = normalizarDadosDeReferencia(DUMP);
    expect(saida).toContain('-- permissions: 2 linha(s)');
    expect(saida).toContain('-- sicoob_temas: 1 linha(s)');
  });

  it('registra como zero a tabela de referencia ausente do dump', () => {
    const saida = normalizarDadosDeReferencia(DUMP);
    for (const tabela of REFERENCE_TABLES) {
      if (tabela === 'permissions' || tabela === 'sicoob_temas') continue;
      expect(saida).toContain(`-- ${tabela}: 0 linha`);
    }
  });

  it('e estavel: reordenar o dump nao muda o arquivo', () => {
    const embaralhado = DUMP.replace(
      "INSERT INTO public.permissions VALUES (2, 'quotes.read');\nINSERT INTO public.permissions VALUES (1, 'quotes.write');",
      "INSERT INTO public.permissions VALUES (1, 'quotes.write');\nINSERT INTO public.permissions VALUES (2, 'quotes.read');",
    );
    expect(embaralhado).not.toBe(DUMP);
    expect(normalizarDadosDeReferencia(embaralhado)).toBe(normalizarDadosDeReferencia(DUMP));
  });

  it('o cabecalho avisa que e referencia, nao migration', () => {
    expect(normalizarDadosDeReferencia(DUMP)).toContain('nao migration aplicavel');
  });

  it('inclui as seis tabelas que o produto precisa para funcionar', () => {
    expect(REFERENCE_TABLES).toEqual([
      'sicoob_centrais',
      'sicoob_temas',
      'permissions',
      'role_permissions',
      'notification_templates',
      'category_icons',
    ]);
    expect(REFERENCE_FILE).toBe('supabase/reference_data.sql');
  });

  it('nenhuma tabela com dado pessoal entra na lista', () => {
    const pessoais = /profile|user|lead|contact|customer|cliente|colaborador|funcion/i;
    for (const tabela of REFERENCE_TABLES) expect(tabela).not.toMatch(pessoais);
  });
});

describe('reference_data.sql versionado', () => {
  const caminho = join(process.cwd(), 'supabase', 'reference_data.sql');

  it('existe e declara as tabelas que cobre', () => {
    const texto = readFileSync(caminho, 'utf8');
    expect(texto).toContain('PLC-25');
    for (const tabela of REFERENCE_TABLES) expect(texto).toContain(tabela);
  });

  it('nao carrega senha, token nem chave', () => {
    const texto = readFileSync(caminho, 'utf8');
    const segredo = /(service_role|eyJhbGciOi|BEGIN [A-Z ]*PRIVATE KEY|sk_live_|whsec_)/;
    expect(texto).not.toMatch(segredo);
  });
});