import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const NOME = '20261231134500_suspende_expurgo_de_historico';
const migration = readFileSync(`supabase/migrations/${NOME}.sql`, 'utf8');
const volta = readFileSync(`supabase/volta/${NOME}.volta.sql`, 'utf8');

const SUSPENSAS = [
  'cleanup-security-logs',
  'cleanup-webhook-logs',
  'cleanup-old-notifications',
  'cleanup-notifications',
  'workspace-notification-alert-retention',
  'cleanup-expired-collection-trash',
  'cleanup-expired-favorite-trash',
  'cleanup-discount-test-data',
];

describe('suspensão das rotinas que apagam histórico', () => {
  it.each(SUSPENSAS)('desativa %s e a volta religa', (job) => {
    expect(migration).toContain(`'${job}'`);
    expect(volta).toContain(`'${job}'`);
  });

  it('desliga sem apagar agendamento, função ou dado', () => {
    expect(migration).toContain('cron.alter_job(job_id := jobid, active := false)');
    expect(migration).not.toMatch(/cron\.unschedule|DROP\s|TRUNCATE/i);
    const apagados = [...migration.matchAll(/DELETE\s+FROM\s+([\w.]+)/gi)].map((m) => m[1]);
    expect(apagados).toEqual(['public.request_rate_limits']);
  });

  it('nenhum chamador de cleanup_old_notifications volta a apagar notificação', () => {
    const corpo = migration.match(/FUNCTION public\.cleanup_old_notifications\(\)[\s\S]*?\$function\$([\s\S]*?)\$function\$/)?.[1];
    expect(corpo).toBeDefined();
    expect(corpo).not.toMatch(/DELETE/i);
    expect(volta).toMatch(/DELETE FROM public\.notifications/);
  });

  it('a lixeira não promete mais exclusão automática', () => {
    for (const tela of [
      'src/components/collections/CollectionsTrashView.tsx',
      'src/components/favorites/FavoritesTrashView.tsx',
      'src/components/favorites/FavoriteListsSidebar.tsx',
      'src/hooks/useFavoriteLists.ts',
    ]) {
      expect(readFileSync(tela, 'utf8'), tela).not.toMatch(/30 dias|daysLeft/);
    }
  });

  it('o vigia deixa de tratar a limpeza parada como regressão', () => {
    expect(migration).toContain('IF NOT _cleanup_job_active THEN');
    expect(migration).toContain('IF NOT cleanup_job_active THEN');
    expect(migration).not.toContain('Job cleanup-security-logs inativo');
  });
});
