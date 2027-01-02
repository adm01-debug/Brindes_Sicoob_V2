/**
 * E434 - não pede ao servidor o que ele vai recusar para este papel.
 *
 * Devolve a mesma resposta 403 sem ir à rede, então a tela se comporta como antes.
 * Só antecipa recusas: quem decide o acesso continua sendo o servidor. Papéis
 * ainda desconhecidos não bloqueiam nada.
 */
import { SENSITIVE_TABLES } from '../../../supabase/functions/_shared/external-db-config';
import { canAccessCrmRequest } from '../../../supabase/functions/_shared/portal-access-policy';
import { normalizeAssignedRoles } from './role-policy';

let sessionRoles: readonly string[] | null = null;

/** Papéis como estão em `user_roles`; `null` enquanto não forem conhecidos. */
export function setSessionRoles(roles: readonly string[] | null): void {
  sessionRoles = roles;
}

type Body = Record<string, unknown>;

const has = (roles: readonly string[], ...allowed: string[]) => roles.some((role) => allowed.includes(role));
const isSupervisor = (roles: readonly string[]) => has(normalizeAssignedRoles(roles), 'dev', 'supervisor');

function readsSensitiveTable(body: Body): boolean {
  const queries = Array.isArray(body.queries) ? (body.queries as Body[]) : [body];
  return queries.some((query) => SENSITIVE_TABLES.has(String(query.table)));
}

const RULES: Record<string, (roles: readonly string[], body: Body | null) => boolean> = {
  '/functions/v1/system-healthcheck': (roles) => !has(roles, 'dev'),
  '/functions/v1/market-intelligence-insights': (roles) => !isSupervisor(roles),
  '/functions/v1/external-db-bridge': (roles, body) => body !== null && !isSupervisor(roles) && readsSensitiveTable(body),
  '/functions/v1/crm-db-bridge': (roles, body) => body !== null && !canAccessCrmRequest(roles, body),
  '/rest/v1/rpc/audit_rls_coverage': (roles) => !has(roles, 'dev', 'admin'),
  '/rest/v1/rpc/verificar_evidencia_aprovacao': (roles) => !has(roles, 'dev', 'admin', 'supervisor'),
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

export function willBeDenied(url: string, body?: unknown): boolean {
  if (!sessionRoles?.length) return false;
  const rule = RULES[new URL(url, 'http://local').pathname];
  return rule ? rule(sessionRoles, parseBody(body)) : false;
}

export const guardedFetch: typeof fetch = (input, init) => {
  const url = input instanceof Request ? input.url : String(input);
  if (!willBeDenied(url, init?.body)) return fetch(input, init);
  return Promise.resolve(new Response(JSON.stringify({ error: 'Permissão insuficiente para o seu papel' }), {
    status: 403,
    headers: { 'content-type': 'application/json' },
  }));
};
