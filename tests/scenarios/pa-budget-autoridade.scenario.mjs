// Executado pelo node:test. Precisa de um PostgreSQL descartável em
// SICOOB_TEST_DATABASE_URL; sem a variável os casos são pulados, para não exigir
// servidor de banco no runner padrão.
//
// Fecha a lacuna registrada em docs/pendencias/SIC-021: a migration
// 20261013115605_harden_sicoob_budget_authority.sql está aplicada em produção e os
// quatro guardas RESTRICTIVE existem em pg_policies, mas o COMPORTAMENTO nunca foi
// exercitado ("sem dados reais; tabelas de verba preservadas"). Produção tem as
// tabelas de verba vazias, então a prova não pode ser feita lá.
//
// Aqui o esquema mínimo é montado num banco descartável, com uma policy permissiva
// deliberadamente ampla (`FOR ALL ... USING (true)`) no lugar das alternativas
// históricas que a migration veio fechar. Se os guardas restritivos não estiverem
// valendo, o caso passa a permitir a escrita e o teste falha — é exatamente a
// regressão que SIC-021 descreve: "um PA pode aumentar a própria verba e um gestor
// pode mexer na verba de outra cooperativa".
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { loadAuthorizedTargets } from "../../scripts/db/apply-sicoob-migrations.mjs";

const databaseUrl = process.env.SICOOB_TEST_DATABASE_URL;
const VERSION = "20261013115605";
const MIGRATION = loadAuthorizedTargets().find((target) => target.version === VERSION);
assert.ok(MIGRATION, `migration ${VERSION} ausente da allowlist de aplicação`);
const SQL_MIGRATION = readFileSync(MIGRATION.file, "utf8");

const COOP_A = "11111111-1111-4111-8111-111111111111";
const COOP_B = "22222222-2222-4222-8222-222222222222";
const PA_A = "33333333-3333-4333-8333-333333333333";
const PA_B = "44444444-4444-4444-8444-444444444444";
const GERENTE_PA_A = "55555555-5555-4555-8555-555555555555";
const GESTOR_COOP_A = "66666666-6666-4666-8666-666666666666";
const GESTOR_COOP_B = "77777777-7777-4777-8777-777777777777";

// Esquema mínimo: só o que a migration 20261013115605 referencia. As colunas são as
// mesmas citadas nos GRANT de coluna e no gatilho de autoridade do perfil, senão o
// postflight da própria migration recusa a aplicação.
const ESQUEMA = `
  CREATE SCHEMA IF NOT EXISTS auth;
  DO $$ BEGIN
    CREATE ROLE anon NOLOGIN;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    CREATE ROLE authenticated NOLOGIN;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    CREATE ROLE service_role NOLOGIN;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

  CREATE FUNCTION auth.uid() RETURNS uuid
  LANGUAGE sql STABLE AS $$
    SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated, service_role;
  GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;

  CREATE TYPE public.app_role AS ENUM (
    'admin', 'gestor_compras', 'gerente_pa', 'comprador_pac',
    'comprador_singular', 'vendedor'
  );

  CREATE TABLE public.user_roles (
    user_id uuid NOT NULL,
    role public.app_role NOT NULL,
    PRIMARY KEY (user_id, role)
  );

  CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
  RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
    SELECT EXISTS (
      SELECT 1 FROM public.user_roles AS r
       WHERE r.user_id = _user_id AND r.role = _role
    )
  $$;

  CREATE FUNCTION public.is_admin(_user_id uuid DEFAULT NULL)
  RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
    SELECT public.has_role(_user_id, 'admin'::public.app_role)
  $$;
  GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
  GRANT EXECUTE ON FUNCTION public.is_admin(uuid) TO authenticated;

  CREATE TABLE public.profiles (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid,
    role public.app_role NOT NULL DEFAULT 'vendedor',
    is_active boolean NOT NULL DEFAULT false,
    deleted_at timestamptz,
    cooperativa_id uuid,
    pa_id uuid,
    singular_id uuid,
    carteira_id uuid,
    approval_threshold numeric NOT NULL DEFAULT 5000
  );

  CREATE TABLE public.postos_atendimento (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    cooperativa_id uuid NOT NULL,
    is_active boolean NOT NULL DEFAULT true
  );

  CREATE TABLE public.pa_budgets (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    pa_id uuid NOT NULL REFERENCES public.postos_atendimento(id),
    ano int NOT NULL,
    mes int NOT NULL,
    verba_total numeric NOT NULL DEFAULT 0,
    verba_consumida numeric NOT NULL DEFAULT 0,
    limite_alcada numeric NOT NULL DEFAULT 0,
    observacoes text
  );

  CREATE TABLE public.cooperativa_budgets (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    cooperativa_id uuid NOT NULL,
    ano int NOT NULL,
    mes int NOT NULL,
    verba_total numeric NOT NULL DEFAULT 0,
    limite_alcada numeric NOT NULL DEFAULT 0,
    observacoes text
  );

  ALTER TABLE public.pa_budgets ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.cooperativa_budgets ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

  -- A "alternativa histórica" que a migration veio fechar: permissiva e global.
  CREATE POLICY legado_amplo_pa ON public.pa_budgets
    FOR ALL TO authenticated USING (true) WITH CHECK (true);
  CREATE POLICY legado_amplo_coop ON public.cooperativa_budgets
    FOR ALL TO authenticated USING (true) WITH CHECK (true);
  CREATE POLICY perfil_proprio ON public.profiles
    FOR ALL TO authenticated USING (true) WITH CHECK (true);

  GRANT SELECT, INSERT, UPDATE, DELETE ON public.pa_budgets TO authenticated;
  GRANT SELECT, INSERT, UPDATE, DELETE ON public.cooperativa_budgets TO authenticated;
  GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
  -- As policies de verba fazem EXISTS em postos_atendimento avaliado como o
  -- chamador; sem SELECT aqui o guarda falharia por permissão e não por escopo.
  GRANT SELECT ON public.postos_atendimento TO authenticated;
`;

const SEMENTE = `
  INSERT INTO public.postos_atendimento (id, cooperativa_id) VALUES
    ('${PA_A}', '${COOP_A}'), ('${PA_B}', '${COOP_B}');

  INSERT INTO public.pa_budgets (pa_id, ano, mes, verba_total, limite_alcada) VALUES
    ('${PA_A}', 2026, 12, 10000, 5000), ('${PA_B}', 2026, 12, 20000, 5000);

  INSERT INTO public.cooperativa_budgets (cooperativa_id, ano, mes, verba_total) VALUES
    ('${COOP_A}', 2026, 12, 100000), ('${COOP_B}', 2026, 12, 200000);

  INSERT INTO public.profiles (user_id, role, is_active, cooperativa_id, pa_id) VALUES
    ('${GERENTE_PA_A}', 'gerente_pa', true, '${COOP_A}', '${PA_A}'),
    ('${GESTOR_COOP_A}', 'gestor_compras', true, '${COOP_A}', NULL),
    ('${GESTOR_COOP_B}', 'gestor_compras', true, '${COOP_B}', NULL);

  INSERT INTO public.user_roles (user_id, role) VALUES
    ('${GERENTE_PA_A}', 'gerente_pa'),
    ('${GESTOR_COOP_A}', 'gestor_compras'),
    ('${GESTOR_COOP_B}', 'gestor_compras');
`;

async function comBancoDescartavel(executar) {
  const { default: pg } = await import("pg");
  const admin = new pg.Client({ connectionString: databaseUrl });
  await admin.connect();
  const nome = `sicoob_verba_${process.pid}_${Date.now()}`;
  let client = null;
  try {
    await admin.query(`CREATE DATABASE ${nome}`);
    const url = new URL(databaseUrl);
    url.pathname = `/${nome}`;
    client = new pg.Client({ connectionString: url.toString() });
    await client.connect();
    await client.query(ESQUEMA);
    await client.query(SQL_MIGRATION);
    await client.query(SEMENTE);
    await executar(client);
  } finally {
    if (client) await client.end().catch(() => {});
    await admin.query(`DROP DATABASE IF EXISTS ${nome}`).catch(() => {});
    await admin.end().catch(() => {});
  }
}

/** Roda como `authenticated` com o sub do JWT fixado, igual ao PostgREST. */
async function comoUsuario(client, userId, consulta, parametros = []) {
  await client.query("BEGIN");
  try {
    await client.query("SET LOCAL ROLE authenticated");
    await client.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [userId]);
    const resultado = await client.query(consulta, parametros);
    await client.query("COMMIT");
    return resultado;
  } catch (erro) {
    await client.query("ROLLBACK");
    throw erro;
  }
}

const opcoes = databaseUrl ? {} : { skip: "defina SICOOB_TEST_DATABASE_URL" };

test("gerente do PA lê a própria verba mas não consegue aumentá-la", opcoes, async () => {
  await comBancoDescartavel(async (client) => {
    const leitura = await comoUsuario(
      client,
      GERENTE_PA_A,
      "SELECT verba_total FROM public.pa_budgets WHERE pa_id = $1",
      [PA_A],
    );
    assert.equal(leitura.rowCount, 1, "gerente do PA precisa ver a verba do próprio PA");
    assert.equal(Number(leitura.rows[0].verba_total), 10000);

    const escrita = await comoUsuario(
      client,
      GERENTE_PA_A,
      "UPDATE public.pa_budgets SET verba_total = 999999 WHERE pa_id = $1 RETURNING id",
      [PA_A],
    );
    assert.equal(escrita.rowCount, 0, "gerente do PA não pode aumentar a própria verba");

    const depois = await client.query(
      "SELECT verba_total FROM public.pa_budgets WHERE pa_id = $1",
      [PA_A],
    );
    assert.equal(Number(depois.rows[0].verba_total), 10000, "a verba não pode ter mudado");
  });
});

test("gestor de compras só altera a verba de PA da própria cooperativa", opcoes, async () => {
  await comBancoDescartavel(async (client) => {
    const proprio = await comoUsuario(
      client,
      GESTOR_COOP_A,
      "UPDATE public.pa_budgets SET verba_total = 12345 WHERE pa_id = $1 RETURNING id",
      [PA_A],
    );
    assert.equal(proprio.rowCount, 1, "gestor da cooperativa A altera o PA da cooperativa A");

    const alheio = await comoUsuario(
      client,
      GESTOR_COOP_A,
      "UPDATE public.pa_budgets SET verba_total = 999999 WHERE pa_id = $1 RETURNING id",
      [PA_B],
    );
    assert.equal(alheio.rowCount, 0, "gestor da cooperativa A não toca no PA da cooperativa B");

    const leituraAlheia = await comoUsuario(
      client,
      GESTOR_COOP_A,
      "SELECT id FROM public.pa_budgets WHERE pa_id = $1",
      [PA_B],
    );
    assert.equal(leituraAlheia.rowCount, 0, "nem lê a verba do PA de outra cooperativa");

    const depois = await client.query(
      "SELECT pa_id, verba_total FROM public.pa_budgets ORDER BY pa_id",
    );
    const porPa = Object.fromEntries(depois.rows.map((r) => [r.pa_id, Number(r.verba_total)]));
    assert.equal(porPa[PA_A], 12345);
    assert.equal(porPa[PA_B], 20000, "a verba da cooperativa B ficou intacta");
  });
});

test("verba da cooperativa fica restrita ao vínculo do gestor", opcoes, async () => {
  await comBancoDescartavel(async (client) => {
    const proprio = await comoUsuario(
      client,
      GESTOR_COOP_B,
      "UPDATE public.cooperativa_budgets SET verba_total = 222222 WHERE cooperativa_id = $1 RETURNING id",
      [COOP_B],
    );
    assert.equal(proprio.rowCount, 1, "gestor da cooperativa B altera a verba da B");

    const alheio = await comoUsuario(
      client,
      GESTOR_COOP_B,
      "UPDATE public.cooperativa_budgets SET verba_total = 1 WHERE cooperativa_id = $1 RETURNING id",
      [COOP_A],
    );
    assert.equal(alheio.rowCount, 0, "gestor da cooperativa B não altera a verba da A");

    const leitura = await comoUsuario(
      client,
      GESTOR_COOP_B,
      "SELECT cooperativa_id FROM public.cooperativa_budgets",
    );
    assert.deepEqual(
      leitura.rows.map((r) => r.cooperativa_id),
      [COOP_B],
      "gestor só enxerga a verba da própria cooperativa",
    );
  });
});

test("saldo consumido e exclusão não ficam ao alcance do cliente autenticado", opcoes, async () => {
  await comBancoDescartavel(async (client) => {
    await assert.rejects(
      () =>
        comoUsuario(
          client,
          GESTOR_COOP_A,
          "UPDATE public.pa_budgets SET verba_consumida = 1 WHERE pa_id = $1",
          [PA_A],
        ),
      /permission denied|permissão negada/i,
      "verba_consumida não tem GRANT de UPDATE para authenticated",
    );

    await assert.rejects(
      () =>
        comoUsuario(
          client,
          GESTOR_COOP_A,
          "DELETE FROM public.pa_budgets WHERE pa_id = $1",
          [PA_A],
        ),
      /permission denied|permissão negada/i,
      "DELETE em pa_budgets foi revogado de authenticated; só administração ativa apaga",
    );

    const sobrevive = await client.query(
      "SELECT count(*)::int AS n FROM public.pa_budgets WHERE pa_id = $1",
      [PA_A],
    );
    assert.equal(sobrevive.rows[0].n, 1, "a linha de verba continua lá");
  });
});

test("autoedição de perfil não troca vínculo, alçada nem estado", opcoes, async () => {
  await comBancoDescartavel(async (client) => {
    await assert.rejects(
      () =>
        comoUsuario(
          client,
          GERENTE_PA_A,
          "UPDATE public.profiles SET pa_id = $1 WHERE user_id = $2",
          [PA_B, GERENTE_PA_A],
        ),
      /autoridade do perfil/i,
      "trocar o PA do próprio perfil precisa ser recusado pelo gatilho",
    );

    await assert.rejects(
      () =>
        comoUsuario(
          client,
          GERENTE_PA_A,
          "UPDATE public.profiles SET approval_threshold = 999999 WHERE user_id = $1",
          [GERENTE_PA_A],
        ),
      /autoridade do perfil/i,
      "aumentar a própria alçada precisa ser recusado pelo gatilho",
    );
  });
});
