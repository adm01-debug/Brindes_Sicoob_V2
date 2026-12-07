/**
 * Fixture determinística de empresa para os fluxos que exigem carrinho ativo
 * (QA-18). Os specs de carrinho pulavam quando o diretório de clientes vinha
 * vazio, e o skip escondia a regressão real do caminho "Gerar Orçamento".
 *
 * Aqui a empresa vem do CRM externo (Singu V2) — a fonte única do diretório de
 * clientes — e o carrinho é criado no Supabase de QA como o próprio usuário
 * autenticado, então a RLS `seller_id = auth.uid()` continua valendo.
 *
 * Variáveis lidas (todas já usadas pelo restante da suíte):
 *   - E2E_SUPABASE_URL / E2E_SUPABASE_PROJECT_ID (destino de QA)
 *   - E2E_ALLOWED_PROJECT_ID (allowlist de destino)
 *   - EXTERNAL_CRM_URL / EXTERNAL_CRM_ANON_KEY (diretório de clientes)
 *   - E2E_USER_EMAIL / E2E_USER_PASSWORD (identidade canônica)
 *
 * Nada aqui inventa empresa: quando o CRM não tem cliente visível, devolve
 * `null` e o spec cobre o estado vazio explicitamente.
 */
const PAGE_SIZE = 100;

export interface CrmCompany {
  id: string;
  name: string;
}

export interface SeededCart {
  id: string;
  company: CrmCompany;
}

function crmBase(): { url: string; key: string } | null {
  const url = (process.env.EXTERNAL_CRM_URL || "").replace(/\/+$/, "");
  const key = process.env.EXTERNAL_CRM_ANON_KEY || "";
  if (!url || !key) return null;
  return { url, key };
}

function supabaseBase(): { url: string; key: string; projectId: string } | null {
  const url = (process.env.E2E_SUPABASE_URL || "").replace(/\/+$/, "");
  const key = process.env.E2E_SUPABASE_PUBLISHABLE_KEY || process.env.E2E_SUPABASE_ANON_KEY || "";
  const projectId = process.env.E2E_SUPABASE_PROJECT_ID || "";
  if (!url || !key || !projectId) return null;
  return { url, key, projectId };
}

/** Valida que o destino é o projeto de QA liberado — nunca produção. */
function assertAllowedDestination(projectId: string): void {
  const allowed = process.env.E2E_ALLOWED_PROJECT_ID || "";
  if (!allowed || allowed !== projectId) {
    throw new Error(
      "[crm-company-fixture] E2E_ALLOWED_PROJECT_ID não confere com o projeto de QA — criação de carrinho bloqueada.",
    );
  }
}

/** Empresa de teste que o CRM aceita receber, priorizando nome reconhecível. */
function pickCompany(rows: CrmCompany[]): CrmCompany | null {
  if (rows.length === 0) return null;
  const preferred = rows.find((row) => /sicoob|sicredi|cooperativa/i.test(row.name));
  return preferred ?? rows[0];
}

/** Lê o diretório de clientes do CRM (mesma fonte do seletor de empresa). */
export async function fetchFirstCrmCompany(): Promise<CrmCompany | null> {
  const crm = crmBase();
  if (!crm) return null;

  const query =
    "companies?select=id,razao_social,nome_fantasia" +
    "&is_customer=is.true&deleted_at=is.null" +
    "&order=razao_social.asc&limit=" +
    PAGE_SIZE;

  const response = await fetch(`${crm.url}/rest/v1/${query}`, {
    headers: {
      apikey: crm.key,
      Authorization: `Bearer ${crm.key}`,
      "User-Agent": "e2e-crm-company-fixture",
    },
  });
  if (!response.ok) {
    throw new Error(`[crm-company-fixture] CRM respondeu HTTP ${response.status} ao listar empresas.`);
  }

  const rows = (await response.json()) as Array<Record<string, unknown>>;
  const mapped = rows.map((row) => ({
    id: String(row.id),
    name: String(row.nome_fantasia || row.razao_social || row.id),
  }));
  return pickCompany(mapped);
}

async function signIn(): Promise<{ token: string; userId: string }> {
  const supa = supabaseBase();
  const email = process.env.E2E_USER_EMAIL || "";
  const password = process.env.E2E_USER_PASSWORD || "";
  if (!supa || !email || !password) {
    throw new Error("[crm-company-fixture] credenciais E2E ou destino QA ausentes.");
  }
  assertAllowedDestination(supa.projectId);

  const response = await fetch(`${supa.url}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: supa.key, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!response.ok) {
    throw new Error(`[crm-company-fixture] login E2E falhou com HTTP ${response.status}.`);
  }
  const session = (await response.json()) as { access_token?: string; user?: { id?: string } };
  if (!session.access_token || !session.user?.id) {
    throw new Error("[crm-company-fixture] sessão sem access_token/user.id.");
  }
  return { token: session.access_token, userId: session.user.id };
}

/**
 * Garante um carrinho do usuário canônico vinculado a uma empresa existente.
 * Reaproveita carrinho vivo com o mesmo `company_id` para não estourar o
 * limite de 3 carrinhos ativos.
 */
export async function ensureSeededCart(): Promise<SeededCart | null> {
  const company = await fetchFirstCrmCompany();
  if (!company) return null;

  const supa = supabaseBase();
  if (!supa) return null;
  const { token, userId } = await signIn();
  const headers = {
    apikey: supa.key,
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    Prefer: "return=representation",
  };

  const cartQuery =
    `seller_carts?select=id,company_id&seller_id=eq.${userId}` +
    `&company_id=eq.${encodeURIComponent(company.id)}&limit=1`;
  const existing = await fetch(`${supa.url}/rest/v1/${cartQuery}`, { headers });
  if (existing.ok) {
    const rows = (await existing.json()) as Array<{ id: string }>;
    if (rows.length > 0) return { id: rows[0].id, company };
  }

  const created = await fetch(`${supa.url}/rest/v1/seller_carts`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      seller_id: userId,
      company_id: company.id,
      company_name: company.name,
    }),
  });
  if (!created.ok) {
    throw new Error(
      `[crm-company-fixture] criação de carrinho falhou com HTTP ${created.status}: ${await created.text()}`,
    );
  }
  const inserted = (await created.json()) as Array<{ id: string }>;
  return { id: inserted[0].id, company };
}