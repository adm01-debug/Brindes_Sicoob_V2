import { supabase } from "@/integrations/supabase/client";
import type { Database, TablesUpdate } from "@/integrations/supabase/types";

type AppRole = Database["public"]["Enums"]["app_role"];

/**
 * O acesso é decidido por `user_roles` — é de lá que `has_role`,
 * `is_gestor_compras` e `is_gerente_pa` leem. Este mapa traduz o vocabulário
 * da tela para valores que existem em `app_role`; sem ele o botão "definir
 * papel" atualiza a ficha do usuário e não concede nenhum acesso.
 *
 * `gestor_pa` e `gestor_singular` são vocabulário legado da tela: não existem
 * no enum `app_role` e por isso nunca são gravados no banco (SIC-010).
 */
export const APP_ROLE_BY_UI_ROLE: Record<string, AppRole> = {
  admin: "admin",
  manager: "manager",
  vendedor: "vendedor",
  supervisor: "supervisor",
  dev: "dev",
  gestor_compras: "gestor_compras",
  comprador_singular: "comprador_singular",
  comprador_pac: "comprador_pac",
  gerente_pa: "gerente_pa",
  gestor_pa: "gerente_pa",
  gestor_singular: "gestor_compras",
};

/** Papel técnico que esta tela nunca remove. */
export const PRESERVED_APP_ROLES: AppRole[] = ["dev"];

/**
 * Opções de papel oferecidas na aba de vínculos. Fonte única: a tela renderiza
 * a partir daqui e o teste cobra que todo item tenha equivalente em
 * `APP_ROLE_BY_UI_ROLE`.
 */
export const SICOOB_UI_ROLE_CHOICES = [
  { role: "gestor_singular", label: "Gestor Singular" },
  { role: "gestor_pa", label: "Gestor PA" },
  { role: "vendedor", label: "Vendedor" },
  { role: "supervisor", label: "Supervisor" },
] as const;

/** Papéis que `is_admin_strict` aceita para escrever em `user_roles`. */
export const ROLE_GRANT_APP_ROLES: AppRole[] = ["admin"];

/**
 * Papéis que a policy de UPDATE de `profiles` aceita para editar a ficha de
 * outra pessoa (`sicoob_merged_49a6a498d072653c_update`): admin e supervisor.
 * `guard_profile_authority_fields` também aceita `dev`, mas ele precisa passar
 * pela policy antes — por isso `dev` fica fora desta lista.
 */
export const PROFILE_AUTHORITY_APP_ROLES: AppRole[] = ["admin", "supervisor"];

/**
 * A própria ficha é liberada pela policy (`id = auth.uid()` ou self), e a
 * guarda `guard_profile_authority_fields` aceita `is_admin` — ou seja
 * admin, dev e supervisor. Restringir a própria ficha a admin/supervisor
 * tirava de `dev` uma edição que o banco autoriza.
 */
export const PROFILE_SELF_AUTHORITY_APP_ROLES: AppRole[] = [
  ...PROFILE_AUTHORITY_APP_ROLES,
  "dev",
];

export interface SicoobActorGates {
  canGrantRoles: boolean;
  canEditOtherProfile: boolean;
  canEditOwnProfile: boolean;
}

/**
 * Traduz os papéis **brutos** de `user_roles` (não os normalizados por
 * `normalizeAssignedRoles`, que converte `admin` em `supervisor`) no que a
 * aba de vínculos pode oferecer. Sem os valores brutos o menu de papel nunca
 * apareceria, porque nenhum papel normalizado é igual a `admin`.
 */
export function sicoobActorGates(rawRoles: readonly string[]): SicoobActorGates {
  const has = (allowed: readonly string[]) => rawRoles.some((role) => allowed.includes(role));
  return {
    canGrantRoles: has(ROLE_GRANT_APP_ROLES),
    canEditOtherProfile: has(PROFILE_AUTHORITY_APP_ROLES),
    canEditOwnProfile: has(PROFILE_SELF_AUTHORITY_APP_ROLES),
  };
}

/**
 * Espelha em `user_roles` o papel escolhido na aba de vínculos.
 * `authUserId` é o id de `auth.users` (ou seja, `profiles.user_id`), não o id
 * da ficha. Substitui os papéis gerenciados pela tela (preservando `dev`) para
 * que a lista de permissões não acumule papéis antigos.
 *
 * SIC-010: a concessão acontece **antes** da limpeza. Papéis são aditivos, e
 * uma falha na concessão (RLS, rede) deixava a conta sem papel nenhum, porque
 * o delete já tinha rodado. Nessa ordem, a falha preserva o papel antigo.
 */
export async function syncUserRole(userId: string, uiRole: string): Promise<AppRole> {
  const appRole = APP_ROLE_BY_UI_ROLE[uiRole];
  if (!appRole) throw new Error(`Papel sem equivalente em app_role: ${uiRole}`);

  if (PRESERVED_APP_ROLES.includes(appRole)) {
    const { error: cleanupError } = await supabase
      .from("user_roles")
      .delete()
      .eq("user_id", userId)
      .not("role", "in", `(${PRESERVED_APP_ROLES.join(",")})`);
    if (cleanupError) throw cleanupError;
    return appRole;
  }

  const { error: grantError } = await supabase
    .from("user_roles")
    .upsert(
      { user_id: userId, role: appRole },
      { onConflict: "user_id,role", ignoreDuplicates: true },
    );
  if (grantError) throw grantError;

  const { error: deleteError } = await supabase
    .from("user_roles")
    .delete()
    .eq("user_id", userId)
    .neq("role", appRole)
    .not("role", "in", `(${PRESERVED_APP_ROLES.join(",")})`);
  if (deleteError) throw deleteError;

  return appRole;
}

export interface SicoobUserAssignment {
  userId: string;
  cooperativaId?: string | null;
  paId?: string | null;
  role?: string;
  approvalThreshold?: number | null;
}

/**
 * `user_roles.user_id` referencia `auth.users(id)`, mas a aba de vínculos
 * trabalha com o id da ficha em `profiles` (que tem UUID próprio, gerado por
 * `profiles.id DEFAULT gen_random_uuid()`; `handle_new_user` grava o id da
 * conta em `profiles.user_id`). Gravar o id da ficha violaria a FK.
 */
async function resolveAuthUserId(profileRowId: string): Promise<string> {
  const { data, error } = await supabase
    .from("profiles")
    .select("user_id")
    .eq("id", profileRowId)
    .single();
  if (error) throw error;
  const authUserId = data?.user_id;
  if (!authUserId) throw new Error(`Perfil sem conta vinculada: ${profileRowId}`);
  return authUserId;
}

function buildProfileUpdates(assignment: SicoobUserAssignment): TablesUpdate<"profiles"> {
  const updates: TablesUpdate<"profiles"> = {};
  if (assignment.cooperativaId !== undefined) updates.cooperativa_id = assignment.cooperativaId;
  if (assignment.paId !== undefined) updates.pa_id = assignment.paId;
  // SIC-010: `profiles.role` não é mais escrito pela tela. O papel vive em
  // `user_roles` (fonte única) e os triggers `prevent_profile_role_change` e
  // `prevent_role_self_update` recusam a escrita para quem não é admin — a
  // aba aceita supervisor, que recebia "Only admins can change the role field
  // on profiles" ao salvar, e o valor legado (`gestor_pa`) não existe em
  // `app_role`, então nem os filtros por papel o reconheciam.
  if (assignment.approvalThreshold !== undefined) {
    updates.approval_threshold = assignment.approvalThreshold;
  }
  return updates;
}

/**
 * `syncUserRole` limpa os papéis gerenciados pela tela depois de conceder o
 * novo. A conta editada sendo a do próprio ator, ele perderia o `admin` na
 * limpeza e deixaria de conseguir se recolocar — trocar o próprio papel é
 * responsabilidade de outro administrador.
 */
async function assertNotOwnRoleChange(authUserId: string | null): Promise<void> {
  if (authUserId === null) return;
  const { data: { user: actor } } = await supabase.auth.getUser();
  if (actor?.id && actor.id === authUserId) {
    throw new Error("Não é possível alterar o próprio papel; peça a outro administrador.");
  }
}

/**
 * Aplica a edição da aba de vínculos: grava a ficha em `profiles` e, quando o
 * papel muda, espelha o equivalente real em `user_roles` — é de lá que as
 * policies e as guardas de rota leem.
 */
export async function updateSicoobUserAssignment(
  assignment: SicoobUserAssignment,
): Promise<{ appRole?: AppRole }> {
  const { userId, role } = assignment;

  // Resolve a conta antes de escrever: assim uma ficha órfã falha sem deixar
  // a ficha atualizada e o acesso não concedido.
  const authUserId = role === undefined ? null : await resolveAuthUserId(userId);
  await assertNotOwnRoleChange(authUserId);

  // Só a troca de papel deixa o update de `profiles` vazio — nesse caso não
  // há ficha a gravar e o PostgREST recusaria um PATCH sem campos.
  const profileUpdates = buildProfileUpdates(assignment);
  if (Object.keys(profileUpdates).length > 0) {
    const { error } = await supabase
      .from("profiles")
      .update(profileUpdates)
      .eq("id", userId);
    if (error) throw error;
  }

  if (authUserId === null) return {};
  return { appRole: await syncUserRole(authUserId, role as string) };
}
