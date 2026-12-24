/**
 * RLS e contrato do CRM nativo (PLC-42) — substitui o Bitrix24.
 *
 * Contrato da migration `20261221120000_plc42_crm_nativo_substitui_bitrix24.sql`:
 *  - `seller_bitrix_map` vira `seller_crm_map` (mesmas 4 policies por `can_manage_connections`)
 *    e ganha `user_id` resolvido pelo e-mail (trigger `seller_crm_map_fill_user_id`);
 *  - `crm_deals`: um negócio por orçamento (`quote_id UNIQUE`), leitura para quem gerencia
 *    conexões ou é o vendedor/autor, escrita só para `can_manage_connections`;
 *  - `sync_quote_to_crm`: SECURITY DEFINER com `search_path` fixo, EXECUTE só authenticated;
 *  - espelhos, funções e crons do Bitrix24 removidos.
 * O comportamento real é exercitado num Postgres 16 descartável na PR; este teste impede
 * que o arquivo regrida sem ninguém ver.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const MIGRATION = 'supabase/migrations/20261221120000_plc42_crm_nativo_substitui_bitrix24.sql';
const SQL = readFileSync(MIGRATION, 'utf8');
const LIMPO = SQL.replace(/^--.*$/gm, '');

const CORTE_CRM_DEALS = LIMPO.indexOf('CREATE TABLE IF NOT EXISTS public.crm_deals');
const CORTE_RPC = LIMPO.indexOf('CREATE OR REPLACE FUNCTION public.sync_quote_to_crm');
const CORTE_DESLIGAMENTO = LIMPO.indexOf('DO $desagenda$');
const MAPA = LIMPO.slice(0, CORTE_CRM_DEALS);
const DEALS = LIMPO.slice(CORTE_CRM_DEALS, CORTE_RPC);
const RPC = LIMPO.slice(CORTE_RPC, CORTE_DESLIGAMENTO);
const DESLIGAMENTO = LIMPO.slice(CORTE_DESLIGAMENTO);

function policiesDe(secao: string, prefixo: string): string[] {
  const todas = secao.match(/CREATE POLICY[\s\S]*?;/g) ?? [];
  return todas.filter((p) => p.includes(`"${prefixo}`));
}

function semUidCru(secao: string): string {
  return secao.replace(/\(SELECT auth\.uid\(\)\)/g, '').replace(/criado:.*/g, '');
}

describe('seller_crm_map: renomeação e vínculo com o usuário', () => {
  it('renomeia a tabela e a coluna legada, que deixa de ser obrigatória', () => {
    expect(MAPA).toMatch(/ALTER TABLE public\.seller_bitrix_map RENAME TO seller_crm_map/);
    expect(MAPA).toMatch(/RENAME COLUMN bitrix_seller_id TO legacy_bitrix_seller_id/);
    expect(MAPA).toMatch(/ALTER COLUMN legacy_bitrix_seller_id DROP NOT NULL/);
  });

  it('adiciona user_id ligado a auth.users e preenche pelo e-mail em minúsculas', () => {
    expect(MAPA).toMatch(/ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth\.users\(id\) ON DELETE SET NULL/);
    expect(MAPA).toMatch(/WHERE lower\(u\.email\) = lower\(m\.email\)/);
    expect(MAPA).toMatch(/BEFORE INSERT ON public\.seller_crm_map/);
    expect(MAPA).toMatch(/EXECUTE FUNCTION public\.seller_crm_map_fill_user_id\(\)/);
  });

  it('trigger SECURITY DEFINER com search_path fixo e sem EXECUTE para authenticated', () => {
    expect(MAPA).toMatch(/CREATE OR REPLACE FUNCTION public\.seller_crm_map_fill_user_id\(\)[\s\S]*?SECURITY DEFINER[\s\S]*?SET search_path = pg_catalog, public, auth/);
    expect(MAPA).toMatch(/REVOKE ALL ON FUNCTION public\.seller_crm_map_fill_user_id\(\) FROM PUBLIC, anon, authenticated/);
  });

  it('grants: anon e PUBLIC sem nada, authenticated por RLS, service_role total', () => {
    expect(MAPA).toMatch(/REVOKE ALL ON TABLE public\.seller_crm_map FROM PUBLIC/);
    expect(MAPA).toMatch(/REVOKE ALL ON TABLE public\.seller_crm_map FROM anon/);
    expect(MAPA).toMatch(/GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public\.seller_crm_map TO authenticated/);
    expect(MAPA).toMatch(/GRANT ALL ON TABLE public\.seller_crm_map TO service_role/);
  });

  it('remove as policies antigas antes de recriar as novas', () => {
    for (const cmd of ['select', 'insert', 'update', 'delete']) {
      expect(MAPA).toContain(`DROP POLICY IF EXISTS "seller_bitrix_map_${cmd}_conexoes" ON public.seller_crm_map`);
    }
  });
});

describe('seller_crm_map: policies', () => {
  const policies = policiesDe(MAPA, 'seller_crm_map_');

  it('uma policy por comando, todas para authenticated', () => {
    expect(policies).toHaveLength(4);
    for (const cmd of ['SELECT', 'INSERT', 'UPDATE', 'DELETE']) {
      expect(policies.filter((p) => new RegExp(`FOR ${cmd} TO authenticated`).test(p))).toHaveLength(1);
    }
  });

  it('todas usam can_manage_connections((SELECT auth.uid()))', () => {
    for (const policy of policies) {
      expect(policy).toMatch(/public\.can_manage_connections\(\(SELECT auth\.uid\(\)\)\)/);
    }
  });

  it('nunca usa auth.uid() cru nem USING (true)', () => {
    expect(semUidCru(MAPA)).not.toMatch(/auth\.(uid|role|jwt)\(\)/);
    expect(MAPA).not.toMatch(/USING\s*\(\s*true\s*\)/i);
  });

  it('escrita exige updated_by igual ao próprio usuário', () => {
    const escritores = policies.filter((p) => /FOR (INSERT|UPDATE)/.test(p));
    expect(escritores).toHaveLength(2);
    for (const policy of escritores) {
      expect(policy).toMatch(/updated_by IS NOT DISTINCT FROM \(SELECT auth\.uid\(\)\)/);
    }
  });
});

describe('crm_deals: tabela, grants e índices', () => {
  it('um negócio por orçamento e etapas fechadas', () => {
    expect(DEALS).toMatch(/quote_id uuid UNIQUE REFERENCES public\.quotes\(id\) ON DELETE SET NULL/);
    expect(DEALS).toMatch(/stage IN \('novo', 'em_negociacao', 'proposta_enviada', 'ganho', 'perdido'\)/);
    expect(DEALS).toMatch(/value numeric NOT NULL DEFAULT 0 CHECK \(value >= 0\)/);
  });

  it('RLS ligada e grants mínimos (anon e PUBLIC sem nada)', () => {
    expect(DEALS).toMatch(/ALTER TABLE public\.crm_deals ENABLE ROW LEVEL SECURITY/);
    expect(DEALS).toMatch(/REVOKE ALL ON TABLE public\.crm_deals FROM PUBLIC/);
    expect(DEALS).toMatch(/REVOKE ALL ON TABLE public\.crm_deals FROM anon/);
    expect(DEALS).toMatch(/REVOKE ALL ON TABLE public\.crm_deals FROM authenticated/);
    expect(DEALS).toMatch(/GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public\.crm_deals TO authenticated/);
    expect(DEALS).toMatch(/GRANT ALL ON TABLE public\.crm_deals TO service_role/);
  });

  it('updated_at automático e índices de vendedor e data', () => {
    expect(DEALS).toMatch(/BEFORE UPDATE ON public\.crm_deals/);
    expect(DEALS).toMatch(/CREATE INDEX IF NOT EXISTS idx_crm_deals_seller_user/);
    expect(DEALS).toMatch(/CREATE INDEX IF NOT EXISTS idx_crm_deals_created_at/);
  });
});

describe('crm_deals: policies', () => {
  const policies = policiesDe(DEALS, 'crm_deals_');

  it('uma policy por comando, todas para authenticated', () => {
    expect(policies).toHaveLength(4);
    for (const cmd of ['SELECT', 'INSERT', 'UPDATE', 'DELETE']) {
      expect(policies.filter((p) => new RegExp(`FOR ${cmd} TO authenticated`).test(p))).toHaveLength(1);
    }
  });

  it('leitura só para quem gerencia conexões, o vendedor do negócio ou o autor', () => {
    const select = policies.find((p) => p.includes('FOR SELECT'));
    expect(select).toMatch(/public\.can_manage_connections\(\(SELECT auth\.uid\(\)\)\)/);
    expect(select).toMatch(/OR seller_user_id = \(SELECT auth\.uid\(\)\)/);
    expect(select).toMatch(/OR created_by = \(SELECT auth\.uid\(\)\)/);
  });

  it('inserção exige gerenciar conexões e autoria igual ao próprio usuário', () => {
    const insert = policies.find((p) => p.includes('FOR INSERT'));
    expect(insert).toMatch(/public\.can_manage_connections\(\(SELECT auth\.uid\(\)\)\)/);
    expect(insert).toMatch(/AND created_by = \(SELECT auth\.uid\(\)\)/);
  });

  it('update e delete exigem can_manage_connections', () => {
    for (const cmd of ['FOR UPDATE', 'FOR DELETE']) {
      const policy = policies.find((p) => p.includes(cmd));
      expect(policy).toMatch(/public\.can_manage_connections\(\(SELECT auth\.uid\(\)\)\)/);
    }
  });

  it('nunca usa auth.uid() cru nem USING (true)', () => {
    expect(semUidCru(policies.join('\n'))).not.toMatch(/auth\.(uid|role|jwt)\(\)/);
    expect(DEALS).not.toMatch(/USING\s*\(\s*true\s*\)/i);
  });
});

describe('sync_quote_to_crm: RPC do orçamento → negócio', () => {
  it('SECURITY DEFINER com search_path fixo', () => {
    expect(RPC).toMatch(/CREATE OR REPLACE FUNCTION public\.sync_quote_to_crm\(p_quote_id uuid\)/);
    expect(RPC).toMatch(/SECURITY DEFINER[\s\S]*?SET search_path = pg_catalog, public/);
  });

  it('EXECUTE só para authenticated e service_role', () => {
    expect(RPC).toMatch(/REVOKE ALL ON FUNCTION public\.sync_quote_to_crm\(uuid\) FROM PUBLIC, anon/);
    expect(RPC).toMatch(/GRANT EXECUTE ON FUNCTION public\.sync_quote_to_crm\(uuid\) TO authenticated, service_role/);
  });

  it('exige login, dono do orçamento ou can_manage_connections e status elegível', () => {
    expect(RPC).toMatch(/IF v_actor IS NULL THEN[\s\S]*?42501/);
    expect(RPC).toMatch(/v_quote\.seller_id IS DISTINCT FROM v_actor[\s\S]*?NOT public\.can_manage_connections\(v_actor\)/);
    expect(RPC).toMatch(/NOT IN \('sent', 'viewed', 'approved', 'approved_singular'\)/);
  });

  it('é idempotente por quote_id e registra a trilha em quote_history só quando há mudança', () => {
    expect(RPC).toMatch(/INSERT INTO public\.crm_deals AS d \(/);
    expect(RPC).toMatch(/ON CONFLICT \(quote_id\) DO UPDATE SET/);
    expect(RPC).toMatch(/WHERE d\.id = v_deal_id/);
    expect(RPC).toMatch(/IF v_created[\s\S]*?IS DISTINCT FROM v_snapshot ->> 'title'/);
    expect(RPC).toMatch(/INSERT INTO public\.quote_history/);
    expect(RPC).toMatch(/'crm_sync_success'/);
    expect(RPC).toMatch(/RETURN jsonb_build_object\('deal_id', v_deal\.id, 'created', v_created\)/);
  });
});

describe('desligamento definitivo do Bitrix24', () => {
  it('desagenda os crons do Bitrix', () => {
    expect(DESLIGAMENTO).toMatch(/'sicoob-bitrix-sync-full', 'sicoob-quote-bitrix-retry'/);
    expect(DESLIGAMENTO).toMatch(/PERFORM cron\.unschedule\(v_job\.jobid\)/);
  });

  it('derruba funções e índice de retrabalho do Bitrix', () => {
    for (const fn of [
      'dispatch_bitrix_sync_full', 'dispatch_quote_bitrix_retry', 'record_quote_bitrix_sync',
      'record_quote_bitrix_sync_failure', 'list_quotes_due_for_bitrix_retry', 'update_bitrix_clients_updated_at',
    ]) {
      expect(DESLIGAMENTO).toContain(`DROP FUNCTION IF EXISTS public.${fn}(`);
    }
    expect(DESLIGAMENTO).toContain('DROP INDEX IF EXISTS public.idx_quotes_bitrix_sync_retry');
  });

  it('recusa apagar espelho com linhas e só então derruba as tabelas', () => {
    expect(DESLIGAMENTO).toMatch(/bitrix_clients ainda tem % linha\(s\); migre antes de remover/);
    expect(DESLIGAMENTO).toMatch(/bitrix_deals ainda tem % linha\(s\); migre antes de remover/);
    expect(DESLIGAMENTO).toMatch(/bitrix_sync_logs ainda tem % linha\(s\); migre antes de remover/);
    expect(DESLIGAMENTO.indexOf('bitrix_sync_logs ainda tem')).toBeLessThan(DESLIGAMENTO.indexOf('DROP TABLE IF EXISTS public.bitrix_sync_logs'));
    expect(DESLIGAMENTO).toContain('DROP TABLE IF EXISTS public.bitrix_sync_logs CASCADE');
    expect(DESLIGAMENTO).toContain('DROP TABLE IF EXISTS public.bitrix_deals CASCADE');
    expect(DESLIGAMENTO).toContain('DROP TABLE IF EXISTS public.bitrix_clients CASCADE');
  });

  it('asserções finais cobrem RLS, grants, SECURITY DEFINER, search_path e remoção', () => {
    for (const marcador of [
      'RLS desligada em seller_crm_map', 'RLS desligada em crm_deals', 'crm_deals legivel por anon',
      'seller_crm_map legivel por anon', 'authenticated sem EXECUTE em sync_quote_to_crm',
      'anon com EXECUTE em sync_quote_to_crm', 'sync_quote_to_crm deve ser SECURITY DEFINER',
      'sync_quote_to_crm deve fixar search_path', 'tabelas espelho do Bitrix24 ainda existem',
      'funcoes do Bitrix24 ainda existem', 'crons do Bitrix24 ainda agendados',
    ]) {
      expect(DESLIGAMENTO).toContain(marcador);
    }
  });
});
