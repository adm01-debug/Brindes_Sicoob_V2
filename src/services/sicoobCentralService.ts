import { supabase } from '@/integrations/supabase/client';

/** SIC-002: escopo do vínculo da pessoa com a Central. */
export type CentralScope = 'leitura' | 'gestao';

export const CENTRAL_SCOPE_LABEL: Record<CentralScope, string> = {
  leitura: 'Leitura',
  gestao: 'Gestão',
};

export interface CentralMember {
  id: string;
  central_id: string;
  user_id: string;
  escopo: CentralScope;
  granted_by: string | null;
  granted_at: string;
  revoked_at: string | null;
  revoked_by: string | null;
}

/** Linha consolidada por Singular: nunca desce a PA nem a pessoa. */
export interface CentralPanelRow {
  cooperativa_id: string;
  cooperativa_nome: string;
  pedidos: number;
  valor_total: number;
  aprovados: number;
  valor_aprovado: number;
  ultimo_pedido_em: string | null;
}

export interface Central {
  id: string;
  name: string;
  code: string | null;
  region: string | null;
}

export async function listCentrais(): Promise<Central[]> {
  const { data, error } = await supabase
    .from('sicoob_centrais')
    .select('id, name, code, region')
    .order('name');
  if (error) throw new Error(error.message);
  return (data ?? []) as Central[];
}

export async function listCentralMembers(centralId: string): Promise<CentralMember[]> {
  const { data, error } = await supabase
    .from('sicoob_central_members' as never)
    .select('id, central_id, user_id, escopo, granted_by, granted_at, revoked_at, revoked_by')
    .eq('central_id', centralId)
    .is('revoked_at', null)
    .order('granted_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as CentralMember[];
}

export async function fetchCentralPanel(
  centralId: string,
  from?: string,
  to?: string,
): Promise<CentralPanelRow[]> {
  const args: Record<string, unknown> = { p_central_id: centralId };
  if (from) args.p_from = from;
  if (to) args.p_to = to;
  const { data, error } = await supabase.rpc('sicoob_central_panel' as never, args as never);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as CentralPanelRow[];
}

export async function grantCentralMember(input: {
  centralId: string;
  userId: string;
  escopo: CentralScope;
}): Promise<CentralMember> {
  const { data, error } = await supabase.rpc('sicoob_grant_central_member' as never, {
    p_central_id: input.centralId,
    p_user_id: input.userId,
    p_escopo: input.escopo,
  } as never);
  if (error) throw new Error(error.message);
  return data as unknown as CentralMember;
}

export async function revokeCentralMember(memberId: string): Promise<CentralMember> {
  const { data, error } = await supabase.rpc('sicoob_revoke_central_member' as never, {
    p_member_id: memberId,
  } as never);
  if (error) throw new Error(error.message);
  return data as unknown as CentralMember;
}

/** Total consolidado do período, para o cabeçalho da tela. */
export function summarizeCentralPanel(rows: CentralPanelRow[]): {
  singulares: number;
  pedidos: number;
  valorTotal: number;
  valorAprovado: number;
} {
  return rows.reduce(
    (acc, row) => ({
      singulares: acc.singulares + 1,
      pedidos: acc.pedidos + Number(row.pedidos ?? 0),
      valorTotal: acc.valorTotal + Number(row.valor_total ?? 0),
      valorAprovado: acc.valorAprovado + Number(row.valor_aprovado ?? 0),
    }),
    { singulares: 0, pedidos: 0, valorTotal: 0, valorAprovado: 0 },
  );
}
