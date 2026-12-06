-- SIC-140: prova de isolamento entre cooperativas.
--
-- Substitui `sicoob_rls_validation.sql`, que desligava triggers, rodava como
-- superusuario (onde RLS nem se aplica) e so imprimia NOTICE - passava mesmo
-- se a cooperativa B enxergasse os pedidos da A.
--
-- Este roda dentro de uma transacao que termina em ROLLBACK e FALHA com
-- excecao quando encontra vazamento, entao serve em CI.
--
-- Como rodar:
--   psql "postgresql://.../<db>" -v ON_ERROR_STOP=1 -f supabase/tests/sicoob_isolamento_cooperativas.sql
-- Sem -v ON_ERROR_STOP=1 a excecao nao derruba o comando e o teste perde o sentido.

\set ON_ERROR_STOP on
BEGIN;

-- Personas fixas (nao aleatorias: o relatorio precisa ser reproduzivel).
CREATE TEMP TABLE t_ids (nome TEXT PRIMARY KEY, id UUID NOT NULL);
INSERT INTO t_ids (nome, id) VALUES
  ('coop_a',       '00000000-0000-4000-8000-0000000000a1'),
  ('coop_b',       '00000000-0000-4000-8000-0000000000b1'),
  ('pa_a1',        '00000000-0000-4000-8000-0000000000a2'),
  ('pa_b1',        '00000000-0000-4000-8000-0000000000b2'),
  ('u_vend_a1',    '00000000-0000-4000-8000-0000000000a3'),
  ('u_vend_b1',    '00000000-0000-4000-8000-0000000000b3'),
  ('u_ger_pa_a1',  '00000000-0000-4000-8000-0000000000a4'),
  ('u_gest_a',     '00000000-0000-4000-8000-0000000000a5'),
  ('u_gest_b',     '00000000-0000-4000-8000-0000000000b5'),
  ('ordem_a',      '00000000-0000-4000-8000-0000000000a6'),
  ('ordem_b',      '00000000-0000-4000-8000-0000000000b6');

-- Usuarios: auth.users e a raiz das FKs de profiles/user_roles.
INSERT INTO auth.users (id, instance_id, aud, role, email, created_at, updated_at)
SELECT id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       t.nome || '@teste.sicoob', now(), now()
  FROM t_ids t WHERE t.nome LIKE 'u\_%';

INSERT INTO public.cooperativas (id, nome, codigo)
SELECT id, CASE nome WHEN 'coop_a' THEN 'Coop A (teste)' ELSE 'Coop B (teste)' END,
       CASE nome WHEN 'coop_a' THEN 'SIC140A' ELSE 'SIC140B' END
  FROM t_ids WHERE nome IN ('coop_a', 'coop_b');

INSERT INTO public.postos_atendimento (id, cooperativa_id, nome, codigo)
SELECT i.id, c.id, i.nome, upper(i.nome)
  FROM t_ids i
  JOIN t_ids c ON c.nome = CASE i.nome WHEN 'pa_a1' THEN 'coop_a' ELSE 'coop_b' END
 WHERE i.nome IN ('pa_a1', 'pa_b1');

INSERT INTO public.profiles (user_id, full_name, cooperativa_id, pa_id)
SELECT i.id, i.nome,
       c.id,
       p.id
  FROM t_ids i
  LEFT JOIN t_ids c ON c.nome = CASE
         WHEN i.nome IN ('u_vend_a1', 'u_ger_pa_a1', 'u_gest_a') THEN 'coop_a'
         WHEN i.nome IN ('u_vend_b1', 'u_gest_b') THEN 'coop_b' END
  LEFT JOIN t_ids p ON p.nome = CASE
         WHEN i.nome IN ('u_vend_a1', 'u_ger_pa_a1') THEN 'pa_a1'
         WHEN i.nome = 'u_vend_b1' THEN 'pa_b1' END
 WHERE i.nome LIKE 'u\_%';

INSERT INTO public.user_roles (user_id, role)
SELECT id, CASE
         WHEN nome LIKE 'u\_vend%' THEN 'vendedor'::public.app_role
         WHEN nome LIKE 'u\_ger%'  THEN 'gerente_pa'::public.app_role
         ELSE 'gestor_compras'::public.app_role END
  FROM t_ids WHERE nome LIKE 'u\_%';

INSERT INTO public.sicoob_orders (id, cooperative_id, pa_id, created_by, status, total_amount)
SELECT i.id,
       CASE i.nome WHEN 'ordem_a' THEN (SELECT id FROM t_ids WHERE nome='coop_a')
                   ELSE (SELECT id FROM t_ids WHERE nome='coop_b') END,
       CASE i.nome WHEN 'ordem_a' THEN (SELECT id FROM t_ids WHERE nome='pa_a1')
                   ELSE (SELECT id FROM t_ids WHERE nome='pa_b1') END,
       CASE i.nome WHEN 'ordem_a' THEN (SELECT id FROM t_ids WHERE nome='u_vend_a1')
                   ELSE (SELECT id FROM t_ids WHERE nome='u_vend_b1') END,
       'draft', 100
  FROM t_ids i WHERE i.nome IN ('ordem_a', 'ordem_b');

-- ---------------------------------------------------------------------------
-- Assercoes
-- ---------------------------------------------------------------------------
CREATE FUNCTION pg_temp.assume_igual(rotulo TEXT, obtido BIGINT, esperado BIGINT)
RETURNS VOID LANGUAGE plpgsql AS $fn$
BEGIN
  IF obtido IS DISTINCT FROM esperado THEN
    RAISE EXCEPTION 'SIC-140 FALHOU: % - obtido %, esperado %', rotulo, obtido, esperado;
  END IF;
  RAISE NOTICE 'ok  %: %', rotulo, obtido;
END $fn$;

-- Entra como o usuario e roda a contagem ja sob RLS.
CREATE FUNCTION pg_temp.contar_como(persona TEXT, tabela TEXT)
RETURNS BIGINT LANGUAGE plpgsql AS $fn$
DECLARE
  v_uid UUID;
  v_total BIGINT;
BEGIN
  SELECT id INTO v_uid FROM t_ids WHERE nome = persona;
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'persona % nao encontrada', persona;
  END IF;
  -- Mesmo formato que o PostgREST injeta: auth.uid() le request.jwt.claims.
  PERFORM set_config('role', 'authenticated', true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
  EXECUTE format('SELECT count(*) FROM public.%I', tabela) INTO v_total;
  PERFORM set_config('role', 'postgres', true);
  PERFORM set_config('request.jwt.claims', '', true);
  RETURN v_total;
END $fn$;

DO $$
DECLARE
  v_a BIGINT;
  v_ordem_b UUID;
  v_gest_a UUID;
BEGIN
  RAISE NOTICE '--- SIC-140: isolamento entre cooperativas ---';

  -- 1. Vendedor de A nao ve o pedido da B (o coracao da lacuna).
  PERFORM pg_temp.assume_igual('vendedor A ve 1 pedido', pg_temp.contar_como('u_vend_a1', 'sicoob_orders'), 1);
  PERFORM pg_temp.assume_igual('vendedor B ve 1 pedido', pg_temp.contar_como('u_vend_b1', 'sicoob_orders'), 1);

  -- 2. Gestor da cooperativa A ve so a A.
  PERFORM pg_temp.assume_igual('gestor A ve 1 pedido', pg_temp.contar_como('u_gest_a', 'sicoob_orders'), 1);
  PERFORM pg_temp.assume_igual('gestor B ve 1 pedido', pg_temp.contar_como('u_gest_b', 'sicoob_orders'), 1);

  -- 3. Gerente de PA ve so o proprio PA.
  PERFORM pg_temp.assume_igual('gerente PA A1 ve 1 pedido', pg_temp.contar_como('u_ger_pa_a1', 'sicoob_orders'), 1);

  -- 4. Nenhuma linha da cooperativa B pode aparecer para gente da A, nem por id direto.
  SELECT id INTO v_ordem_b FROM t_ids WHERE nome = 'ordem_b';
  SELECT id INTO v_gest_a  FROM t_ids WHERE nome = 'u_gest_a';
  -- Persona ja capturada: apos trocar a role, t_ids (temp) deixa de ser legivel.
  PERFORM set_config('role', 'authenticated', true);
  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', v_gest_a, 'role', 'authenticated')::text, true);
  SELECT count(*) INTO v_a FROM public.sicoob_orders WHERE id = v_ordem_b;
  PERFORM set_config('role', 'postgres', true);
  PERFORM set_config('request.jwt.claims', '', true);
  PERFORM pg_temp.assume_igual('gestor A nao alcanca pedido da B por id', v_a, 0);

  RAISE NOTICE '--- SIC-140: OK, isolamento provado ---';
END $$;

ROLLBACK;
