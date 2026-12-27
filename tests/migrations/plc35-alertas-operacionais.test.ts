import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  "supabase/migrations/20261216230000_plc35_alertas_operacionais.sql",
  "utf8",
);
const applicator = readFileSync("scripts/db/apply-sicoob-migrations.mjs", "utf8");

/** Recorta o corpo de uma funcao PL/pgSQL da migration. */
function corpo(nome: string): string {
  const inicio = migration.indexOf(`CREATE OR REPLACE FUNCTION public.${nome}()`);
  expect(inicio, `funcao ${nome} ausente na migration`).toBeGreaterThan(-1);
  const fim = migration.indexOf("$function$;", inicio);
  return migration.slice(inicio, fim);
}

describe("PLC-35 alertas operacionais", () => {
  it("esta registrada na allowlist do aplicador oficial", () => {
    expect(applicator).toContain(
      'file: "supabase/migrations/20261216230000_plc35_alertas_operacionais.sql"',
    );
  });

  it("expõe apenas service_role, nunca PUBLIC ou anon", () => {
    for (const nome of ["check_rls_denials", "check_cron_jobs_failing"]) {
      expect(migration).toContain(`REVOKE ALL ON FUNCTION public.${nome}() FROM PUBLIC;`);
      expect(migration).toContain(`GRANT EXECUTE ON FUNCTION public.${nome}() TO service_role;`);
      expect(migration).not.toMatch(new RegExp(`GRANT EXECUTE ON FUNCTION public\\.${nome}\\(\\) TO (anon|authenticated)`));
    }
  });

  it("fixa search_path nas duas funcoes SECURITY DEFINER", () => {
    for (const nome of ["check_rls_denials", "check_cron_jobs_failing"]) {
      const f = corpo(nome);
      expect(f).toContain("SECURITY DEFINER");
      expect(f).toContain("SET search_path TO 'pg_catalog', 'public'");
    }
  });

  it("só alerta acima do piso de amostra, para não virar ruído", () => {
    const rls = corpo("check_rls_denials");
    expect(rls).toContain("interval '15 minutes'");
    expect(rls).toContain("v_minimo bigint := 25");
    expect(rls).toContain("HAVING count(*) >= v_minimo");

    // Um job que falhou uma vez pode ser retentativa; duas na mesma hora não é acaso.
    const cron = corpo("check_cron_jobs_failing");
    expect(cron).toContain("interval '1 hour'");
    expect(cron).toContain("d.status = 'failed'");
    expect(cron).toContain("HAVING count(*) >= 2");
  });

  it("deduplica por incident_key dentro da mesma janela", () => {
    const rls = corpo("check_rls_denials");
    expect(rls).toContain("n.metadata ->> 'incident_key' = 'rls_denial_burst:' || v_table");
    expect(rls).toContain("n.created_at > now() - v_janela");

    const cron = corpo("check_cron_jobs_failing");
    expect(cron).toContain("n.metadata ->> 'incident_key' = 'cron_job_failing:' || v_job");
    expect(cron).toContain("n.created_at > now() - v_janela");
  });

  it("notifica administradores pelo canal canônico workspace_notifications", () => {
    const rls = corpo("check_rls_denials");
    expect(rls).toContain("INSERT INTO public.workspace_notifications");
    expect(rls).toContain("FROM public.user_roles ur");
    expect(rls).toContain("ur.role::text = 'admin'");
    expect(rls).toContain("'security'");
    expect(rls).toContain("'/admin/seguranca'");

    const cron = corpo("check_cron_jobs_failing");
    expect(cron).toContain("INSERT INTO public.workspace_notifications");
    expect(cron).toContain("ur.role::text = 'admin'");
    expect(cron).toContain("'system'");
  });

  it("trunca a mensagem de erro do cron em vez de despejar o log inteiro", () => {
    expect(corpo("check_cron_jobs_failing")).toContain("left(v_msg, 300)");
  });

  it("devolve o que encontrou para diagnóstico manual", () => {
    expect(corpo("check_rls_denials")).toContain("'tabelas_com_negacao', v_abertos");
    expect(corpo("check_cron_jobs_failing")).toContain("'jobs_com_falha', v_abertos");
  });

  it("agenda os dois monitores por pg_cron e tolera projeto sem a extensão", () => {
    expect(migration).toContain("'*/15 * * * *'");
    expect(migration).toContain("$cron$SELECT public.check_rls_denials();$cron$");
    expect(migration).toContain("'7 * * * *'");
    expect(migration).toContain("$cron$SELECT public.check_cron_jobs_failing();$cron$");

    // Reexecução da migration não pode falhar nem duplicar job.
    expect(migration).toContain("cron.unschedule('sicoob-rls-denial-health')");
    expect(migration).toContain("cron.unschedule('sicoob-cron-job-health')");
    expect(migration).toContain("IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron')");
    expect(migration).toContain("RAISE WARNING 'pg_cron ausente");
  });
});
