/**
 * Contrato da migration `20261216210000_db12_rotacao_chave_evidencia_e_travas_legadas.sql`.
 *
 * DB-12: a rotação da chave HMAC da evidência de aceite passa a deixar rastro e a
 * funcionar sem intervenção humana. O que a tela admin depende:
 *   - `quote_approval_evidence_key_rotations` guarda quem rotacionou, quando e com qual versão;
 *   - a versão de 1 argumento da RPC é removida (senão sobra rotação sem auditoria);
 *   - `p_origem='manual'` exige is_admin e `p_origem='cron'` só roda como postgres/service_role;
 *   - `verificar_evidencia_aprovacao()` exige is_admin e conta os aceites assinados por
 *     `signed_at`/`responded_at` (a tabela não tem `client_response_at`).
 *
 * SIC-006: `singulares` e as outras duas tabelas legadas estão vazias em produção e não têm
 * leitor no código; a escrita de `authenticated` foi revogada e a policy de admin removida.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const SQL = readFileSync(
  'supabase/migrations/20261216210000_db12_rotacao_chave_evidencia_e_travas_legadas.sql',
  'utf8',
);
const SEM_COMENTARIO = SQL.replace(/^--.*$/gm, '');

describe('DB-12 — histórico de rotação', () => {
  it('cria a tabela com FK para as chaves e origem auditável', () => {
    expect(SEM_COMENTARIO).toMatch(/CREATE TABLE public\.quote_approval_evidence_key_rotations/i);
    expect(SEM_COMENTARIO).toMatch(/key_id uuid NOT NULL REFERENCES public\.quote_approval_evidence_keys\(id\)/);
    expect(SEM_COMENTARIO).toMatch(/origem IN \('manual', 'cron'\)/);
    expect(SEM_COMENTARIO).toMatch(/origem = 'manual' AND rotated_by IS NOT NULL/);
  });

  it('nega tudo para anon/authenticated e concede SELECT só a service_role', () => {
    expect(SEM_COMENTARIO).toMatch(/ENABLE ROW LEVEL SECURITY/);
    expect(SEM_COMENTARIO).toMatch(/AS RESTRICTIVE FOR ALL TO PUBLIC USING \(false\)/);
    expect(SEM_COMENTARIO).toMatch(
      /REVOKE ALL ON TABLE public\.quote_approval_evidence_key_rotations FROM PUBLIC, anon, authenticated/,
    );
    expect(SEM_COMENTARIO).toMatch(
      /GRANT SELECT ON TABLE public\.quote_approval_evidence_key_rotations TO service_role/,
    );
  });
});

describe('DB-12 — rotação', () => {
  it('remove a versão de 1 argumento antes de criar a de 2, com default', () => {
    expect(SEM_COMENTARIO).toMatch(/DROP FUNCTION IF EXISTS public\.rotate_quote_approval_evidence_key\(text\)/);
    expect(SEM_COMENTARIO).toMatch(/p_origem text DEFAULT 'manual'/);
  });

  it('registra a rotação dentro da mesma transação da troca', () => {
    expect(SEM_COMENTARIO).toMatch(/LOCK TABLE public\.quote_approval_evidence_keys IN EXCLUSIVE MODE/);
    expect(SEM_COMENTARIO).toMatch(/INSERT INTO public\.quote_approval_evidence_key_rotations/);
    expect(SEM_COMENTARIO).toMatch(/VALUES\(v_id,p_vault_secret_name,auth\.uid\(\),p_origem\)/);
  });

  it('manual exige is_admin e cron não roda como authenticated', () => {
    expect(SEM_COMENTARIO).toMatch(/p_origem = 'manual' AND NOT public\.is_admin\(auth\.uid\(\)\)/);
    expect(SEM_COMENTARIO).toMatch(
      /p_origem = 'cron' AND current_user NOT IN \('postgres','service_role','supabase_admin'\)/,
    );
  });

  it('exige a versão no padrão vN e segredo com 32+ caracteres no Vault', () => {
    expect(SEM_COMENTARIO).toMatch(/\^quote_approval_evidence_hmac_v\[0-9\]\+\$/);
    expect(SEM_COMENTARIO).toMatch(/length\(v_secret\)<32/);
  });
});

describe('DB-12 — diagnóstico e cron', () => {
  it('verificar_evidencia_aprovacao é admin-only e usa colunas que existem', () => {
    expect(SEM_COMENTARIO).toMatch(/CREATE OR REPLACE FUNCTION public\.verificar_evidencia_aprovacao\(\)/);
    expect(SEM_COMENTARIO).toMatch(/IF NOT public\.is_admin\(auth\.uid\(\)\) THEN/);
    expect(SEM_COMENTARIO).toMatch(/max\(COALESCE\(t\.signed_at, t\.responded_at\)\)/);
    expect(SEM_COMENTARIO).not.toMatch(/client_response_at/);
  });

  it('agenda a checagem diária pela função de cron', () => {
    expect(SEM_COMENTARIO).toMatch(/quote-approval-evidence-key-rotation/);
    expect(SEM_COMENTARIO).toMatch(/SELECT public\.checar_rotacao_chave_evidencia\(\)/);
  });

  it('só rotaciona pelo cron quando há versão pronta no Vault', () => {
    expect(SEM_COMENTARIO).toMatch(/NOT EXISTS \(SELECT 1 FROM public\.quote_approval_evidence_keys/);
    expect(SEM_COMENTARIO).toMatch(/RAISE WARNING 'Chave de evidência com % dias/);
  });
});

describe('SIC-006 — escrita travada nas tabelas legadas', () => {
  it.each(['singulares', 'pa_singularidades', 'pontos_atendimento'])(
    '%s perde INSERT/UPDATE/DELETE de authenticated',
    (tabela) => {
      expect(SEM_COMENTARIO).toMatch(
        new RegExp(`REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public\\.${tabela} FROM authenticated`),
      );
    },
  );

  it('a policy de admin some e três policies restritivas fecham a escrita', () => {
    expect(SEM_COMENTARIO).toMatch(/DROP POLICY IF EXISTS "Admins can manage singulares" ON public\.singulares/);
    for (const nome of ['legado_somente_leitura', 'legado_sem_update', 'legado_sem_delete']) {
      expect(SEM_COMENTARIO).toMatch(new RegExp(`CREATE POLICY ${nome} ON public\\.singulares`));
    }
    expect(SEM_COMENTARIO).toMatch(/AS RESTRICTIVE FOR INSERT TO PUBLIC WITH CHECK \(false\)/);
    expect(SEM_COMENTARIO).toMatch(/AS RESTRICTIVE FOR UPDATE TO PUBLIC USING \(false\)/);
    expect(SEM_COMENTARIO).toMatch(/AS RESTRICTIVE FOR DELETE TO PUBLIC USING \(false\)/);
  });

  it('não toca em dado nem derruba tabela', () => {
    expect(SEM_COMENTARIO).not.toMatch(/\bDROP\s+TABLE\b/i);
    expect(SEM_COMENTARIO).not.toMatch(/\bDELETE\s+FROM\b/i);
    expect(SEM_COMENTARIO).not.toMatch(/\bTRUNCATE\s+(TABLE\s+)?public\./i);
  });
});
