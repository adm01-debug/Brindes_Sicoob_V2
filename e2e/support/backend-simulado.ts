/**
 * E434 - backend Supabase simulado nas respostas de rede do Playwright.
 *
 * O teste de navegacao roda contra o app real (Vite) sem tocar nenhum
 * projeto Supabase: tudo que sai para `https://<ref>.supabase.co` e
 * respondido em memoria (auth, REST e functions). Assim cada papel pode ser
 * exercitado com a mesma regra de papel que o banco devolveria.
 */
import type { Page, Route } from '@playwright/test';

export type PapelSimulado =
  | 'dev' | 'supervisor' | 'gestor_compras' | 'comprador_singular'
  | 'gerente_pa' | 'comprador_pac' | 'vendedor' | 'agente';

export interface SessaoSimulada {
  papel: PapelSimulado | null;
  id: string;
  email: string;
  aal: 'aal1' | 'aal2';
  /** Fator TOTP verificado (exigido por AdminRoute/DevRoute para papeis privilegiados). */
  mfa?: boolean;
}

// Qualquer host que nao seja o servidor local do app: o teste usa https://e434.invalid.
const SUPABASE = /^https:\/\/(?!127\.0\.0\.1|localhost)[^/]+\/.*/i;

function base64url(value: string): string {
  return Buffer.from(value, 'utf8').toString('base64url');
}

function jwt(payload: Record<string, unknown>): string {
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64url(JSON.stringify({ ...payload, role: 'authenticated' }));
  return `${header}.${body}.${'e434'.repeat(16)}`;
}

function sessaoJson(s: SessaoSimulada, overrides: Partial<{ access_token: string; token_type: string; expires_in: number; expires_at: number; refresh_token: string }> = {}) {
  const exp = Math.floor(Date.now() / 1000) + 60 * 60;
  const user = {
    id: s.id,
    aud: 'authenticated',
    role: 'authenticated',
    email: s.email,
    email_confirmed_at: new Date().toISOString(),
    phone: '',
    confirmed_at: new Date().toISOString(),
    app_metadata: { provider: 'email', providers: ['email'] },
    user_metadata: { full_name: `Sim ${s.papel ?? 'visitante'}` },
    identities: [],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    is_anonymous: false,
  };
  return {
    access_token: jwt({ sub: s.id, email: s.email, aud: 'authenticated', exp, aal: s.aal, session_id: 'e434' }),
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: exp,
    refresh_token: 'e434-refresh',
    user,
    ...overrides,
  };
}

function json(route: Route, status: number, body: unknown, headers: Record<string, string> = {}) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    headers: { 'access-control-allow-origin': '*', ...headers },
    body: JSON.stringify(body),
  });
}

async function queryOf(route: Route): Promise<string> {
  const raw = route.request().url();
  const url = new URL(raw);
  return decodeURIComponent(url.search.slice(1));
}

function like(table: string, query: string): boolean {
  return query.includes(`"${table}"`) || query.includes(`from("${table}")`);
}

function parametro(query: string, chave: string): string | null {
  const m = query.match(new RegExp(`${chave}=([^&]+)`));
  return m ? m[1] : null;
}

/**
 * Instala o backend simulado numa pagina. Devolve o estado (papel atual) para
 * o teste poder trocar o papel sem recarregar a interceptacao.
 */
export async function instalarBackendSimulado(page: Page, sessao: SessaoSimulada) {
  const estado = { sessao };
  await page.route(SUPABASE, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const caminho = url.pathname;
    const metodo = req.method();

    if (metodo === 'OPTIONS') {
      return route.fulfill({
        status: 204,
        headers: {
          'access-control-allow-origin': '*',
          'access-control-allow-headers': '*',
          'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
          'access-control-max-age': '600',
        },
      });
    }

    // auth
    if (caminho.startsWith('/auth/v1/token')) {
      const s = estado.sessao;
      if (!s.papel) return json(route, 400, { error: 'invalid_grant', error_description: 'sem sessao' });
      return json(route, 200, sessaoJson(s));
    }
    if (caminho.startsWith('/auth/v1/logout')) return json(route, 204, null);
    if (caminho.startsWith('/auth/v1/user')) {
      const s = estado.sessao;
      return json(route, 200, s.papel ? sessaoJson(s).user : null);
    }
    if (caminho.startsWith('/auth/v1/factors') || caminho.startsWith('/auth/v1/mfa')) {
      const s = estado.sessao;
      const mfa = s.mfa === true;
      return json(route, 200, {
        all: mfa ? [{ id: 'factor-e434', factor_type: 'totp', status: 'verified', friendly_name: 'e434' }] : [],
        totp: mfa ? [{ id: 'factor-e434', factor_type: 'totp', status: 'verified', friendly_name: 'e434' }] : [],
        phone: [],
      });
    }

    // rpc
    if (caminho.startsWith('/rest/v1/rpc/')) {
      const fn = caminho.split('/rpc/')[1];
      if (fn === 'get_sicoob_access_state') return json(route, 200, [{ active: true, reason: 'ok' }]);
      return json(route, 200, []);
    }

    if (caminho.startsWith('/functions/v1/')) {
      // Functions sao tratadas como dados: registra 403/404 para o teste nao confundir com negacao de rota.
      return json(route, 200, { ok: true, data: [] });
    }

    // REST
    const query = await queryOf(route);
    const s = estado.sessao;
    const tabela = caminho.split('/rest/v1/')[1]?.split('/')[0] ?? '';

    if (tabela === 'user_roles') {
      const userId = parametro(query, 'user_id')?.replace('eq.', '');
      if (s.papel && (!userId || userId === s.id)) return json(route, 200, [{ role: s.papel }]);
      return json(route, 200, []);
    }
    if (tabela === 'profiles') {
      if (query.includes('Accept') || req.headers()['accept']?.includes('vnd.pgrst.object+json')) {
        return json(route, 200, {
          id: s.id, user_id: s.id, full_name: `Sim ${s.papel ?? 'visitante'}`,
          email: s.email, role: s.papel, avatar_url: null, last_login_at: null,
        });
      }
      return json(route, 200, [{
        id: s.id, user_id: s.id, full_name: `Sim ${s.papel ?? 'visitante'}`,
        email: s.email, role: s.papel, avatar_url: null, last_login_at: null,
      }]);
    }
    if (tabela === 'role_permissions') return json(route, 200, []);

    // Qualquer outra consulta: lista vazia (estado vazio sem erro).
    if (metodo === 'HEAD' || metodo === 'GET') {
      const wantsObject = req.headers()['accept']?.includes('vnd.pgrst.object+json');
      if (wantsObject) return json(route, 406, { code: 'PGRST116', message: 'sem linhas' });
      return json(route, 200, [], { 'content-range': '*/0' });
    }
    return json(route, 200, []);
  });
  return estado;
}

export function sessaoPara(papel: PapelSimulado | null): SessaoSimulada {
  const nome = papel ?? 'visitante';
  // Papeis privilegiados no app (dev, supervisor, gestor_compras, comprador_singular)
  // passam por AdminRoute/DevRoute: exigem fator TOTP verificado e sessao aal2.
  const privilegiado = papel === 'dev' || papel === 'supervisor'
    || papel === 'gestor_compras' || papel === 'comprador_singular';
  return {
    papel,
    id: `00000000-0000-4000-8000-${String(5000 + (papel ? papel.length : 0)).padStart(12, '0')}`,
    email: `${nome}@e434.invalid`,
    aal: privilegiado ? 'aal2' : 'aal1',
    mfa: privilegiado,
  };
}

export function storageKeyDaSessao(url: string): string {
  const ref = new URL(url).hostname.split('.')[0];
  return `sb-${ref}-auth-token`;
}

export function comoSessaoParaStorage(papel: PapelSimulado | null): Record<string, unknown> {
  // O supabase-js recusa sessao cujo `access_token` nao e JWT e cujo
  // `expires_at` ja venceu; o armazenamento recebe a mesma sessao que o
  // backend simulado emitiria, com validade longa para o teste inteiro.
  return sessaoJson(sessaoPara(papel), { expires_in: 60 * 60 * 24, expires_at: Math.floor(Date.now() / 1000) + 60 * 60 * 24 });
}
