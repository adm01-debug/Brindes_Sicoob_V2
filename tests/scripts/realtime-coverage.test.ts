import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  avaliar,
  coletarAssinaturas,
  extrairAssinaturas,
} from '../../scripts/qa/check-realtime-coverage.mjs';

const RAIZ = resolve(__dirname, '../..');
const SCRIPT = resolve(RAIZ, 'scripts/qa/check-realtime-coverage.mjs');
const MANIFESTO = JSON.parse(
  readFileSync(resolve(RAIZ, 'scripts/qa/realtime-publication.json'), 'utf8'),
) as { tabelas: string[]; proibidas: string[] };

describe('DB-25 — extração de assinaturas Realtime', () => {
  it('lê objeto de config com aspas simples ou duplas', () => {
    const codigo = `
      supabase.channel('a').on('postgres_changes',
        { event: '*', schema: 'public', table: 'quotes' }, () => {});
      supabase.channel('b').on("postgres_changes",
        { event: "INSERT", schema: "public", table: "quote_items" }, () => {});
    `;
    expect(extrairAssinaturas(codigo).map((a) => a.tabela).sort()).toEqual([
      'quote_items',
      'quotes',
    ]);
  });

  it('lê objeto quebrado em várias linhas', () => {
    const codigo = `
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'kit_comments',
          filter: 'kit_id=eq.1',
        },
        () => {},
      )
    `;
    expect(extrairAssinaturas(codigo).map((a) => a.tabela)).toEqual(['kit_comments']);
  });

  it('lê o call site do hook useRealtimeSync', () => {
    const codigo = `useRealtimeSync('sicoob_orders', { queryKey: ['x'] });`;
    expect(extrairAssinaturas(codigo).map((a) => a.tabela)).toEqual(['sicoob_orders']);
  });

  it('ignora menção em comentário de documentação', () => {
    const codigo = `
      /**
       * NÃO assine \`postgres_changes\` em \`public.integration_credentials\`:
       * a tabela guarda secret_value.
       */
      export const nada = 1;
    `;
    expect(extrairAssinaturas(codigo)).toEqual([]);
  });

  it('não confunde a variável table da definição do hook', () => {
    const codigo = `
      supabase.channel('x').on('postgres_changes', { event: '*', schema: 'public', table }, cb);
    `;
    expect(extrairAssinaturas(codigo)).toEqual([]);
  });
});

describe('DB-25 — avaliação contra a publicação', () => {
  it('aprova quando assinadas e publicadas coincidem', () => {
    const manifesto = { tabelas: ['quotes', 'quote_items'], proibidas: ['integration_credentials'] };
    const resultado = avaliar(
      [
        { tabela: 'quotes', arquivo: 'a.ts', linha: 1 },
        { tabela: 'quote_items', arquivo: 'b.ts', linha: 2 },
      ],
      manifesto,
    );
    expect(resultado.ok).toBe(true);
    expect(resultado.faltando).toEqual([]);
    expect(resultado.semConsumidor).toEqual([]);
  });

  it('reprova assinatura em tabela fora da publicação', () => {
    const manifesto = { tabelas: ['quotes'], proibidas: [] };
    const resultado = avaliar([{ tabela: 'quote_items', arquivo: 'a.ts', linha: 1 }], manifesto);
    expect(resultado.ok).toBe(false);
    expect(resultado.faltando).toEqual(['quote_items']);
  });

  it('reprova publicação de tabela com segredo', () => {
    const manifesto = { tabelas: ['integration_credentials'], proibidas: ['integration_credentials'] };
    const resultado = avaliar([{ tabela: 'integration_credentials', arquivo: 'a.ts', linha: 1 }], manifesto);
    expect(resultado.ok).toBe(false);
    expect(resultado.proibidasPublicadas).toEqual(['integration_credentials']);
  });

  it('sinaliza tabela publicada sem consumidor', () => {
    const manifesto = { tabelas: ['quotes', 'product_views'], proibidas: [] };
    const resultado = avaliar([{ tabela: 'quotes', arquivo: 'a.ts', linha: 1 }], manifesto);
    expect(resultado.ok).toBe(true);
    expect(resultado.semConsumidor).toEqual(['product_views']);
  });
});

describe('DB-25 — estado real do repositório', () => {
  it('toda assinatura do src está na publicação declarada', () => {
    const resultado = avaliar(coletarAssinaturas(), MANIFESTO);
    expect(resultado.faltando).toEqual([]);
    expect(resultado.proibidasPublicadas).toEqual([]);
    expect(resultado.ok).toBe(true);
  });

  it('a consolidação do gestor assina quote_items', () => {
    const tabelas = coletarAssinaturas()
      .filter((a) => a.arquivo.endsWith('GestorOrcamentos.tsx'))
      .map((a) => a.tabela);
    expect(tabelas).toContain('quote_items');
    expect(tabelas).toContain('quotes');
  });

  it('o CLI termina com código 0', () => {
    const processo = spawnSync(process.execPath, [SCRIPT], { cwd: RAIZ, encoding: 'utf8' });
    expect(processo.status, processo.stderr).toBe(0);
  });
});
