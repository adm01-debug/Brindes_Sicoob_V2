import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// A geracao das consultas vive no modulo compartilhado; o worker so orquestra
// a fila. Verificar o arquivo do worker antigo nao provaria escopo nenhum.
const source = readFileSync(
  join(process.cwd(), 'supabase/functions/_shared/scheduled-report-data.ts'),
  'utf8',
);

describe('escopo de relatórios agendados', () => {
  it.each(['quotes', 'orders'])('filtra %s pelo proprietário do agendamento', (table) => {
    const query = source.match(
      new RegExp(`\\.from\\(["']${table}["']\\)([\\s\\S]*?)\\.limit\\(SCAN_LIMIT\\)`),
    )?.[0];

    expect(query).toBeDefined();
    expect(query).toContain('.eq("seller_id", sellerId)');
  });
});
