/**
 * SSOT — Rotas técnicas que só devem ser navegáveis por papel `dev`.
 *
 * Usado por:
 *  - Sidebar (já filtra por `devOnly` declarativo).
 *  - Breadcrumbs (esconde links técnicos para não-dev).
 *  - Command palettes / quick links que disparem navegação programática.
 *
 * IMPORTANTE: este helper é defesa-em-profundidade da UI. A autorização
 * real continua nas RLS policies + `DevRoute` no roteador.
 */

import { rolesForSicoobPath } from "@/lib/access/role-policy";

/** Prefixos de rota considerados "técnicas" (devOnly). */
export const DEV_ONLY_ROUTE_PREFIXES = [
  "/admin/telemetria",
  "/admin/conexoes",
  "/admin/seguranca",
  "/admin/seguranca-acesso",
  "/admin/workflows",
  "/admin/prompts-ia",
  "/admin/rate-limit",
  "/admin/login-attempts",
  "/admin/status",
  "/admin/rbac-rotas",
  "/admin/qa",
] as const;

/** Prefixos administrativos ou da equipe interna (não técnicos) — exigem `admin` ou `dev`. */
export const ADMIN_ONLY_ROUTE_PREFIXES = [
  "/admin/usuarios",
  "/admin/cadastros",
  "/admin/sicoob",
  "/dropbox",
] as const;

/** Prefixos que só agrupam subpáginas: não existe tela neles. */
export const PATHS_WITHOUT_PAGE: readonly string[] = [
  "/admin",
  "/admin/cadastros/produtos",
  "/admin/design-system",
  "/admin/qa",
  "/admin/qa/run",
  "/admin/qualidade",
  "/dev",
  "/ferramentas",
  "/gestor/marketing",
  "/kpis",
  "/mockups",
  "/pa",
  "/produto",
  "/relatorios",
  "/sicoob",
  "/sicoob/qa",
  "/vendedor",
];

/** Rotas sob `/admin` que guardam preferências pessoais e aceitam qualquer autenticado. */
const AUTHENTICATED_ADMIN_PATHS = ["/admin/temas"] as const;

export function isDevOnlyPath(pathname: string): boolean {
  return DEV_ONLY_ROUTE_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );
}

export function isAdminOnlyPath(pathname: string): boolean {
  if (AUTHENTICATED_ADMIN_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`)
  )) return false;
  if (isDevOnlyPath(pathname)) return true;
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return true;
  return ADMIN_ONLY_ROUTE_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );
}

/**
 * Decide se um link/segmento de breadcrumb deve ser **navegável** para o
 * usuário atual. Retorna `false` para esconder o `href` (vira texto).
 */
export function canNavigateTo(
  pathname: string,
  opts: { isDev: boolean; isAdmin: boolean; roles?: readonly string[] }
): boolean {
  const path = pathname.split("?")[0]!;
  if (PATHS_WITHOUT_PAGE.includes(path)) return false;
  // A carteira de empresas do CRM só responde para supervisão.
  if (path === "/clientes") return opts.isAdmin || opts.isDev;
  const sicoob = rolesForSicoobPath(path);
  if (sicoob.length && opts.roles) return sicoob.some((role) => opts.roles!.includes(role));
  if (isDevOnlyPath(pathname)) return opts.isDev;
  if (isAdminOnlyPath(pathname)) return opts.isAdmin || opts.isDev;
  return true;
}
