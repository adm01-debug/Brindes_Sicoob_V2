export interface BrandProfileOption {
  user_id: string;
  full_name: string | null;
  email: string | null;
}

export interface BrandCooperativaOption {
  id: string;
  nome: string;
}

/** Rótulo de exibição do responsável pela competência de marca: nome > e-mail > id cru. */
export function rotuloUsuarioMarca(profile: BrandProfileOption | undefined, userId: string): string {
  if (!profile) return userId;
  return profile.full_name || profile.email || userId;
}

/** `cooperative_id` nulo significa competência global (todas as cooperativas). */
export function rotuloCooperativaMarca(
  id: string | null,
  cooperatives: BrandCooperativaOption[] | undefined,
): string {
  if (!id) return 'Todas as cooperativas (global)';
  return cooperatives?.find((c) => c.id === id)?.nome ?? id;
}