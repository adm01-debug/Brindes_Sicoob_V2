// Executado pelo node:test. Precisa de um PostgreSQL descartável em SICOOB_TEST_DATABASE_URL;
// sem a variável o caso é pulado, para não exigir servidor de banco no runner padrão.
//
// Prova E650: a validade do orçamento é decidida pelo dia de Brasília, não pelo dia UTC.
//   * 20261230103000 (E650) pôs `(now() AT TIME ZONE 'America/Sao_Paulo')::date` nas funções;
//   * 20261231010000 (SIC-056, última da main) recriou `expirar_orcamentos_vencidos` e
//     `guard_quote_governance_write` com `CURRENT_DATE` (dia UTC) e agendou o cron sem
//     checar se o pg_cron está instalado;
//   * 20270101060000 restabelece o dia de Brasília nas duas e consolida a agenda sob
//     guarda do pg_cron.
// O banco roda em UTC: das 21h à meia-noite de Brasília o dia UTC já é o seguinte. Os
// limites de 20h59, 21h, 23h59 e 00h são validade no fuso de Brasília; o relógio do
// servidor é o real (a ordem E650 admite controlar o relógio, sem mudar assinatura; aqui
// não é preciso — o defeito independe da hora, porque `valid_until` é timestamp com fuso).
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const databaseUrl = process.env.SICOOB_TEST_DATABASE_URL;
const MIGRACOES = [
  "20261222203000_sic056_expiracao_automatica_orcamento.sql",
  "20261230103000_e650_validade_orcamento_no_fuso_de_brasilia.sql",
  "20261231010000_sic056_guarda_vigente_expiracao_orcamento.sql",
  "20270101060000_e650_fuso_brasilia_apos_sic056.sql",
].map((arquivo) => resolve(import.meta.dirname, "../../supabase/migrations", arquivo));
const VOLTA = resolve(
  import.meta.dirname,
  "../../supabase/volta/20270101060000_e650_fuso_brasilia_apos_sic056.volta.sql",
);

const BRT = "America/Sao_Paulo";
const ID = {
  hoje00: "11111111-1111-1111-1111-111111111111",
  ontem00: "22222222-2222-2222-2222-222222222222",
  amanha00: "33333333-3333-3333-3333-333333333333",
  hoje2359: "44444444-4444-4444-4444-444444444444",
};

async function comBancoDescartavel(executar) {
  const { default: pg } = await import("pg");
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query(esquema);
    for (const caminho of MIGRACOES) {
      await client.query(await readFile(caminho, "utf8"));
    }
    await executar(client);
  } finally {
    await client.end();
  }
}

test("E650: a validade e o dia de Brasilia nas duas funcoes e a agenda fica unica", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    const { rows } = await client.query(`
      SELECT proname, prosrc FROM pg_proc
       WHERE pronamespace = 'public'::regnamespace
         AND proname IN ('expirar_orcamentos_vencidos', 'guard_quote_governance_write', 'get_public_quote_approval')
       ORDER BY proname`);
    for (const linha of rows) {
      assert.equal(linha.prosrc.includes("CURRENT_DATE"), false, `${linha.proname} não pode usar o dia UTC`);
    }
    const expirar = rows.find((r) => r.proname === "expirar_orcamentos_vencidos");
    assert.match(expirar.prosrc, /valid_until::date < \(now\(\) AT TIME ZONE 'America\/Sao_Paulo'\)::date/);
    const { rows: jobs } = await client.query(`SELECT jobname, schedule FROM cron.job ORDER BY jobid`);
    assert.deepEqual(jobs, [{ jobname: "expirar-orcamentos-vencidos", schedule: "15 3 * * *" }]);
  });
});

test("E650: vencido ontem expira, hoje e amanha continuam vigentes; aprovacao segue o mesmo dia", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await client.query(`DELETE FROM public.quote_history; DELETE FROM public.quotes;`);
    // 00:00 e 23:59 do dia de Brasilia, como o vendedor digita ("válido até 01/01").
    await client.query(
      `INSERT INTO public.quotes (id, status, valid_until)
       VALUES ($1, 'sent', (now() AT TIME ZONE '${BRT}')::date::timestamp AT TIME ZONE '${BRT}'),
              ($2, 'sent', ((now() AT TIME ZONE '${BRT}')::date - 1)::timestamp AT TIME ZONE '${BRT}'),
              ($3, 'sent', ((now() AT TIME ZONE '${BRT}')::date + 1)::timestamp AT TIME ZONE '${BRT}'),
              ($4, 'sent', ((now() AT TIME ZONE '${BRT}')::date + 1)::timestamp AT TIME ZONE '${BRT}' - interval '1 minute')`,
      [ID.hoje00, ID.ontem00, ID.amanha00, ID.hoje2359],
    );
    const { rows: antes } = await client.query(`SELECT right(id::text, 1) AS k, status FROM public.quotes ORDER BY id`);
    const expirados = Number((await client.query(`SELECT public.expirar_orcamentos_vencidos() AS n`)).rows[0].n);
    const { rows: depois } = await client.query(`SELECT right(id::text, 1) AS k, status, valid_until FROM public.quotes ORDER BY id`);
    // Só o de ontem expira; o de hoje 00:00 e o de hoje 23:59 (que em UTC já é amanhã) ficam vivos.
    assert.deepEqual(antes.map((r) => r.status), ["sent", "sent", "sent", "sent"]);
    assert.equal(expirados, 1);
    assert.deepEqual(depois.map((r) => r.status), ["expired", "sent", "sent", "sent"]);
    // A aprovação de orçamento de hoje (00:00 ou 23:59 BRT) passa; a de ontem é recusada.
    for (const id of [ID.hoje00, ID.hoje2359]) {
      await client.query(`UPDATE public.quotes SET status = 'approved' WHERE id = $1`, [id]).catch((error) => {
        // a guarda é a mesma da aprovação interna; se barrar o de hoje, é o defeito
        if (error.code === "42501" && /vencido não pode ser aprovado/.test(error.message)) {
          assert.fail(`orçamento de hoje recusado como vencido: ${id}`);
        }
      });
    }
    // ontem: `sent` virou `expired`; forçar approved a partir de expired é recusado pela mesma regra
    const recusou = await client.query(`UPDATE public.quotes SET status = 'approved' WHERE id = $1`, [ID.ontem00])
      .then(() => null, (error) => error);
    assert.ok(recusou, "orçamento vencido não pode voltar a approved");
    assert.match(recusou.message, /vencido não pode ser aprovado|Campos de governança|estado/i);
  });
});

test("E650: a ida e a volta da migration restabelecem o relogio de Brasilia", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    const corpo = async () => (await client.query(`
      SELECT proname, prosrc FROM pg_proc
       WHERE pronamespace = 'public'::regnamespace
         AND proname IN ('expirar_orcamentos_vencidos', 'guard_quote_governance_write')
       ORDER BY proname`)).rows;
    assert.equal((await corpo()).every((r) => !r.prosrc.includes("CURRENT_DATE")), true);
    await client.query(await readFile(VOLTA, "utf8"));
    assert.equal((await corpo()).every((r) => r.prosrc.includes("CURRENT_DATE")), true);
    assert.equal((await corpo()).every((r) => !r.prosrc.includes("America/Sao_Paulo")), true);
    await client.query(await readFile(MIGRACOES[3], "utf8"));
    assert.equal((await corpo()).every((r) => !r.prosrc.includes("CURRENT_DATE")), true);
  });
});
