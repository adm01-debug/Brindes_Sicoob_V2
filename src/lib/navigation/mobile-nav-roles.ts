import { rolesForSicoobPath } from "@/lib/access/role-policy";

/**
 * Atalhos Sicoob da navegação mobile. A visibilidade sai de `SICOOB_ROUTE_ACCESS`
 * (SSOT do acesso por rota), para a barra não repetir a regra de papel.
 */
export interface MobileShortcut {
  href: string;
  label: string;
  icon: "orders" | "sales" | "budget" | "kanban";
}

const SICOOB_SHORTCUTS: readonly MobileShortcut[] = [
  { href: "/sicoob/pedidos", label: "Pedidos", icon: "orders" },
  { href: "/vendedor/dashboard", label: "Vendas", icon: "sales" },
  { href: "/pa/verba", label: "Verba", icon: "budget" },
  { href: "/sicoob/pedidos/kanban", label: "Kanban", icon: "kanban" },
];

export function sicoobShortcutsForRoles(roles: readonly string[] | null | undefined): MobileShortcut[] {
  if (!roles?.length) return [];
  return SICOOB_SHORTCUTS.filter((shortcut) =>
    rolesForSicoobPath(shortcut.href).some((role) => roles.includes(role)),
  );
}
