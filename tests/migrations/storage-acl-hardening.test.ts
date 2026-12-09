import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  "supabase/migrations/20261118130000_harden_storage_and_public_favorites_acl.sql",
  "utf8",
);
const applicator = readFileSync("scripts/db/apply-sicoob-migrations.mjs", "utf8");
const originalFileName = "20261016180000_harden_storage_and_public_favorites_acl.sql";

describe("hardening de Storage e ACL pública", () => {
  it("revisa explicitamente apenas as assinaturas públicas por token", () => {
    expect(migration).toContain("public.get_sicoob_invitation(text)");
    expect(migration).toContain("public.get_public_favorite_list(text)");
    expect(migration).toContain("public.get_public_favorite_reactions(text,text)");
    expect(migration).toContain("OR EXISTS (SELECT 1 FROM public.audit_security_definer_acl())");
  });

  it("remove policies amplas e iguala DELETE ao escopo de SELECT", () => {
    expect(migration).toContain('DROP POLICY IF EXISTS "Public Access to Proposals"');
    expect(migration).toContain('DROP POLICY IF EXISTS "Authenticated users can upload proposals"');
    expect(migration).toContain('DROP POLICY IF EXISTS "Authenticated users can delete proposals"');
    expect(migration).toContain('CREATE POLICY "proposals_quote_scope_delete"');
    expect(migration).toContain('CREATE POLICY "proposals_quote_scope_delete" ON storage.objects');
    expect(migration).toContain("v_proposals_delete NOT LIKE '%can_manage_quote_scope%'");
    expect(migration).toContain("AND policyname = 'proposals_quote_scope_delete'");
    expect(migration).toContain("AND policyname = 'proposals_quote_scope_select'");
  });

  it("autoriza a quarentena pelo RBAC canônico sem e-mail ou JWT", () => {
    const policy = migration.slice(
      migration.indexOf('CREATE POLICY "Supervisores podem visualizar quarentena"'),
      migration.indexOf("DO $assert$"),
    );
    expect(policy).toContain("public.is_supervisor_or_above((SELECT auth.uid()))");
    expect(policy).not.toMatch(/email|auth\.jwt/i);
  });

  it("agenda o health-check apenas com Vault válido e restringe RPCs operacionais", () => {
    expect(migration).toContain("public.dispatch_sicoob_connections_health_check()");
    expect(migration).toContain("public.get_connections_hub_operational_evidence()");
    expect(migration).toContain("'7,22,37,52 * * * *'");
    expect(migration).toContain("sicoob_project_url");
    expect(migration).toContain("sicoob_internal_function_secret");
    expect(migration).toContain("net.http_post");
    expect(migration).toContain("FROM PUBLIC, anon, authenticated");
    expect(migration).toContain("TO service_role");
  });

  it("expõe evidência dos dois crons de webhook e quatro triggers esperados", () => {
    for (const expected of [
      "webhook-retry-failed",
      "webhook-logs-cleanup-daily",
      "trg_dispatch_webhook_quotes",
      "trg_dispatch_webhook_orders",
      "trg_dispatch_webhook_discount",
      "trg_dispatch_webhook_kit_share",
    ]) {
      expect(migration).toContain(expected);
    }
  });

  it("mantém a migration no aplicador allowlisted sob o nome renumerado", () => {
    expect(applicator).toContain(
      'file: "supabase/migrations/20261118130000_harden_storage_and_public_favorites_acl.sql"',
    );
    // A recuperação renumerou o arquivo: o cabeçalho preserva o vínculo com o
    // original da PR #119 para a auditoria de migrations.
    expect(migration).toContain(originalFileName);
    expect(migration).toContain("Arquivo original:");
  });

  it("fecha buckets públicos e falha fechado no guard de exposição", () => {
    expect(migration).toContain("FROM storage.buckets WHERE id = 'proposals'");
    expect(migration).toContain("FROM storage.buckets WHERE id = 'quarantine'");
    expect(migration).toContain("IS DISTINCT FROM false");
  });
});
