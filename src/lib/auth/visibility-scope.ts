/**
 * visibility-scope — determina o escopo de visibilidade de dados de vendas
 * para o usuário autenticado, com base nos papéis (user_roles).
 *
 * - "all"    → dev (vê tudo). Legado "admin"/"manager" é normalizado para
 *              "supervisor" em normalizeAssignedRoles antes de chegar aqui.
 * - "team"   → supervisor (vê dados do time / mesma organização)
 * - "self"   → vendedor (vê apenas os próprios dados)
 *
 * O isolamento real é feito por RLS no banco; este helper serve para a UI
 * decidir se aplica filtros adicionais por seller_id e para exibir o
 * badge "Apenas seus dados".
 */
import { useContext, useMemo } from "react";
import { AuthContext, useAuth } from "@/contexts/AuthContext";

export type SalesScope = "all" | "team" | "self";

export function useSalesScope(): SalesScope {
  const { role, isDev, isSupervisorOrAbove } = useAuth();
  return useMemo<SalesScope>(() => {
    if (isDev) return "all";
    if (isSupervisorOrAbove || role === "supervisor") return "team";
    return "self";
  }, [role, isDev, isSupervisorOrAbove]);
}

export function isOnlySelf(scope: SalesScope): boolean {
  return scope === "self";
}

export interface SellerScopeFilter {
  scope: SalesScope;
  userId: string | null;
}

/**
 * useSellerScopeFilter — `useSalesScope` + `user.id` para queries fora de
 * componente de página (busca global, executores exportados). Tolerante a
 * ausência de AuthProvider: sem contexto cai em "all", porque o RLS é quem
 * decide o que sai do banco.
 */
export function useSellerScopeFilter(): SellerScopeFilter {
  const context = useContext(AuthContext);
  return useMemo<SellerScopeFilter>(() => {
    if (!context) return { scope: "all", userId: null };
    const scope: SalesScope = context.isDev
      ? "all"
      : context.isSupervisorOrAbove || context.role === "supervisor"
        ? "team"
        : "self";
    return { scope, userId: context.user?.id ?? null };
  }, [context]);
}
