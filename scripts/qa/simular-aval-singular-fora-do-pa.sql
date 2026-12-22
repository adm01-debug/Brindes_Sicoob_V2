-- SIC-054 — prova de que o aval da Singular nao pode partir do proprio PA.
--
-- Roda em Postgres descartavel (nunca no projeto oficial). Em 18/12/2026 foi
-- executado em PostgreSQL 16.15 local assim, com a migration do fix:
--
--   initdb -D "$PGDATA" -U postgres --auth=trust -E UTF8 --locale=C
--   pg_ctl -D "$PGDATA" -o "-k /tmp/sock -p 55432 -c listen_addresses=''" start
--   createdb -h /tmp/sock -p 55432 -U postgres sic054
--   psql -h /tmp/sock -p 55432 -U postgres -d sic054 -v ON_ERROR_STOP=1 \
--     -f scripts/qa/simular-aval-singular-fora-do-pa.sql \
--     -f supabase/migrations/20261219030000_sic054_aval_da_singular_fora_do_proprio_pa.sql \
--     -c 'SELECT qa_sic054.rodar();'
--
-- Com a funcao da main (20261218150000) os cenarios 1, 2 e 3 falham: supervisor
-- e admin lotados no proprio PA concediam 'approved_singular'. Com a migration
-- 20261219030000 os dez cenarios passam.
--
-- Stubs minimos: so o que assert_quote_transition e can_manage_quote_scope leem.
-- As duas funcoes de escopo sao copia textual da definicao medida em producao
-- (cfmzkthhgliqelozlmwu), sem SECURITY DEFINER, que aqui nao tem efeito.

CREATE SCHEMA IF NOT EXISTS qa_sic054;

CREATE TYPE public.app_role AS ENUM (
  'admin','manager','vendedor','supervisor','dev',
  'gestor_compras','gerente_pa','comprador_pac','comprador_singular'
);

CREATE TABLE public.profiles (
  user_id uuid PRIMARY KEY,
  cooperativa_id uuid,
  singular_id uuid,
  pa_id uuid,
  is_active boolean DEFAULT true,
  deleted_at timestamptz
);

CREATE TABLE public.user_roles (user_id uuid, role public.app_role);
CREATE TABLE public.org_members (user_id uuid, organization_id uuid);

CREATE TABLE public.quotes (
  id uuid PRIMARY KEY,
  seller_id uuid,
  organization_id uuid,
  singular_id uuid,
  pa_id uuid,
  status text,
  is_latest_version boolean DEFAULT true,
  deleted_at timestamptz,
  row_version integer DEFAULT 1
);

CREATE FUNCTION public.has_role(p_user uuid, p_role public.app_role)
RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p_user AND r.role = p_role);
$$;

CREATE FUNCTION public.sicoob_actor_is_active(p_user uuid)
RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = p_user AND p.is_active IS TRUE AND p.deleted_at IS NULL
  );
$$;

CREATE FUNCTION public.get_user_org_ids(p_user uuid)
RETURNS SETOF uuid LANGUAGE sql STABLE AS $$
  SELECT m.organization_id FROM public.org_members m WHERE m.user_id = p_user;
$$;

CREATE FUNCTION public.can_manage_quote_scope(p_actor_id uuid, p_quote_id uuid)
RETURNS boolean LANGUAGE sql STABLE AS $function$
  SELECT public.sicoob_actor_is_active(p_actor_id)
    AND EXISTS (
      SELECT 1
      FROM public.quotes q
      WHERE q.id = p_quote_id
        AND (
          public.has_role(p_actor_id, 'admin'::public.app_role)
          OR public.has_role(p_actor_id, 'dev'::public.app_role)
          OR (
            (
              public.has_role(p_actor_id, 'manager'::public.app_role)
              OR public.has_role(p_actor_id, 'supervisor'::public.app_role)
            )
            AND (
              (q.organization_id IS NOT NULL AND q.organization_id IN (
                SELECT public.get_user_org_ids(p_actor_id)
              ))
              OR q.singular_id = (
                SELECT p.cooperativa_id FROM public.profiles p
                WHERE p.user_id = p_actor_id AND p.is_active IS TRUE AND p.deleted_at IS NULL
                LIMIT 1
              )
              OR q.pa_id = (
                SELECT p.pa_id FROM public.profiles p
                WHERE p.user_id = p_actor_id AND p.is_active IS TRUE AND p.deleted_at IS NULL
                LIMIT 1
              )
            )
          )
          OR (
            (
              public.has_role(p_actor_id, 'comprador_singular'::public.app_role)
              OR public.has_role(p_actor_id, 'gestor_compras'::public.app_role)
            )
            AND EXISTS (
              SELECT 1 FROM public.profiles p
              WHERE p.user_id = p_actor_id
                AND p.cooperativa_id = q.singular_id
                AND p.is_active IS TRUE
                AND p.deleted_at IS NULL
            )
          )
        )
    );
$function$;

-- Topologia: Singular 1111…, PA 2222… dentro dela, organizacao 3333…
-- aaaaaaa1 = orcamento do PA aguardando a Singular; aaaaaaa2 = venda direta.
INSERT INTO public.quotes (id, seller_id, organization_id, singular_id, pa_id, status) VALUES
  ('aaaaaaa1-0000-0000-0000-000000000001','eeeeeeee-0000-0000-0000-00000000e001',
   '33333333-3333-3333-3333-333333333333','11111111-1111-1111-1111-111111111111',
   '22222222-2222-2222-2222-222222222222','pending_singular_approval'),
  ('aaaaaaa2-0000-0000-0000-000000000002','eeeeeeee-0000-0000-0000-00000000e002',
   '33333333-3333-3333-3333-333333333333','11111111-1111-1111-1111-111111111111',
   NULL,'pending_singular_approval');

INSERT INTO public.profiles (user_id, cooperativa_id, singular_id, pa_id) VALUES
  ('eeeeeeee-0000-0000-0000-00000000e001','11111111-1111-1111-1111-111111111111',
   '11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222'),
  ('eeeeeeee-0000-0000-0000-00000000e002','11111111-1111-1111-1111-111111111111',
   '11111111-1111-1111-1111-111111111111',NULL),
  ('eeeeeeee-0000-0000-0000-00000000e010','11111111-1111-1111-1111-111111111111',
   '11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222'),
  ('eeeeeeee-0000-0000-0000-00000000e011','11111111-1111-1111-1111-111111111111',
   '11111111-1111-1111-1111-111111111111',NULL),
  ('eeeeeeee-0000-0000-0000-00000000e012','11111111-1111-1111-1111-111111111111',
   '11111111-1111-1111-1111-111111111111',NULL),
  ('eeeeeeee-0000-0000-0000-00000000e013','11111111-1111-1111-1111-111111111111',
   '11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222'),
  ('eeeeeeee-0000-0000-0000-00000000e014','11111111-1111-1111-1111-111111111111',
   '11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222');

INSERT INTO public.user_roles (user_id, role) VALUES
  ('eeeeeeee-0000-0000-0000-00000000e001','gerente_pa'),
  ('eeeeeeee-0000-0000-0000-00000000e002','vendedor'),
  ('eeeeeeee-0000-0000-0000-00000000e010','supervisor'),
  ('eeeeeeee-0000-0000-0000-00000000e011','supervisor'),
  ('eeeeeeee-0000-0000-0000-00000000e012','comprador_singular'),
  ('eeeeeeee-0000-0000-0000-00000000e013','dev'),
  ('eeeeeeee-0000-0000-0000-00000000e014','admin');

-- o supervisor do PA tambem alcanca o orcamento pela organizacao
INSERT INTO public.org_members (user_id, organization_id) VALUES
  ('eeeeeeee-0000-0000-0000-00000000e010','33333333-3333-3333-3333-333333333333');

CREATE TABLE qa_sic054.cenarios (
  ordem integer PRIMARY KEY,
  nome text NOT NULL,
  ator uuid NOT NULL,
  orcamento uuid NOT NULL,
  novo_status text NOT NULL,
  esperado text NOT NULL
);

INSERT INTO qa_sic054.cenarios VALUES
  (1,'supervisor do proprio PA concede o aval da Singular','eeeeeeee-0000-0000-0000-00000000e010','aaaaaaa1-0000-0000-0000-000000000001','approved_singular','recusado'),
  (2,'supervisor do proprio PA rejeita pela Singular','eeeeeeee-0000-0000-0000-00000000e010','aaaaaaa1-0000-0000-0000-000000000001','rejected_singular','recusado'),
  (3,'admin do proprio PA concede o aval da Singular','eeeeeeee-0000-0000-0000-00000000e014','aaaaaaa1-0000-0000-0000-000000000001','approved_singular','recusado'),
  (4,'supervisor da Singular, fora do PA, concede','eeeeeeee-0000-0000-0000-00000000e011','aaaaaaa1-0000-0000-0000-000000000001','approved_singular','permitido'),
  (5,'comprador_singular concede','eeeeeeee-0000-0000-0000-00000000e012','aaaaaaa1-0000-0000-0000-000000000001','approved_singular','permitido'),
  (6,'dev lotado no PA concede (break-glass)','eeeeeeee-0000-0000-0000-00000000e013','aaaaaaa1-0000-0000-0000-000000000001','approved_singular','permitido'),
  (7,'orcamento sem PA: supervisor concede','eeeeeeee-0000-0000-0000-00000000e011','aaaaaaa2-0000-0000-0000-000000000002','approved_singular','permitido'),
  (8,'vendedor do PA tenta mandar para pending','eeeeeeee-0000-0000-0000-00000000e001','aaaaaaa1-0000-0000-0000-000000000001','pending','recusado'),
  (9,'vendedor do PA tenta mandar para sent','eeeeeeee-0000-0000-0000-00000000e001','aaaaaaa1-0000-0000-0000-000000000001','sent','recusado'),
  (10,'ator sem vinculo nenhum','eeeeeeee-0000-0000-0000-00000000e999','aaaaaaa1-0000-0000-0000-000000000001','approved_singular','recusado');

CREATE FUNCTION qa_sic054.rodar() RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  v_cenario record;
  v_quote public.quotes%ROWTYPE;
  v_obtido text;
  v_falhas integer := 0;
BEGIN
  FOR v_cenario IN SELECT * FROM qa_sic054.cenarios ORDER BY ordem
  LOOP
    SELECT * INTO v_quote FROM public.quotes WHERE id = v_cenario.orcamento;
    v_obtido := 'permitido';
    BEGIN
      PERFORM public.assert_quote_transition(v_cenario.ator, v_quote, v_cenario.novo_status);
    EXCEPTION WHEN OTHERS THEN
      v_obtido := 'recusado';
    END;
    IF v_obtido = v_cenario.esperado THEN
      RAISE NOTICE 'PASSOU  % %  -> %', v_cenario.ordem, v_cenario.nome, v_obtido;
    ELSE
      v_falhas := v_falhas + 1;
      RAISE WARNING 'FALHOU  % %  -> % (esperado %)',
        v_cenario.ordem, v_cenario.nome, v_obtido, v_cenario.esperado;
    END IF;
  END LOOP;

  IF v_falhas > 0 THEN
    RAISE EXCEPTION 'SIC-054: % de % cenarios falharam.',
      v_falhas, (SELECT count(*) FROM qa_sic054.cenarios);
  END IF;
  RAISE NOTICE 'SIC-054: % cenarios passaram.', (SELECT count(*) FROM qa_sic054.cenarios);
END;
$$;
