import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const fonte = (nome: string) =>
  readFileSync(resolve(process.cwd(), 'supabase/functions', nome, 'index.ts'), 'utf8');

describe('edges de notificacao nao mentem sobre o resultado', () => {
  it('cleanup-notifications falha fechado quando a RPC de limpeza da erro', () => {
    const codigo = fonte('cleanup-notifications');
    expect(codigo).not.toContain('deleted_read_old');
    expect(codigo).toContain('limpeza_falhou');
    expect(codigo).toMatch(/if \(cleanupError\)/);
  });

  // Licao do merge EDG-26 x F-057#3: o handler do process-queue nao usa
  // `processed:`, mas o comentario de origem cita "nao processa". A assercao
  // antiga reprovava a main por causa de um comentario, nao de comportamento.
  it('process-queue se declara despachante, nao fila', () => {
    const codigo = fonte('process-queue');
    expect(codigo).not.toMatch(/processed\s*:/);
    expect(codigo).not.toContain('users_with_unread');
    expect(codigo).toContain('sem_fila');
    expect(codigo).toContain('total_nao_lidas');
    expect(codigo).toContain('cleanup_ran: false');
    expect(codigo).not.toMatch(/rpc\(\s*'cleanup_old_notifications'/);
  });
});
