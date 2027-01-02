/**
 * E434 - não pede ao servidor o que ele vai recusar para este papel.
 *
 * Devolve a mesma resposta 403 sem ir à rede, então a tela se comporta como antes.
 * Só antecipa recusas: quem decide o acesso continua sendo o servidor. Papéis
 * ainda desconhecidos não bloqueiam nada.
 */
import { resolveTableAlias } from '../../../supabase/functions/_shared/external-db-aliases';
import { SENSITIVE_TABLES } from '../../../supabase/functions/_shared/external-db-config';
import { canAccessCrmRequest } from '../../../supabase/functions/_shared/portal-access-policy';
import { normalizeAssignedRoles } from './role-policy';

let sessionRoles: readonly string[] | null = null;
let settled: (() => void) | null = null;
let pending: Promise<void> | null = null;

/** Papéis como estão em `user_roles`; `null` sem sessão, `'carregando'` até serem lidos. */
export function setSessionRoles(roles: readonly string[] | null | 'carregando'): void {
  if (roles === 'carregando') {
    sessionRoles = null;
    pending ??= new Promise((resolve) => { settled = resolve; });
    return;
  }
  sessionRoles = roles;
  settled?.();
  pending = settled = null;
}

// Tela recém-aberta consulta antes dos papéis chegarem: espera por eles, com teto.
const rolesOrTimeout = () => Promise.race([pending, new Promise((resolve) => setTimeout(resolve, 5_000))]);

type Body = Record<string, unknown>;

const has = (roles: readonly string[], ...allowed: string[]) => roles.some((role) => allowed.includes(role));
const isSupervisor = (roles: readonly string[]) => has(normalizeAssignedRoles(roles), 'dev', 'supervisor');

function readsSensitiveTable(body: Body): boolean {
  const queries = Array.isArray(body.queries) ? (body.queries as Body[]) : [body];
  // Como no servidor: o apelido é resolvido antes, e `techniqueOptions` é a exceção liberada.
  return queries.some((query) => {
    const alias = resolveTableAlias(String(query.table), query.filters as Body | undefined, undefined, undefined);
    return alias.aliasType !== 'techniqueOptions' && SENSITIVE_TABLES.has(alias.table);
  });
}

const RULES: Record<string, (roles: readonly string[], body: Body | null) => boolean> = {
  '/functions/v1/system-healthcheck': (roles) => !has(roles, 'dev'),
  '/functions/v1/market-intelligence-insights': (roles) => !isSupervisor(roles),
  '/functions/v1/external-db-bridge': (roles, body) => body !== null && !isSupervisor(roles) && readsSensitiveTable(body),
  '/functions/v1/crm-db-bridge': (roles, body) => body !== null && !canAccessCrmRequest(roles, body),
  '/rest/v1/rpc/audit_rls_coverage': (roles) => !has(roles, 'dev', 'admin'),
  '/rest/v1/rpc/verificar_evidencia_aprovacao': (roles) => !has(roles, 'dev', 'admin', 'supervisor'),
  '/rest/v1/rpc/list_sicoob_approval_delegate_candidates': (roles) => !has(roles, 'gestor_compras', 'comprador_singular', 'gerente_pa'),
  '/rest/v1/rpc/get_sicoob_consolidation_sellers': (roles) => !has(roles, 'dev', 'supervisor', 'gestor_compras', 'comprador_singular'),
  '/rest/v1/rpc/cooperativa_verba_distribuida': (roles) => !has(roles, 'dev', 'admin', 'supervisor', 'gestor_compras', 'comprador_singular'),
};

function parseBody(body: unknown): Body | null {
  if (typeof body !== 'string') return null;
  try {
    const parsed: unknown = JSON.parse(body);
    return parsed && typeof parsed === 'object' ? (parsed as Body) : null;
  } catch {
    return null;
  }
}

const ruleFor = (url: string) => RULES[new URL(url, 'http://local').pathname];

export function willBeDenied(url: string, body?: unknown): boolean {
  if (!sessionRoles?.length) return false;
  return ruleFor(url)?.(sessionRoles, parseBody(body)) ?? false;
}

export const guardedFetch: typeof fetch = async (input, init) => {
  const url = input instanceof Request ? input.url : String(input);
  if (pending && ruleFor(url)) await rolesOrTimeout();
  if (!willBeDenied(url, init?.body)) return fetch(input, init);
  return new Response(JSON.stringify({ error: 'Permissão insuficiente para o seu papel' }), {
    status: 403,
    headers: { 'content-type': 'application/json' },
  });
};
