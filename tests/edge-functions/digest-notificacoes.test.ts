/**
 * EDG-22: send-digest lia as notificacoes nao lidas, agrupava num Map e
 * descartava -- `notification_digests` tinha 0 linhas em producao. Agora a edge
 * delega para build_pending_digests(), que so cria resumo quando ha novidade.
 */
import { readFileSync } from 'node:fs';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

function raizDoRepositorio(): string {
  let atual = process.cwd();
  for (let i = 0; i < 6; i += 1) {
    if (existsSync(resolve(atual, 'supabase/functions/send-digest/index.ts'))) return atual;
    atual = resolve(atual, '..');
  }
  throw new Error('Raiz do repositorio nao encontrada');
}

const raiz = raizDoRepositorio();
const ler = (caminho: string) =>
  readFileSync(resolve(raiz, caminho), 'utf8').replace(/\r\n/g, '\n');

describe('geracao de digest de notificacoes', () => {
  const edge = ler('supabase/functions/send-digest/index.ts');
  const migration = ler('supabase/migrations/20261207170000_digest_notificacoes_produtor.sql');

  it('a edge cria digests via RPC em vez de descartar o agrupamento', () => {
    expect(edge).toContain('build_pending_digests');
    expect(edge).not.toContain('byUser');
  });

  it('nao cria resumo quando o usuario nao tem novidade na janela', () => {
    expect(migration).toContain('jsonb_array_length(v_itens) = 0');
    expect(migration).toContain('CONTINUE');
  });

  it('nao empilha resumos pendentes do mesmo usuario', () => {
    expect(migration).toContain("d.status IN ('pending', 'processing')");
  });

  it('respeita a frequencia escolhida na UI (24h diario, 7 dias semanal)', () => {
    expect(migration).toContain("interval '7 days'");
    expect(migration).toContain("interval '24 hours'");
    expect(migration).toContain('digest_enabled IS TRUE');
  });

  it('a RPC exige service_role e fixa search_path', () => {
    expect(migration).toContain('SECURITY DEFINER');
    expect(migration).toContain('SET search_path = public');
    expect(migration).toContain('GRANT EXECUTE ON FUNCTION public.build_pending_digests() TO service_role');
  });

  it('agenda quem chama o produtor: sem cron o resumo nunca era gerado', () => {
    expect(migration).toContain("cron.schedule(\n  'digest-notifications'");
    expect(migration).toContain('/functions/v1/send-digest');
    expect(edge).toContain('digest-notifications');
  });

  it('o despacho diario le URL e segredo do Vault em vez de fixar credencial', () => {
    expect(migration).toContain('vault.decrypted_secrets');
    expect(migration).toContain('sicoob_internal_function_secret');
    expect(migration).toContain('RAISE WARNING');
    expect(migration).toContain('GRANT EXECUTE ON FUNCTION public.dispatch_digest_notifications() TO service_role');
  });
});
