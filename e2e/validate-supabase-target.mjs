import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const CANONICAL_PROJECT_IDS = new Set([
  "cfmzkthhgliqelozlmwu", // banco oficial do Sicoob
  "doufsxqlfjyuvxuezpln", // catálogo de produtos
]);

function isCanonical(projectId, supabaseUrl) {
  if (CANONICAL_PROJECT_IDS.has(projectId)) return true;
  if (!supabaseUrl) return false;
  try {
    const host = new URL(supabaseUrl).hostname.match(/^([a-z0-9-]+)\.supabase\.co$/)?.[1];
    return host ? CANONICAL_PROJECT_IDS.has(host) : false;
  } catch {
    return false;
  }
}

export function validateSupabaseTarget(urlValue, projectId) {
  if (!urlValue || !projectId) return "missing_target";

  try {
    const target = new URL(urlValue);
    const hostProjectId = target.hostname.match(/^([a-z0-9-]+)\.supabase\.co$/)?.[1];
    if (target.protocol !== "https:" || !hostProjectId || hostProjectId !== projectId) {
      return "project_ref_mismatch";
    }
  } catch {
    return "invalid_url";
  }

  // Ref e URL podem apontar para produção juntos: a URL é a segunda trava.
  if (isCanonical(projectId, urlValue)) return "canonical_project";

  return null;
}

if (import.meta.main) {
  const url = process.env.E2E_SUPABASE_URL;
  const projectId = process.env.E2E_SUPABASE_PROJECT_ID;

  if (isCanonical(projectId, url) || isCanonical(process.env.VITE_SUPABASE_PROJECT_ID, process.env.VITE_SUPABASE_URL)) {
    console.error(
      "::error title=Projeto E2E não isolado::O banco Sicoob e o catálogo de produtos são bloqueados como destino de teste; configure o projeto dedicado de homologação.",
    );
    process.exitCode = 1;
  } else if (validateSupabaseTarget(url, projectId)) {
    console.error(
      "::error title=Projeto E2E não isolado::Configure uma URL HTTPS que corresponda ao project ref dedicado de homologação.",
    );
    process.exitCode = 1;
  }
}