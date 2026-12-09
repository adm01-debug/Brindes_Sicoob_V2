/**
 * RLS — notification_channels e notification_templates
 *
 * Contrato da migration `20261209140000_hub_notificacoes_canais_e_modelos.sql`:
 *   - leitura e escrita só por `is_admin()` (helper semântico, nunca `has_role(...,'admin')`);
 *   - `auth.uid()` sempre em `(SELECT auth.uid())` (initplan);
 *   - anon e PUBLIC sem privilégio nenhum; authenticated só com o que a tela usa;
 *   - `notification_channels.config` sem segredo (CHECK) e whatsapp/sms só desligados.
 *
 * Leitura estrutural do SQL versionado + espelho das regras dos CHECKs. O comportamento
 * real (RLS por papel, CHECKs, idempotência) foi exercitado num Postgres 16 descartável
 * na PR; este teste impede que o arquivo regrida sem ninguém ver.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const SQL = readFileSync('supabase/migrations/20261209140000_hub_notificacoes_canais_e_modelos.sql', 'utf8');
const SQL_SEM_COMENTARIO = SQL.replace(/^--.*$/gm, '');
const policies = SQL_SEM_COMENTARIO.match(/CREATE POLICY[\s\S]*?;/g) ?? [];

describe('policies', () => {
  it('RLS ligada nas duas tabelas', () => {
    expect(SQL_SEM_COMENTARIO).toMatch(/ALTER TABLE public\.notification_channels ENABLE ROW LEVEL SECURITY/);
    expect(SQL_SEM_COMENTARIO).toMatch(/ALTER TABLE public\.notification_templates ENABLE ROW LEVEL SECURITY/);
  });

  it('o SELECT de canais deixa de ser "OR true" e mantém o nome consolidado', () => {
    const select = policies.find((p) => p.includes('notification_channels') && /FOR SELECT/.test(p));
    expect(select).toMatch(/"sicoob_merged_3fcf5acd83273d07_select"/);
    expect(select).toMatch(/TO authenticated, service_role/);
    expect(select).toMatch(/USING \(public\.is_admin\(\(SELECT auth\.uid\(\)\)\)\)/);
    expect(select).not.toMatch(/true/i);
  });

  it('modelos: uma policy por comando, todas por is_admin(), só authenticated', () => {
    const modelos = policies.filter((p) => p.includes('notification_templates'));
    expect(modelos).toHaveLength(4);
    for (const cmd of ['SELECT', 'INSERT', 'UPDATE', 'DELETE']) {
      expect(modelos.filter((p) => new RegExp(`FOR ${cmd}`).test(p))).toHaveLength(1);
    }
    for (const p of modelos) {
      expect(p).toMatch(/TO authenticated\b/);
      expect(p).toMatch(/public\.is_admin\(\(SELECT auth\.uid\(\)\)\)/);
    }
    expect(modelos.find((p) => /FOR UPDATE/.test(p))).toMatch(/USING[\s\S]*WITH CHECK/);
  });

  it('a policy antiga de modelos (user_roles direto) sai', () => {
    expect(SQL_SEM_COMENTARIO).toMatch(/DROP POLICY IF EXISTS "admin_read_notification_templates"/);
  });

  it('nunca usa has_role cru, checagem direta de papel nem auth.* fora de SELECT', () => {
    expect(SQL_SEM_COMENTARIO).not.toMatch(/has_role\s*\(/i);
    expect(SQL_SEM_COMENTARIO).not.toMatch(/role\s*=\s*'admin'/i);
    expect(SQL_SEM_COMENTARIO).not.toMatch(/USING\s*\(\s*true\s*\)/i);
    const semWrap = SQL_SEM_COMENTARIO.match(/auth\.(uid|role|jwt)\(\)/g) ?? [];
    const comWrap = SQL_SEM_COMENTARIO.match(/\(SELECT auth\.(uid|role|jwt)\(\)\)/g) ?? [];
    expect(semWrap.length).toBe(comWrap.length);
  });
});

describe('grants', () => {
  it('anon e PUBLIC sem nada; authenticated só com o que a tela usa', () => {
    for (const tabela of ['notification_channels', 'notification_templates']) {
      for (const papel of ['PUBLIC', 'anon', 'authenticated']) {
        expect(SQL_SEM_COMENTARIO).toMatch(new RegExp(`REVOKE ALL ON TABLE public\\.${tabela} FROM ${papel}`));
      }
      expect(SQL_SEM_COMENTARIO).toMatch(new RegExp(`GRANT ALL ON TABLE public\\.${tabela} TO service_role`));
    }
    expect(SQL_SEM_COMENTARIO).toMatch(
      /GRANT SELECT, INSERT, UPDATE ON TABLE public\.notification_channels TO authenticated/,
    );
    expect(SQL_SEM_COMENTARIO).toMatch(
      /GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public\.notification_templates TO authenticated/,
    );
    expect(SQL_SEM_COMENTARIO).not.toMatch(/TO anon/i);
  });

  it('a função do trigger não fica executável por anon/PUBLIC', () => {
    expect(SQL_SEM_COMENTARIO).toMatch(/REVOKE ALL ON FUNCTION public\.notification_templates_before_write\(\) FROM PUBLIC/);
    expect(SQL_SEM_COMENTARIO).toMatch(/REVOKE ALL ON FUNCTION public\.notification_templates_before_write\(\) FROM anon/);
  });
});

// Espelho do CHECK `notification_channels_config_check` (mesma regex do SQL).
const CHAVE_SECRETA =
  /"[a-z0-9_-]*(apikey|api[_-]?key|authorization|password|secret|token|bearer|cookie|service[_-]?role|webhook)[a-z0-9_-]*"\s*:/i;
const PARECE_JWT = /eyJ[A-Za-z0-9_-]{10,}[.][A-Za-z0-9_-]{10,}/;

describe('CHECKs de notification_channels', () => {
  it('o SQL contém as quatro regras e a regex espelhada é a mesma', () => {
    for (const nome of ['name_check', 'provider_check', 'so_com_entrega_check', 'config_check']) {
      expect(SQL_SEM_COMENTARIO).toContain(`notification_channels_${nome}`);
    }
    expect(SQL_SEM_COMENTARIO).toContain(CHAVE_SECRETA.source);
  });

  it('rejeita chaves com nome de credencial e valor com cara de JWT', () => {
    for (const config of [
      { api_token: 'x' },
      { apiKey: 'x' },
      { webhookUrl: 'https://hooks' },
      { Authorization: 'Bearer x' },
      { 'service-role': 'x' },
      { nested: { client_secret: 'x' } },
    ]) {
      expect(CHAVE_SECRETA.test(JSON.stringify(config)), JSON.stringify(config)).toBe(true);
    }
    expect(PARECE_JWT.test('eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abc')).toBe(true);
  });

  it('aceita configuração não secreta', () => {
    for (const config of [{}, { limite_por_minuto: 60 }, { nome_exibicao: 'Promo Gifts' }]) {
      expect(CHAVE_SECRETA.test(JSON.stringify(config))).toBe(false);
    }
  });

  it('whatsapp e sms só existem desligados (não há entrega implementada)', () => {
    expect(SQL_SEM_COMENTARIO).toMatch(/CHECK \(name IN \('email', 'push'\) OR is_active IS NOT TRUE\)/);
  });
});

describe('CHECKs de notification_templates', () => {
  it('canal, formato de chave e limites iguais aos do NotificationSchema (500 / 5000)', () => {
    expect(SQL_SEM_COMENTARIO).toMatch(/channel IN \('app', 'email', 'whatsapp', 'push', 'sms'\)/);
    expect(SQL_SEM_COMENTARIO).toMatch(/system ~ '\^\[a-z\]\[a-z0-9_\]\{1,63\}\$'/);
    expect(SQL_SEM_COMENTARIO).toMatch(/char_length\(title_template\) BETWEEN 1 AND 500/);
    expect(SQL_SEM_COMENTARIO).toMatch(/char_length\(message_template\) BETWEEN 1 AND 5000/);
  });

  it('updated_at/updated_by preenchidos por trigger, com auth.uid() em subselect', () => {
    expect(SQL_SEM_COMENTARIO).toMatch(/NEW\.updated_by := \(SELECT auth\.uid\(\)\)/);
    expect(SQL_SEM_COMENTARIO).toMatch(/BEFORE INSERT OR UPDATE ON public\.notification_templates/);
  });
});
