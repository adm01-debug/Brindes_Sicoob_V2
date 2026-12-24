import { type AppRole } from "@/lib/roles";

export type { AppRole };

export interface UserWithRole {
  id: string;
  user_id: string;
  full_name: string | null;
  email: string | null;
  avatar_url: string | null;
  role: AppRole;
  created_at: string;
  is_active: boolean | null;
  /** DAT-02: vem do espelho do Departamento Pessoal, casado por email corporativo. */
  cargo_nome?: string | null;
  departamento_nome?: string | null;
  matricula?: string | null;
}

export interface Profile {
  id: string;
  user_id: string;
  email: string | null;
  full_name: string | null;
  role: string | null;
  cooperativa_id: string | null;
  pa_id: string | null;
  avatar_url: string | null;
  /** DB-11: assinatura digitalizada do vendedor, usada no PDF da proposta. */
  signature_url?: string | null;
  phone: string | null;
  department: string | null;
  is_active: boolean | null;
  last_login_at: string | null;
  preferences: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
  approval_threshold?: number | null;
}
