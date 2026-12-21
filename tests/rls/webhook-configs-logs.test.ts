/**
 * RLS — webhook_configs e webhook_logs
 *
 * Contrato da migration `20261209150000_webhook_configs_destinos_de_notificacao.sql`.
 * Leitura estrutural do SQL versionado (o comportamento real foi exercitado num
 * Postgres 16 descartável na PR): impede que o arquivo regrida sem ninguém ver.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const SQL = readFileSync(
  'supabase/migrations/20261209150000_webhook_configs_destinos_de_notificacao.sql',
  'utf8',
);
const CODIGO = SQL.replace(/^--.*$/gm, '');
const policies = CODIGO.match(/CREATE POLICY[\s\S]*?;/g) ?? [];

describe('policies de webhook_configs', () => {
  it('RLS segue ligada e a policy deny-all RESTRICTIVE sai', () => {
    expect(CODIGO).toMatch(/ALTER TABLE public\.webhook_configs ENABLE ROW LEVEL SECURITY/);
    expect(CODIGO).toMatch(/DROP POLICY IF EXISTS deny_non_service_role ON public\.webhook_configs/);
  });

  it('leitura por can_view_connections e escrita por can_manage_connections, só para authenticated', () => {
    const doConfig = policies.filter((p) => p.includes('ON public.webhook_configs'));
    expect(doConfig).toHaveLength(4);
    for (const p of doConfig) expect(p).toMatch(/TO authenticated/);
    expect(doConfig.find((p) => /FOR SELECT/.test(p))).toMatch(/USING \(\(SELECT public\.can_view_connections\(\)\)\)/);
    for (const cmd of ['INSERT', 'UPDATE', 'DELETE']) {
      expect(doConfig.find((p) => new RegExp(`FOR ${cmd}`).test(p))).toMatch(/can_manage_connections\(\)/);
    }
  });

  it('não existe acesso "do dono": o único uso de user_id é impedir forjar autoria', () => {
    const insert = policies.find((p) => /FOR INSERT/.test(p)) ?? '';
    expect(insert).toMatch(/user_id IS NULL OR user_id = \(SELECT auth\.uid\(\)\)/);
    for (const p of policies.filter((x) => /FOR (SELECT|UPDATE|DELETE)/.test(x) && x.includes('webhook_configs'))) {
      expect(p).not.toMatch(/user_id/);
    }
  });

  it('auth.uid() sempre embrulhado em SELECT e nunca has_role cru', () => {
    expect(CODIGO).not.toMatch(/(?<!SELECT )auth\.uid\(\)(?!\))/);
    expect(CODIGO).not.toMatch(/has_role\s*\(/i);
    expect(CODIGO).not.toMatch(/role\s*=\s*'admin'/i);
    expect(CODIGO).not.toMatch(/USING\s*\(\s*true\s*\)/i);
  });
});

describe('segredo e privilégios de webhook_configs', () => {
  it('REVOKE geral e GRANT por coluna sem a coluna legada `secret`', () => {
    for (const quem of ['PUBLIC', 'anon', 'authenticated']) {
      expect(CODIGO).toMatch(new RegExp(`REVOKE ALL ON TABLE public\\.webhook_configs FROM ${quem}`));
    }
    const grants = CODIGO.match(/GRANT (SELECT|INSERT|UPDATE) \([\s\S]*?\) ON TABLE public\.webhook_configs TO authenticated/g) ?? [];
    expect(grants).toHaveLength(3);
    for (const g of grants) expect(g).not.toMatch(/\bsecret\b(?!_)/);
    expect(CODIGO).toMatch(/GRANT DELETE ON TABLE public\.webhook_configs TO authenticated/);
    expect(CODIGO).toMatch(/GRANT ALL ON TABLE public\.webhook_configs TO service_role/);
  });

  it('total de chamadas, falhas e último disparo ficam fora do GRANT UPDATE (só a função do service_role grava)', () => {
    const update = CODIGO.match(/GRANT UPDATE \([\s\S]*?\) ON TABLE public\.webhook_configs/)?.[0] ?? '';
    for (const coluna of ['total_calls', 'failed_calls', 'last_triggered_at', 'secret_ref', 'user_id']) {
      expect(update).not.toContain(coluna);
    }
  });

  it('limites no banco: https, tentativas, espera, eventos e formato do secret_ref', () => {
    expect(CODIGO).toMatch(/url ~ '\^https:\/\//);
    expect(CODIGO).toMatch(/max_retries BETWEEN 0 AND 10/);
    expect(CODIGO).toMatch(/retry_delay_seconds BETWEEN 10 AND 3600/);
    expect(CODIGO).toMatch(/cardinality\(events\) BETWEEN 1 AND 100/);
    expect(CODIGO).toMatch(/\^OUTBOUND_WEBHOOK_SECRET_\[A-Z0-9_\]\{1,40\}\$/);
    expect(CODIGO).toMatch(/>= 30/);
  });
});

describe('registrar_entrega_webhook_config (contadores e circuit breaker atômicos)', () => {
  const corpo = CODIGO.match(/FUNCTION public\.registrar_entrega_webhook_config\([\s\S]*?\$function\$;/)?.[0] ?? '';

  it('SECURITY DEFINER com search_path vazio e incrementos relativos à linha, não a um snapshot', () => {
    expect(corpo).toMatch(/SECURITY DEFINER/);
    expect(corpo).toMatch(/SET search_path = ''/);
    expect(corpo).toMatch(/total_calls = COALESCE\(c\.total_calls, 0\) \+ 1/);
    expect(corpo).toMatch(/consecutive_failures = CASE WHEN p_sucesso THEN 0 ELSE c\.consecutive_failures \+ 1 END/);
    expect(corpo).toMatch(/FOR UPDATE/);
  });

  it('EXECUTE só para service_role', () => {
    expect(CODIGO).toMatch(
      /REVOKE ALL ON FUNCTION public\.registrar_entrega_webhook_config\(uuid, boolean, integer\) FROM PUBLIC, anon, authenticated/,
    );
    expect(CODIGO).toMatch(
      /GRANT EXECUTE ON FUNCTION public\.registrar_entrega_webhook_config\(uuid, boolean, integer\) TO service_role/,
    );
  });
});

describe('webhook_logs e retenção', () => {
  it('só leitura para authenticated, pelo helper semântico; escrita só service_role', () => {
    const log = policies.filter((p) => p.includes('ON public.webhook_logs'));
    expect(log).toHaveLength(1);
    expect(log[0]).toMatch(/FOR SELECT/);
    expect(log[0]).toMatch(/can_view_connections\(\)/);
    expect(CODIGO).toMatch(/DROP POLICY IF EXISTS admin_read_webhook_logs ON public\.webhook_logs/);
    expect(CODIGO).toMatch(/GRANT SELECT ON TABLE public\.webhook_logs TO authenticated/);
    expect(CODIGO).not.toMatch(/GRANT (ALL|INSERT|UPDATE|DELETE)[^;]*webhook_logs[^;]*TO[^;]*authenticated/i);
    expect(CODIGO).toMatch(/GRANT ALL ON TABLE public\.webhook_logs TO service_role/);
  });

  it('cleanup_webhook_logs preserva os três DELETE anteriores e passa a limpar webhook_logs', () => {
    const corpo = CODIGO.match(/FUNCTION public\.cleanup_webhook_logs\(\)[\s\S]*?\$function\$;/)?.[0] ?? '';
    for (const tabela of ['webhook_deliveries', 'inbound_webhook_events', 'webhook_retry_claims', 'webhook_logs']) {
      expect(corpo).toMatch(new RegExp(`DELETE FROM public\\.${tabela}\\s+WHERE \\w+ < now\\(\\) - interval '90 days'`));
    }
    expect(corpo).toMatch(/'deleted_notification_logs'/);
    expect(corpo).toMatch(/SECURITY DEFINER/);
    expect(corpo).toMatch(/SET search_path = pg_catalog, public/);
    expect(CODIGO).toMatch(/REVOKE ALL ON FUNCTION public\.cleanup_webhook_logs\(\) FROM PUBLIC, anon, authenticated/);
    expect(CODIGO).toMatch(/GRANT EXECUTE ON FUNCTION public\.cleanup_webhook_logs\(\) TO postgres, service_role/);
  });
});

describe('aplicador de migrations', () => {
  const runner = readFileSync('scripts/db/apply-sicoob-migrations.mjs', 'utf8');

  it('a migration está registrada na allowlist', () => {
    expect(runner).toContain('supabase/migrations/20261209150000_webhook_configs_destinos_de_notificacao.sql');
  });

  it('webhook_configs saiu da lista de tabelas deny-all e a contagem esperada caiu de 9 para 8', () => {
    expect(runner).not.toMatch(/'sicoob_approval_worker_dispatches',\s*'webhook_configs'/);
  });

  it('as 3 tabelas do espelho Bitrix saíram da lista: a contagem esperada caiu de 8 para 5 (PLC-42)', () => {
    expect(runner).not.toMatch(/'sicoob_approval_deliveries',\s*'bitrix_clients'/);
    expect(runner).toMatch(/internal_deny_policy_count\) === 5/);
    expect(runner).toMatch(/AND qual = 'false'\) <> 5/);
  });
});
