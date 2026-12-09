import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync("supabase/functions/error-monitor/index.ts", "utf8");
const columnsOfWorkspaceNotifications = readFileSync("src/integrations/supabase/types.ts", "utf8");

describe("error-monitor: alerta aos administradores", () => {
  it("grava o texto na coluna `message` de workspace_notifications", () => {
    const start = columnsOfWorkspaceNotifications.indexOf("workspace_notifications: {");
    const insertBlock = columnsOfWorkspaceNotifications.slice(
      columnsOfWorkspaceNotifications.indexOf("Insert: {", start),
      columnsOfWorkspaceNotifications.indexOf("Update: {", start),
    );
    expect(insertBlock).toMatch(/\bmessage: string\b/);
    expect(insertBlock).not.toMatch(/\bcontent\b/);
    expect(source).toMatch(/\.insert\(\{[^}]*\bmessage:/s);
    expect(source).not.toMatch(/\bcontent: `/);
  });

  it("não ignora a falha do insert (antes o erro sumia e ninguém era avisado)", () => {
    expect(source).toMatch(/const \{ error: insertError \} = await supabaseClient\s*\.from\('workspace_notifications'\)/);
    expect(source).toContain("alert_insert_failed");
  });
});
