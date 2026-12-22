-- PLA-T056 — prova de que a verba do PA é validada no servidor, não só no navegador.
--
-- Roda em Postgres descartavel (nunca no projeto oficial). Em 18/12/2026 foi
-- executado em PostgreSQL 16.15 local assim:
--
--   initdb -D "$PGDATA" -U postgres --auth=trust -E UTF8 --locale=C
--   pg_ctl -D "$PGDATA" -o "-k /tmp/sock -p 55432 -c listen_addresses=''" start
--   createdb -h /tmp/sock -p 55432 -U postgres plat056
--   psql -h /tmp/sock -p 55432 -U postgres -d plat056 -v ON_ERROR_STOP=1 \
--     -f scripts/qa/simular-verba-mensal-do-pa-no-orcamento.sql \
--     -f supabase/migrations/20261219040000_pla_t056_verba_mensal_do_pa_no_servidor.sql \
--     -c 'SELECT qa_plat056.rodar();'
--
-- Com a funcao da main (20261218210000) os cenarios 2, 4, 5 e 8 falham: o PA nem e
-- resolvido (busca por profiles.id, enquanto seller_id e o user_id) e a verba
-- mensal nao e olhada. Com a migration 20261219040000 os sete passam.
--
-- Stubs minimos: so o que o gatilho e o helper leem. Os papeis de `current_user`
-- com bypass (postgres, service_role...) nao sao exercitados aqui porque o
-- cluster roda como postgres; por isso os cenarios chamam a funcao do gatilho
-- indiretamente, via INSERT/UPDATE com `SET LOCAL ROLE`.

CREATE SCHEMA IF NOT EXISTS qa_plat056;

DO $role$
DECLARE v_papel text;
BEGIN
  FOREACH v_papel IN ARRAY ARRAY['authenticated','anon','service_role'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = v_papel) THEN
      EXECUTE format('CREATE ROLE %I NOLOGIN', v_papel);
    END IF;
  END LOOP;
END $role$;
CREATE SCHEMA IF NOT EXISTS auth;

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE,
  pa_id uuid,
  is_active boolean DEFAULT true,
  deleted_at timestamptz
);

CREATE TABLE public.pa_budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pa_id uuid NOT NULL,
  ano integer NOT NULL,
  mes integer NOT NULL,
  verba_total numeric NOT NULL DEFAULT 0,
  verba_consumida numeric NOT NULL DEFAULT 0,
  verba_planejada numeric NOT NULL DEFAULT 0,
  verba_reservada numeric NOT NULL DEFAULT 0,
  verba_comprometida numeric NOT NULL DEFAULT 0,
  limite_alcada numeric
);

CREATE TABLE public.quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid,
  pa_id uuid,
  singular_id uuid,
  status text DEFAULT 'draft',
  total numeric DEFAULT 0,
  is_latest_version boolean DEFAULT true,
  deleted_at timestamptz,
  created_at timestamptz DEFAULT now()
);

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.quotes TO authenticated;
GRANT SELECT ON public.profiles, public.pa_budgets TO authenticated;

-- auth.uid() do ator corrente, trocavel por SET LOCAL.
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('qa.uid', true), '')::uuid;
$$;
GRANT USAGE ON SCHEMA auth TO authenticated;

-- Placeholder so para o gatilho poder ser criado antes da migration; o
-- CREATE OR REPLACE da migration troca o corpo.
CREATE FUNCTION public.quote_respects_pa_alcada() RETURNS trigger
LANGUAGE plpgsql AS $placeholder$ BEGIN RETURN NEW; END; $placeholder$;

CREATE TRIGGER zzzz_quote_respects_pa_alcada
  BEFORE INSERT OR UPDATE OF total, status ON public.quotes
  FOR EACH ROW EXECUTE FUNCTION public.quote_respects_pa_alcada();

-- PA 2222…; vendedor do PA com id <> user_id, como os 3 perfis reais de producao.
INSERT INTO public.profiles (id, user_id, pa_id) VALUES
  ('bbbbbbbb-0000-0000-0000-00000000b001','eeeeeeee-0000-0000-0000-00000000e001',
   '22222222-2222-2222-2222-222222222222'),
  ('bbbbbbbb-0000-0000-0000-00000000b002','eeeeeeee-0000-0000-0000-00000000e002',
   '22222222-2222-2222-2222-222222222222'),
  ('bbbbbbbb-0000-0000-0000-00000000b003','eeeeeeee-0000-0000-0000-00000000e003', NULL),
  -- PA sem linha de verba na competencia
  ('bbbbbbbb-0000-0000-0000-00000000b004','eeeeeeee-0000-0000-0000-00000000e004',
   '44444444-4444-4444-4444-444444444444');

-- Verba do mes: planejada 10.000, nada ocupado, alcada por transacao 6.000.
INSERT INTO public.pa_budgets (pa_id, ano, mes, verba_total, verba_planejada, limite_alcada)
VALUES (
  '22222222-2222-2222-2222-222222222222',
  EXTRACT(YEAR FROM (now() AT TIME ZONE 'America/Sao_Paulo'))::integer,
  EXTRACT(MONTH FROM (now() AT TIME ZONE 'America/Sao_Paulo'))::integer,
  10000, 10000, 6000
);

CREATE FUNCTION qa_plat056.tentar(
  p_uid uuid, p_pa uuid, p_total numeric, p_status text
) RETURNS text LANGUAGE plpgsql AS $$
DECLARE v_erro text;
BEGIN
  BEGIN
    SET LOCAL ROLE authenticated;
    PERFORM set_config('qa.uid', p_uid::text, true);
    INSERT INTO public.quotes (seller_id, pa_id, status, total)
    VALUES (p_uid, p_pa, p_status, p_total);
    RESET ROLE;
    RETURN 'gravado';
  EXCEPTION WHEN OTHERS THEN
    v_erro := SQLERRM;
    RESET ROLE;
    RETURN 'recusado';
  END;
END;
$$;

CREATE FUNCTION qa_plat056.rodar() RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  v_falhas integer := 0;
  v_pa constant uuid := '22222222-2222-2222-2222-222222222222';
  v_v1 constant uuid := 'eeeeeeee-0000-0000-0000-00000000e001';
  v_v2 constant uuid := 'eeeeeeee-0000-0000-0000-00000000e002';
  v_sem_pa constant uuid := 'eeeeeeee-0000-0000-0000-00000000e003';
  v_obtido text;
BEGIN
  -- 1. dentro da alcada e da verba: passa
  v_obtido := qa_plat056.tentar(v_v1, v_pa, 5000, 'pending_singular_approval');
  IF v_obtido = 'gravado' THEN RAISE NOTICE 'PASSOU  1 orcamento de 5.000 com verba de 10.000 -> %', v_obtido;
  ELSE v_falhas := v_falhas + 1; RAISE WARNING 'FALHOU  1 orcamento de 5.000 com verba de 10.000 -> % (esperado gravado)', v_obtido; END IF;

  -- 2. o furo da ficha: segundo orcamento, dentro da alcada, soma 11.000 > 10.000
  v_obtido := qa_plat056.tentar(v_v2, v_pa, 6000, 'pending_singular_approval');
  IF v_obtido = 'recusado' THEN RAISE NOTICE 'PASSOU  2 segundo orcamento de 6.000 (soma 11.000) -> %', v_obtido;
  ELSE v_falhas := v_falhas + 1; RAISE WARNING 'FALHOU  2 segundo orcamento de 6.000 (soma 11.000) -> % (esperado recusado)', v_obtido; END IF;

  -- 3. o que ainda cabe na verba passa
  v_obtido := qa_plat056.tentar(v_v2, v_pa, 5000, 'pending_singular_approval');
  IF v_obtido = 'gravado' THEN RAISE NOTICE 'PASSOU  3 segundo orcamento de 5.000 (soma 10.000) -> %', v_obtido;
  ELSE v_falhas := v_falhas + 1; RAISE WARNING 'FALHOU  3 segundo orcamento de 5.000 (soma 10.000) -> % (esperado gravado)', v_obtido; END IF;

  -- 4. acima da alcada por transacao, mesmo cabendo na verba
  DELETE FROM public.quotes;
  v_obtido := qa_plat056.tentar(v_v1, v_pa, 7000, 'pending_singular_approval');
  IF v_obtido = 'recusado' THEN RAISE NOTICE 'PASSOU  4 orcamento de 7.000 acima da alcada de 6.000 -> %', v_obtido;
  ELSE v_falhas := v_falhas + 1; RAISE WARNING 'FALHOU  4 orcamento de 7.000 acima da alcada de 6.000 -> % (esperado recusado)', v_obtido; END IF;

  -- 5. PA resolvido pelo perfil do vendedor, sem pa_id no orcamento
  v_obtido := qa_plat056.tentar(v_v1, NULL, 7000, 'pending_singular_approval');
  IF v_obtido = 'recusado' THEN RAISE NOTICE 'PASSOU  5 PA vindo do perfil (user_id), orcamento sem pa_id -> %', v_obtido;
  ELSE v_falhas := v_falhas + 1; RAISE WARNING 'FALHOU  5 PA vindo do perfil (user_id), orcamento sem pa_id -> % (esperado recusado)', v_obtido; END IF;

  -- 6. rascunho nao e barrado (nao entra no fluxo comercial)
  v_obtido := qa_plat056.tentar(v_v1, v_pa, 99000, 'draft');
  IF v_obtido = 'gravado' THEN RAISE NOTICE 'PASSOU  6 rascunho de 99.000 nao e barrado -> %', v_obtido;
  ELSE v_falhas := v_falhas + 1; RAISE WARNING 'FALHOU  6 rascunho de 99.000 nao e barrado -> % (esperado gravado)', v_obtido; END IF;

  -- 7. vendedor sem PA segue livre (venda direta)
  v_obtido := qa_plat056.tentar(v_sem_pa, NULL, 99000, 'pending');
  IF v_obtido = 'gravado' THEN RAISE NOTICE 'PASSOU  7 vendedor sem PA nao e barrado -> %', v_obtido;
  ELSE v_falhas := v_falhas + 1; RAISE WARNING 'FALHOU  7 vendedor sem PA nao e barrado -> % (esperado gravado)', v_obtido; END IF;

  -- 8. PA sem verba configurada na competencia: recusado, igual ao navegador
  v_obtido := qa_plat056.tentar('eeeeeeee-0000-0000-0000-00000000e004',
    '44444444-4444-4444-4444-444444444444', 100, 'pending_singular_approval');
  IF v_obtido = 'recusado' THEN RAISE NOTICE 'PASSOU  8 PA sem verba configurada na competencia -> %', v_obtido;
  ELSE v_falhas := v_falhas + 1; RAISE WARNING 'FALHOU  8 PA sem verba configurada na competencia -> % (esperado recusado)', v_obtido; END IF;

  IF v_falhas > 0 THEN
    RAISE EXCEPTION 'PLA-T056: % de 8 cenarios falharam.', v_falhas;
  END IF;
  RAISE NOTICE 'PLA-T056: 8 cenarios passaram.';
END;
$$;
