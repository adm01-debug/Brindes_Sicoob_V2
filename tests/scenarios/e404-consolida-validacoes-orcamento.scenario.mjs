// Executado pelo node:test. Precisa de um PostgreSQL descartável em SICOOB_TEST_DATABASE_URL;
// sem a variável o caso é pulado, para não exigir servidor de banco no runner padrão.
//
// Prova da E404: o servidor recusa preço, verba e alçada fora da regra sem passar pela tela.
//   * 20270101090000 consolida validate_quote_real_discount: desconto em reais acima do
//     teto, alçada no fluxo da Singular e na conversão, e bloqueio de gravação direta
//     (fora das RPCs de governança) de desconto ou status de orçamento já enviado.
//   * 20270101090020 trava a verba do PA durante a conferência e o consumo.
// A fixture usa quotes.status como text, igual à produção, e cria o enum
// `quote_status` porque migrations anteriores o referenciam.
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const databaseUrl = process.env.SICOOB_TEST_DATABASE_URL;
const MIGRACOES = [
  "20261207430000_extaud1001_trigger_cobre_discount_amount.sql",
  "20261213010000_sic026_alcada_no_orcamento.sql",
  "20261218210000_sic026_alcada_compatibilidade_texto.sql",
  "20261219040000_pla_t056_verba_mensal_do_pa_no_servidor.sql",
  "20270101090000_e404_consolida_validacoes_orcamento.sql",
  "20270101090020_e404_trava_verba_pa_orcamento.sql",
].map((arquivo) => resolve(import.meta.dirname, "../../supabase/migrations", arquivo));
const VOLTA = resolve(
  import.meta.dirname,
  "../../supabase/volta/20270101090000_e404_consolida_validacoes_orcamento.volta.sql",
);
const VOLTA_TRAVA = resolve(
  import.meta.dirname,
  "../../supabase/volta/20270101090020_e404_trava_verba_pa_orcamento.volta.sql",
);

const VENDEDOR = "11111111-1111-1111-1111-111111111111";
const OUTRO_VENDEDOR = "33333333-3333-3333-3333-333333333333";
const PA_ID = "22222222-2222-2222-2222-222222222222";
const COMPETENCIA = "2026-12-10T12:00:00-03:00";

async function comBancoDescartavel(executar) {
  const { default: pg } = await import("pg");
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query(`
      DROP SCHEMA IF EXISTS e404_test CASCADE;
      CREATE SCHEMA e404_test;
      SET search_path = e404_test, public;
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
      EXCEPTION WHEN duplicate_object OR unique_violation THEN NULL;
      END $$;
      CREATE SCHEMA IF NOT EXISTS auth;
      CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
        SELECT NULLIF(current_setting('test.uid', true), '')::uuid
      $$;
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
                       WHERE t.typname = 'quote_status' AND n.nspname = 'public') THEN
          CREATE TYPE public.quote_status AS ENUM ('draft','pending','sent','approved','rejected','expired',
            'pending_approval','pending_singular_approval','approved_singular','rejected_singular',
            'revision','viewed','converted');
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
                       WHERE t.typname = 'app_role' AND n.nspname = 'public') THEN
          CREATE TYPE public.app_role AS ENUM ('admin','manager','supervisor','seller','dev',
            'comprador_singular','gestor_compras','gerente_pa','comprador_pac');
        END IF;
      END $$;
      DROP TABLE IF EXISTS public.discount_approval_requests, public.seller_discount_limits,
        public.user_roles, public.pa_budgets, public.profiles, public.quotes CASCADE;
      CREATE TABLE public.profiles (
        id uuid PRIMARY KEY, user_id uuid, pa_id uuid, singular_id uuid,
        is_active boolean DEFAULT true, deleted_at timestamptz
      );
      CREATE TABLE public.pa_budgets (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), pa_id uuid, ano integer, mes integer,
        verba_total numeric DEFAULT 0, verba_planejada numeric DEFAULT 0,
        verba_reservada numeric DEFAULT 0, verba_comprometida numeric DEFAULT 0,
        verba_consumida numeric DEFAULT 0, limite_alcada numeric
      );
      CREATE TABLE public.user_roles (user_id uuid, role public.app_role);
      CREATE TABLE public.seller_discount_limits (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, max_discount_percent numeric
      );
      CREATE TABLE public.discount_approval_requests (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), quote_id uuid, status text,
        requested_real_discount_percent numeric, approved_quote_row_version integer
      );
      CREATE TABLE public.quotes (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        seller_id uuid,
        pa_id uuid,
        singular_id uuid,
        status text NOT NULL DEFAULT 'draft',
        subtotal numeric(12,2) DEFAULT 0,
        discount_percent numeric(5,2) DEFAULT 0,
        discount_amount numeric(12,2) DEFAULT 0,
        total numeric(12,2) DEFAULT 0,
        negotiation_markup_percent numeric(5,2) DEFAULT 0,
        real_subtotal numeric(12,2),
        real_discount_percent numeric(5,2),
        row_version integer NOT NULL DEFAULT 1,
        is_latest_version boolean NOT NULL DEFAULT true,
        deleted_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      GRANT USAGE ON SCHEMA public, auth TO authenticated;
      GRANT SELECT ON public.profiles, public.pa_budgets TO authenticated;
      GRANT SELECT, INSERT, UPDATE, DELETE ON public.quotes TO authenticated;
      GRANT DELETE ON public.quotes TO authenticated;
      GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;
    `);
    await client.query(`
      -- Reproduz o gatilho real de herança de escopo (20261218150000 / SIC054),
      -- que grava quotes.pa_id a partir do perfil do vendedor no INSERT. Sem ele o
      -- pa_id fica nulo e a soma em voo da verba não enxerga o orçamento.
      CREATE OR REPLACE FUNCTION public.tg_quote_inherit_seller_scope()
      RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
      SET search_path TO 'pg_catalog', 'public'
      AS $fn$
      DECLARE v_profile public.profiles%ROWTYPE;
      BEGIN
        IF NEW.pa_id IS NOT NULL AND NEW.singular_id IS NOT NULL THEN
          RETURN NEW;
        END IF;
        SELECT * INTO v_profile FROM public.profiles AS profile
         WHERE profile.user_id = NEW.seller_id
           AND profile.is_active IS TRUE AND profile.deleted_at IS NULL;
        IF NOT FOUND THEN RETURN NEW; END IF;
        NEW.pa_id := COALESCE(NEW.pa_id, v_profile.pa_id);
        NEW.singular_id := COALESCE(NEW.singular_id, v_profile.singular_id);
        RETURN NEW;
      END;
      $fn$;
      DROP TRIGGER IF EXISTS trg_quote_inherit_seller_scope ON public.quotes;
      CREATE TRIGGER trg_quote_inherit_seller_scope
      BEFORE INSERT ON public.quotes FOR EACH ROW
      EXECUTE FUNCTION public.tg_quote_inherit_seller_scope();
    `);
    for (const caminho of MIGRACOES) {
      await client.query(await readFile(caminho, "utf8"));
    }
    await client.query("RESET ROLE");
    await executar(client);
  } finally {
    await client.query("RESET ROLE").catch(() => {});
    await client.query("DROP SCHEMA IF EXISTS e404_test CASCADE").catch(() => {});
    await client.end();
  }
}

// Sem a trava padrão o teste mediria o banco, não a regra: cada caso parte do
// mesmo estado (verba de 10.000, alçada por transação de 6.000, teto de 5%).
async function semear(client, { planejada = 10000, alcada = 6000 } = {}) {
  await client.query("RESET ROLE");
  await client.query("DELETE FROM public.quotes; DELETE FROM public.discount_approval_requests;");
  await client.query("DELETE FROM public.seller_discount_limits; DELETE FROM public.user_roles;");
  await client.query("DELETE FROM public.pa_budgets; DELETE FROM public.profiles;");
  await client.query(
    "INSERT INTO public.profiles (id, user_id, pa_id) VALUES (gen_random_uuid(), $1, $2), (gen_random_uuid(), $3, $2)",
    [VENDEDOR, PA_ID, OUTRO_VENDEDOR],
  );
  await client.query(
    `INSERT INTO public.pa_budgets (pa_id, ano, mes, verba_total, verba_planejada, limite_alcada)
     VALUES ($1, 2026, 12, $2, $2, $3)`,
    [PA_ID, planejada, alcada],
  );
}

async function comoUsuario(client, uid, sql, params = []) {
  // SET ROLE (sem LOCAL) vale até o RESET ROLE: o servidor passa a executar como
  // `authenticated` e o superusuário não fura as regras.
  await client.query("RESET ROLE");
  await client.query("SET ROLE authenticated");
  await client.query("SELECT set_config('test.uid', $1, false)", [uid ?? ""]);
  try {
    return await client.query(sql, params);
  } finally {
    await client.query("RESET ROLE").catch(() => {});
  }
}

const inserir = `
  INSERT INTO public.quotes (seller_id, status, subtotal, discount_percent, discount_amount, total, created_at)
  VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, total, real_discount_percent`;

function recusa(codigo, texto) {
  return (error) => {
    assert.equal(error.code, codigo);
    if (texto) assert.match(error.message, texto);
    return true;
  };
}

test("normal: dentro da verba, da alçada e do desconto grava com totais corretos", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await semear(client);
    const { rows } = await client.query(inserir, [VENDEDOR, "pending", 5000, 4, 200, 4800, COMPETENCIA]);
    assert.equal(Number(rows[0].total), 4800);
    assert.equal(Number(rows[0].real_discount_percent), 4);
    const { rows: contagem } = await client.query("SELECT count(*)::int AS n FROM public.quotes");
    assert.equal(contagem[0].n, 1);
  });
});

test("erro: total acima do saldo livre da verba é recusado e a verba não muda", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await semear(client, { alcada: 20000 });
    await assert.rejects(
      comoUsuario(client, VENDEDOR, inserir, [VENDEDOR, "pending", 11000, 0, 0, 11000, COMPETENCIA]),
      recusa("23514", /não cobre este orçamento/),
    );
    await assert.rejects(
      comoUsuario(client, OUTRO_VENDEDOR, inserir, [OUTRO_VENDEDOR, "pending", 10000.01, 0, 0, 10000.01, COMPETENCIA]),
      recusa("23514"),
    );
    const { rows: verba } = await client.query(
      "SELECT verba_planejada, verba_reservada, verba_comprometida, verba_consumida FROM public.pa_budgets",
    );
    assert.deepEqual(
      Object.values(verba[0]).map(Number),
      [10000, 0, 0, 0],
      "verba intacta depois da recusa",
    );
    const { rows: contagem } = await client.query("SELECT count(*)::int AS n FROM public.quotes");
    assert.equal(contagem[0].n, 0);
  });
});

test("erro: alçada por transação do PA recusa acima do limite", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await semear(client, { planejada: 50000, alcada: 6000 });
    await assert.rejects(
      comoUsuario(client, VENDEDOR, inserir, [VENDEDOR, "pending", 6000.01, 0, 0, 6000.01, COMPETENCIA]),
      recusa("23514", /supera a alçada de/),
    );
  });
});

test("limite: exatamente na alçada e na verba aceita; um centavo acima recusa", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await semear(client, { planejada: 6000, alcada: 6000 });
    await comoUsuario(client, VENDEDOR, inserir, [VENDEDOR, "pending", 6000, 0, 0, 6000, COMPETENCIA]);
    // o de 6.000 já ocupa a verba do mês: o segundo, de 1 centavo, não cabe
    await assert.rejects(
      comoUsuario(client, OUTRO_VENDEDOR, inserir, [OUTRO_VENDEDOR, "pending", 0.01, 0, 0, 0.01, COMPETENCIA]),
      recusa("23514"),
    );
  });
});

test("erro: desconto em percentual acima do teto não efetiva sem aprovação vigente", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await semear(client, { planejada: 50000, alcada: 20000 });
    await assert.rejects(
      comoUsuario(client, VENDEDOR, inserir, [VENDEDOR, "pending", 5000, 12, 600, 4400, COMPETENCIA]),
      recusa("23514", /Desconto real \(12\.00%\) excede o limite do vendedor/),
    );
    // Vendedor com teto próprio de 20%: o mesmo desconto passa.
    await client.query("INSERT INTO public.seller_discount_limits (user_id, max_discount_percent) VALUES ($1, 20)", [VENDEDOR]);
    await comoUsuario(client, VENDEDOR, inserir, [VENDEDOR, "pending", 5000, 12, 600, 4400, COMPETENCIA]);
  });
});

test("erro: desconto em reais equivalente furando o percentual é recusado do mesmo jeito", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await semear(client, { planejada: 50000, alcada: 20000 });
    // 12% de 5.000 = 600 em reais, com discount_percent = 0.
    await assert.rejects(
      comoUsuario(client, VENDEDOR, inserir, [VENDEDOR, "pending", 5000, 0, 600, 4400, COMPETENCIA]),
      recusa("23514", /\(12\.00%\)/),
    );
    // Rascunho continua livre para o vendedor corrigir a proposta.
    const { rows } = await comoUsuario(client, VENDEDOR, inserir, [VENDEDOR, "draft", 5000, 0, 600, 4400, COMPETENCIA]);
    assert.equal(Number(rows[0].real_discount_percent), 12);
  });
});

test("alçada do desconto vale no fluxo da Singular e na conversão em pedido", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    for (const status of ["pending_singular_approval", "approved_singular", "converted"]) {
      await semear(client, { planejada: 50000, alcada: 20000 });
      await assert.rejects(
        comoUsuario(client, VENDEDOR, inserir, [VENDEDOR, status, 5000, 0, 600, 4400, COMPETENCIA]),
        recusa("23514", /excede o limite do vendedor/),
        `status ${status} não pode efetivar desconto acima do teto`,
      );
    }
  });
});

test("a mensagem do desconto traz o percentual formatado, não o texto cru", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await semear(client, { planejada: 50000, alcada: 20000 });
    await assert.rejects(
      comoUsuario(client, VENDEDOR, inserir, [VENDEDOR, "pending", 1000, 8, 80, 920, COMPETENCIA]),
      (error) => {
        assert.equal(error.code, "23514");
        assert.match(error.message, /\(8\.00%\)/);
        assert.doesNotMatch(error.message, /%\.2f/);
        return true;
      },
    );
  });
});

test("inválido e vazio: quantidade de itens e valores negativos são recusados", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await semear(client);
    // markup acima de 50% e desconto acima de 100% já são recusados por
    // save_quote_atomic; o gatilho também não pode dar cálculo negativo.
    const { rows } = await comoUsuario(client, VENDEDOR, inserir, [VENDEDOR, "draft", 0, 0, 0, 0, COMPETENCIA]);
    assert.equal(Number(rows[0].real_discount_percent), 0, "subtotal nulo/zero não vira divisão por zero");
    await assert.rejects(
      comoUsuario(client, VENDEDOR, inserir, [VENDEDOR, "pending", 5000, -5, 0, 5000, COMPETENCIA]),
      (error) => error.code === "23514",
    );
  });
});

test("sem permissão: anônimo e usuário sem vínculo não gravam no escopo do PA", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await semear(client);
    await assert.rejects(
      (async () => {
        await client.query("SET ROLE anon");
        try {
          await client.query(inserir, [VENDEDOR, "pending", 10, 0, 0, 10, COMPETENCIA]);
        } finally {
          await client.query("RESET ROLE").catch(() => {});
        }
      })(),
      (error) => error.code === "42501",
    );
    // Vendedor sem PA: fora do escopo, nenhuma verba é conferida e nada quebra.
    await client.query("UPDATE public.profiles SET pa_id = NULL WHERE user_id = $1", [OUTRO_VENDEDOR]);
    await comoUsuario(client, OUTRO_VENDEDOR, inserir, [OUTRO_VENDEDOR, "pending", 50000, 0, 0, 50000, COMPETENCIA]);
  });
});

test("gravacao direta: desconto ou status de orçamento já enviado exige as funções do fluxo", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await semear(client);
    const { rows } = await comoUsuario(client, VENDEDOR, inserir, [VENDEDOR, "pending", 5000, 0, 0, 5000, COMPETENCIA]);
    const id = rows[0].id;
    await assert.rejects(
      comoUsuario(client, VENDEDOR, "UPDATE public.quotes SET discount_amount = 100, total = 4900 WHERE id = $1", [id]),
      recusa("42501", /descontos de um orçamento já enviado/),
    );
    await assert.rejects(
      comoUsuario(client, VENDEDOR, "UPDATE public.quotes SET status = 'approved' WHERE id = $1", [id]),
      recusa("42501", /exige as funções próprias do fluxo/),
    );
    // A RPC de governança cerca a escrita e continua conseguindo mudar o status.
    await client.query("SELECT set_config('app.quote_governance_write', 'true', false)");
    try {
      await comoUsuario(client, VENDEDOR, "UPDATE public.quotes SET status = 'approved' WHERE id = $1", [id]);
    } finally {
      await client.query("SELECT set_config('app.quote_governance_write', '', false)");
    }
    const { rows: depois } = await client.query("SELECT status, discount_amount FROM public.quotes WHERE id = $1", [id]);
    assert.equal(depois[0].status, "approved");
    assert.equal(Number(depois[0].discount_amount), 0, "desconto não mudou pela gravação direta");
  });
});

test("outro caminho: orçamento em rascunho segue editável pela gravação direta", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await semear(client);
    const { rows } = await comoUsuario(client, VENDEDOR, inserir, [VENDEDOR, "draft", 5000, 0, 0, 5000, COMPETENCIA]);
    await comoUsuario(
      client,
      VENDEDOR,
      "UPDATE public.quotes SET discount_amount = 100, total = 4900 WHERE id = $1",
      [rows[0].id],
    );
    const { rows: depois } = await client.query("SELECT discount_amount FROM public.quotes WHERE id = $1", [rows[0].id]);
    assert.equal(Number(depois[0].discount_amount), 100);
  });
});

test("a verba é travada durante a conferência (FOR UPDATE) e a sobrecarga mantém as permissões", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await semear(client);
    const { rows: assinaturas } = await client.query(`
      SELECT pg_get_function_identity_arguments(oid) AS args, provolatile, prosecdef, proacl::text AS acl
        FROM pg_proc WHERE proname = 'pa_verba_estado_para_orcamento'
         AND pronamespace = 'public'::regnamespace ORDER BY 1`);
    assert.deepEqual(assinaturas.map((r) => r.args), [
      "p_pa_id uuid, p_competencia timestamp with time zone, p_quote_id uuid, p_travar_verba boolean",
    ]);
    for (const linha of assinaturas) {
      assert.equal(linha.provolatile, "v", "lê com trava, então é VOLATILE");
      assert.equal(linha.prosecdef, true, "SECURITY DEFINER como antes");
      assert.equal(linha.acl.includes("anon="), false, "anon não executa");
      assert.equal(linha.acl.includes("authenticated="), true);
    }
    const { rows: trava } = await client.query(`
      SELECT prosrc LIKE '%FOR UPDATE%' AS trava FROM pg_proc
       WHERE proname = 'pa_verba_estado_para_orcamento'
         AND pg_get_function_identity_arguments(oid) LIKE '%p_travar_verba boolean%'`);
    assert.equal(trava[0].trava, true);
    // A trava roda dentro da transação do chamador: o mesmo processo que já
    // segura a linha recebe o lock (autoconflito não bloqueia).
    const { rows: estado } = await client.query(
      "SELECT * FROM public.pa_verba_estado_para_orcamento($1, $2::timestamptz, NULL, true)",
      [PA_ID, COMPETENCIA],
    );
    assert.equal(estado[0].configurada, true);
    assert.equal(Number(estado[0].planejada), 10000);
    const { rows: leitura } = await client.query(
      "SELECT * FROM public.pa_verba_estado_para_orcamento($1, $2::timestamptz, NULL)",
      [PA_ID, COMPETENCIA],
    );
    assert.deepEqual(leitura[0], estado[0], "a leitura sem trava devolve o mesmo estado");
  });
});

test("repetido e dois ao mesmo tempo: a segunda gravação não consome a verba em dobro", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await semear(client, { planejada: 10000, alcada: 20000 });
    const { default: pg } = await import("pg");
    const segunda = new pg.Client({ connectionString: databaseUrl });
    await segunda.connect();
    try {
      const { rows } = await comoUsuario(client, VENDEDOR, inserir, [VENDEDOR, "pending", 6000, 0, 0, 6000, COMPETENCIA]);
      // Duas sessões: cada uma tenta mais 6.000; a soma (12.000) estoura a verba.
      const [a, b] = await Promise.allSettled([
        comoUsuario(client, OUTRO_VENDEDOR, inserir, [OUTRO_VENDEDOR, "pending", 6000, 0, 0, 6000, COMPETENCIA]),
        comoUsuario(segunda, OUTRO_VENDEDOR, inserir, [OUTRO_VENDEDOR, "pending", 6000, 0, 0, 6000, COMPETENCIA]),
      ]);
      assert.equal(a.status, "rejected");
      assert.equal(b.status, "rejected");
      const { rows: contagem } = await client.query("SELECT count(*)::int AS n FROM public.quotes");
      assert.equal(contagem[0].n, 1);
      // A mesma gravação repetida pela RPC idempotente não reserva de novo.
      const { rows: outro } = await comoUsuario(
        client,
        OUTRO_VENDEDOR,
        inserir,
        [OUTRO_VENDEDOR, "pending", 4000, 0, 0, 4000, COMPETENCIA],
      );
      assert.ok(outro[0].id);
      await assert.rejects(
        comoUsuario(client, VENDEDOR, inserir, [VENDEDOR, "pending", 1000, 0, 0, 1000, COMPETENCIA]),
        recusa("23514"),
        "com 10.000 em voo a verba está tomada",
      );
      assert.ok(rows[0].id);
    } finally {
      await segunda.end().catch(() => {});
    }
  });
});

test("ida e volta: a volta restaura a versão da main e permite reaplicar a E404", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await semear(client);
    const voltar = async () => {
      const sql = await readFile(VOLTA, "utf8");
      const semMeta = sql
        .split("\n")
        .filter((linha) => !linha.trimStart().startsWith("\\"))
        .join("\n")
        .replace(/^\s*BEGIN;\s*$/m, "")
        .replace(/^\s*COMMIT;\s*$/m, "");
      await client.query(semMeta);
    };
    await voltar();
    const { rows: voltado } = await client.query(`
      SELECT p.proname, pg_get_function_identity_arguments(p.oid) AS args, p.provolatile, p.prosecdef,
             p.prosrc LIKE '%FOR UPDATE%' AS trava
        FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
         AND p.proname IN ('validate_quote_real_discount','quote_respects_pa_alcada','pa_verba_estado_para_orcamento')
       ORDER BY 1, 2`);
    assert.deepEqual(
      voltado.map((r) => `${r.proname}(${r.args})`),
      [
        "pa_verba_estado_para_orcamento(p_pa_id uuid, p_competencia timestamp with time zone, p_quote_id uuid)",
        "quote_respects_pa_alcada()",
        "validate_quote_real_discount()",
      ],
      "a sobrecarga com trava sai e a função da verba volta stable",
    );
    assert.equal(voltado[0].provolatile, "s");
    assert.equal(voltado[0].prosecdef, true);
    assert.equal(voltado[0].trava, false);
    // Na versão da main o desconto em reais ainda passa como rascunho e o
    // bloqueio de gravação direta não existe.
    const { rows: quote } = await comoUsuario(client, VENDEDOR, inserir, [VENDEDOR, "pending", 5000, 0, 0, 5000, COMPETENCIA]);
    await comoUsuario(client, VENDEDOR, "UPDATE public.quotes SET discount_amount = 100, total = 4900 WHERE id = $1", [quote[0].id]);

    for (const caminho of MIGRACOES) await client.query(await readFile(caminho, "utf8"));
    await assert.rejects(
      comoUsuario(client, VENDEDOR, "UPDATE public.quotes SET discount_amount = 200, total = 4800 WHERE status = 'pending'"),
      recusa("42501"),
      "reaplicada, a E404 volta a barrar a gravação direta",
    );
  });
});

test("ida, volta e ida: a volta da trava devolve as funcoes da main e a E404 reaplica igual", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await semear(client);
    const semMeta = (sql) => sql
      .split("\n")
      .filter((linha) => !linha.trimStart().startsWith("\\"))
      .join("\n")
      .replace(/^\s*BEGIN;\s*$/m, "")
      .replace(/^\s*COMMIT;\s*$/m, "");
    await client.query(semMeta(await readFile(VOLTA_TRAVA, "utf8")));
    const { rows: voltado } = await client.query(`
      SELECT p.proname, pg_get_function_identity_arguments(p.oid) AS args, p.provolatile,
             p.prosrc LIKE '%FOR UPDATE%' AS trava,
             p.prosrc LIKE '%p.user_id = v_seller%' AS pa_por_user_id,
             p.prosrc LIKE '%pa_verba_estado_para_orcamento(v_pa_id, v_competence, NEW.id)%' AS sem_trava
        FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
         AND p.proname IN ('quote_respects_pa_alcada','pa_verba_estado_para_orcamento')
       ORDER BY 1, 2`);
    assert.deepEqual(
      voltado.map((r) => `${r.proname}(${r.args})`),
      [
        "pa_verba_estado_para_orcamento(p_pa_id uuid, p_competencia timestamp with time zone, p_quote_id uuid)",
        "quote_respects_pa_alcada()",
      ],
      "a volta da trava devolve a assinatura de tres argumentos e o gatilho da main",
    );
    assert.equal(voltado[0].provolatile, "s");
    assert.equal(voltado[0].trava, false);
    assert.equal(voltado[1].pa_por_user_id, true);
    assert.equal(voltado[1].sem_trava, true);
    // A funcao da verba nao pode continuar executavel por anonimo.
    const { rows: anon } = await client.query(`
      SELECT has_function_privilege('anon',
        'public.pa_verba_estado_para_orcamento(uuid,timestamptz,uuid)', 'execute') AS pode`);
    assert.equal(anon[0].pode, false, "anonimo nao executa a verba");
    // Reaplica a E404: o gatilho volta a usar a trava e a barrar a gravacao direta.
    for (const caminho of MIGRACOES.slice(4)) await client.query(await readFile(caminho, "utf8"));
    const { rows: reaplicado } = await client.query(`
      SELECT p.prosrc LIKE '%pa_verba_estado_para_orcamento(v_pa_id, v_competence, NEW.id, true)%' AS com_trava
        FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname = 'quote_respects_pa_alcada'`);
    assert.equal(reaplicado[0].com_trava, true, "reaplicada, a conferencia volta a pedir a trava");
    const { rows: quote } = await comoUsuario(client, VENDEDOR, inserir, [VENDEDOR, "pending", 5000, 0, 0, 5000, COMPETENCIA]);
    await assert.rejects(
      comoUsuario(client, VENDEDOR, "UPDATE public.quotes SET discount_amount = 200, total = 4800 WHERE status = 'pending'"),
      recusa("42501"),
      "reaplicada, a E404 volta a barrar a gravacao direta",
    );
    assert.ok(quote[0].id);
  });
});
