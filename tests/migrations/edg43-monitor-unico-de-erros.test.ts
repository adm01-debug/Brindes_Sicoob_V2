import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(
  'supabase/migrations/20261226134300_edg43_monitor_unico_de_erros.sql',
  'utf8',
);
const hook = readFileSync('src/pages/admin/telemetry/useQaBlockMonitor.ts', 'utf8');
const volta = readFileSync(
  'supabase/volta/20261226134300_edg43_monitor_unico_de_erros.volta.sql',
  'utf8',
);

describe('EDG-43 monitor unico de erros', () => {
  it('o cron chama a funcao em SQL, sem depender de edge publicada', () => {
    expect(migration).toContain("'sicoob-error-monitor'");
    expect(migration).toContain(
      "$cron$SELECT public.record_error_monitor_run('cron', NULL);$cron$",
    );
    expect(migration).not.toContain('net.http_post(');
  });

  it('desagenda antes de agendar, porque o job em producao esta inativo', () => {
    // Sem esta linha, indexOf devolveria -1 e a comparacao abaixo passaria.
    expect(migration).toContain('cron.unschedule(jobid)');
    expect(migration.indexOf('cron.unschedule(jobid)')).toBeLessThan(
      migration.indexOf('SELECT cron.schedule('),
    );
  });

  it('o alerta nao e forjavel nem silenciavel pelo cliente', () => {
    expect(migration).toContain('AND q.created_at <= now()');
    expect(migration).toContain('REVOKE INSERT ON public.query_telemetry FROM anon, authenticated;');
    // A trava de 1h le o historico do servidor, nunca a tabela de notificacoes.
    expect(migration).toContain('SELECT 1 FROM public.qa_block_monitor_runs h');
    expect(migration).not.toContain('FROM public.workspace_notifications');
  });

  it('grava o historico e avisa usando a coluna `message`', () => {
    expect(migration).toContain('INSERT INTO public.qa_block_monitor_runs');
    expect(migration).toContain('(user_id, title, message, type, category, action_url, metadata)');
  });

  it('fecha a funcao interna e exige dev na verificacao manual', () => {
    expect(migration).toContain(
      'REVOKE ALL ON FUNCTION public.record_error_monitor_run(text, uuid) FROM PUBLIC, anon, authenticated;',
    );
    expect(migration).toContain('public.is_dev(auth.uid()) IS NOT TRUE');
    expect(migration).toContain(
      'REVOKE ALL ON FUNCTION public.run_error_monitor_now() FROM PUBLIC, anon;',
    );
  });

  it('a volta nao devolve acesso a visitante', () => {
    // A migration faz REVOKE INSERT ... FROM anon, authenticated. Desfazer
    // pode restaurar o que um dia existiu, nunca abrir para quem nao esta logado.
    expect(volta).toContain('GRANT INSERT ON query_telemetry TO authenticated;');
    expect(volta).not.toMatch(/GRANT\s+INSERT\s+ON\s+query_telemetry\s+TO\s+anon/);
  });

  it('o botao da tela usa a RPC, nao a edge nao publicada', () => {
    expect(hook).toContain("supabase.rpc('run_error_monitor_now')");
    expect(hook).not.toContain('functions.invoke');
  });
});
