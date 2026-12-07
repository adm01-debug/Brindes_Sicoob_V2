import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * DB-34: `process_export_queue_v3()` marcava o job como 'completed' sem gerar
 * arquivo (o corpo original tem o comentario "Simulacao de conclusao"). Quem
 * chamasse /rpc/process_export_queue_v3 via a exportacao como pronta e o
 * arquivo nunca existia. A mais recente definicao da funcao no repo precisa
 * recusar execucao -- se alguem reintroduzir a versao que "conclui", fica.
 */

/** Sobe de process.cwd() ate achar o arquivo-ancora (o ambiente dos testes nao resolve import.meta.url). */
function raizDoRepositorio(): string {
  let dir = resolve(process.cwd());
  for (let i = 0; i < 12; i += 1) {
    if (existsSync(join(dir, 'src/pages/HelpCenterPage.tsx'))) return dir;
    const pai = resolve(dir, '..');
    if (pai === dir) break;
    dir = pai;
  }
  throw new Error('raiz do repositorio nao encontrada a partir de ' + process.cwd());
}

const RAIZ = raizDoRepositorio();
const MIGRATIONS = join(RAIZ, 'supabase/migrations');

/** Ultima definicao de process_export_queue_v3() no repo, ordenada por nome do arquivo. */
function definicoes(): { arquivo: string; corpo: string }[] {
  return readdirSync(MIGRATIONS)
    .filter((nome) => nome.endsWith('.sql'))
    .sort()
    .map((nome) => ({ nome, texto: readFileSync(join(MIGRATIONS, nome), 'utf8') }))
    .filter(({ texto }) => /FUNCTION\s+"?public"?\.?"?process_export_queue_v3"?\s*\(\s*\)/i.test(texto))
    .map(({ nome, texto }) => {
      const inicio = texto.search(/FUNCTION\s+"?public"?\.?"?process_export_queue_v3"?\s*\(\s*\)/i);
      return { arquivo: nome, corpo: texto.slice(inicio, inicio + 2000) };
    });
}

describe('DB-34 process_export_queue_v3 nao pode concluir sem gerar arquivo', () => {
  it('a definicao mais recente recusa execucao', () => {
    const todas = definicoes();
    expect(todas.length).toBeGreaterThan(0);
    const ultima = todas[todas.length - 1];
    expect(ultima.arquivo).toBe('20261207180000_desativar_export_queue_v3.sql');
    expect(ultima.corpo).toMatch(/RAISE\s+EXCEPTION/i);
    expect(ultima.corpo).toMatch(/process-batch-export/i);
  });

  it('nenhuma migration posterior reintroduz a conclusao simulada', () => {
    const todas = definicoes();
    const indiceDesativacao = todas.findIndex((d) => d.arquivo === '20261207180000_desativar_export_queue_v3.sql');
    expect(indiceDesativacao).toBe(todas.length - 1);
    for (const d of todas) {
      expect(d.corpo).not.toMatch(/Simula[c?][a?]o de conclus[a?]o/i);
    }
  });
});
