import { supabase } from "@/integrations/supabase/client";
import { untypedFrom } from "@/lib/supabase-untyped";
import { type UserWithRole, type AppRole } from "@/types/users";
import type { Database } from "@/integrations/supabase/types";

type DatabaseRole = Database["public"]["Enums"]["app_role"];

const MANAGE_USERS_FN = "manage-users";

function toDatabaseRole(role: AppRole): DatabaseRole {
  return role === "agente" ? "vendedor" : role;
}

type ProfileHierarchyRow = {
  id: string;
  full_name: string | null;
  email: string | null;
  pa_id: string | null;
  singular_id: string | null;
  carteira_id: string | null;
};

/** DAT-02: linha do espelho do Departamento Pessoal V3. */
type ColaboradorEspelho = {
  email_corporativo: string | null;
  cargo_nome: string | null;
  departamento_nome: string | null;
  matricula: string | null;
  status: string | null;
};

function indexarColaboradoresPorEmail(colaboradores: ColaboradorEspelho[] | null): Map<string, ColaboradorEspelho> {
  const indice = new Map<string, ColaboradorEspelho>();
  for (const colaborador of colaboradores ?? []) {
    const email = colaborador.email_corporativo?.trim().toLowerCase();
    if (email) indice.set(email, colaborador);
  }
  return indice;
}

function cargoDoColaborador(
  email: string | null,
  indice: Map<string, ColaboradorEspelho>,
): Pick<UserWithRole, "cargo_nome" | "departamento_nome" | "matricula"> {
  const colaborador = email ? indice.get(email.trim().toLowerCase()) : undefined;
  return {
    cargo_nome: colaborador?.cargo_nome ?? null,
    departamento_nome: colaborador?.departamento_nome ?? null,
    matricula: colaborador?.matricula ?? null,
  };
}

export class UserService {
  static async list(): Promise<UserWithRole[]> {
    const [
      { data: profiles, error: profilesError },
      { data: roles, error: rolesError },
      { data: colaboradores },
    ] = await Promise.all([
      supabase.from("profiles").select("id, user_id, full_name, email, avatar_url, is_active, created_at").order("created_at", { ascending: false }),
      supabase.from("user_roles").select("user_id, role"),
      // DAT-02: cargo e departamento têm dono no Departamento Pessoal V3; aqui é cópia
      // somente leitura, casada por email corporativo. Falha do espelho não derruba a lista.
      untypedFrom<ColaboradorEspelho>("espelho_colaboradores")
        .select("email_corporativo, cargo_nome, departamento_nome, matricula, status")
        .eq("ativo", true)
        .then(({ data }) => ({ data })),
    ]);

    if (profilesError) throw profilesError;
    if (rolesError) throw rolesError;

    const colaboradorPorEmail = indexarColaboradoresPorEmail(colaboradores);

    return (profiles || []).map((profile) => {
      const userRole = roles?.find((r) => r.user_id === profile.user_id);
      return {
        id: profile.id,
        user_id: profile.user_id,
        full_name: profile.full_name,
        email: profile.email,
        avatar_url: profile.avatar_url,
        role: (userRole?.role as AppRole) || "agente",
        created_at: profile.created_at,
        is_active: profile.is_active,
        ...cargoDoColaborador(profile.email, colaboradorPorEmail),
      };
    });
  }

  /**
   * DB-31: promover/rebaixar Dev passa pelo fluxo dedicado `promote_dev`/`demote_dev`,
   * que consome um token de step-up (senha + segundo fator). A escrita direta em
   * `user_roles` deixava qualquer sessão de supervisor de posse de um token elevar
   * conta a Dev sem confirmação dupla.
   *
   * `targetRole` é o fluxo dedicado a executar: `promote_dev` sobe o alvo para Dev,
   * `demote_dev` desce um Dev para supervisor. Os demais papéis seguem diretos.
   */
  static async updateRole(
    userId: string,
    newRole: AppRole,
    stepUp?: { flow: "promote_dev" | "demote_dev"; token: string; reason: string },
  ) {
    if (stepUp) {
      const { data, error } = await supabase.functions.invoke(MANAGE_USERS_FN, {
        body: {
          action: stepUp.flow,
          user_id: userId,
          step_up_token: stepUp.token,
          reason: stepUp.reason,
        },
      });
      if (error) throw error;
      if (data?.error) throw new Error((data as { message?: string }).message ?? data.error);
      return data;
    }
    const { error } = await supabase.from("user_roles").update({ role: toDatabaseRole(newRole) }).eq("user_id", userId);
    if (error) throw error;
  }

  static async createUser(params: { full_name: string; email: string; password: string; role: AppRole }) {
    const { data, error } = await supabase.functions.invoke(MANAGE_USERS_FN, {
      body: { 
        action: "create", 
        email: params.email.trim(), 
        password: params.password, 
        full_name: params.full_name.trim(), 
        role: toDatabaseRole(params.role)
      },
    });
    if (error) throw error;
    if (data?.error) throw new Error((data as { message?: string }).message ?? data.error);
    return data;
  }

  static async deleteUser(userId: string) {
    const { data, error } = await supabase.functions.invoke(MANAGE_USERS_FN, {
      body: { action: "delete", user_id: userId },
    });
    if (error) throw error;
    if (data?.error) throw new Error((data as { message?: string }).message ?? data.error);
    return data;
  }

  static async updateProfile(userId: string, data: { full_name?: string; email?: string; is_active?: boolean }) {
    const { error } = await supabase.from("profiles").update({
      full_name: data.full_name?.trim() || null,
      email: data.email?.trim() || null,
      is_active: data.is_active,
    }).eq("user_id", userId);
    if (error) throw error;
  }

  static async uploadAvatar(userId: string, file: File) {
    const ext = file.name.split(".").pop();
    const filePath = `${userId}/avatar.${ext}`;
    
    const { error: uploadError } = await supabase.storage.from("avatars").upload(filePath, file, { upsert: true });
    if (uploadError) throw uploadError;
    
    const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(filePath);
    const publicUrl = urlData.publicUrl + `?t=${Date.now()}`;
    
    const { error: profileError } = await supabase.from("profiles").update({ avatar_url: publicUrl }).eq("user_id", userId);
    if (profileError) throw profileError;
    
    return publicUrl;
  }

  static async removeAvatar(userId: string) {
    const { error } = await supabase.from("profiles").update({ avatar_url: null }).eq("user_id", userId);
    if (error) throw error;
  }

  static async listHierarchy(): Promise<ProfileHierarchyRow[]> {
    const { data, error } = await untypedFrom<ProfileHierarchyRow>("profiles")
      .select("id, full_name, email, pa_id, singular_id, carteira_id")
      .order("full_name");
    if (error) throw error;
    return data || [];
  }

  static async updateHierarchy(userId: string, field: "pa_id" | "singular_id" | "carteira_id", value: string | null) {
    const update = field === "pa_id"
      ? { pa_id: value }
      : field === "singular_id"
        ? { singular_id: value }
        : { carteira_id: value };
    const { error } = await supabase
      .from("profiles")
      .update(update)
      .eq("id", userId);
    if (error) throw error;
  }
}
