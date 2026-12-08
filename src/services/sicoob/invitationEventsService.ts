/**
 * Trilha de auditoria de um convite institucional (`sicoob_invitation_events`).
 *
 * As RPCs que a tela já chama — `issue_sicoob_invitation`,
 * `accept_sicoob_invitation`, `revoke_sicoob_invitation` e
 * `revoke_sicoob_user_access` — gravam um evento por ação, e a policy
 * `sicoob_invitation_events_authorized_read` libera a leitura para admin, ator,
 * alvo e gestor emissor. Faltava apenas quem lesse.
 */
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';

export interface InvitationEventRow {
  id: string;
  action: string;
  actor_id: string;
  target_user_id: string | null;
  details: Json;
  created_at: string;
  actor_name: string;
  target_name: string | null;
}

export const INVITATION_EVENTS_KEY = 'sicoob-invitation-events';

const COLUNAS = 'id, action, actor_id, target_user_id, details, created_at';

async function buscarNomes(ids: string[]): Promise<Map<string, string>> {
  const nomes = new Map<string, string>();
  if (ids.length === 0) return nomes;
  // Perfil de outra pessoa pode ser negado pela RLS: o nome é enfeite, a
  // trilha continua legível sem ele.
  const { data } = await supabase.from('profiles').select('user_id, full_name').in('user_id', ids);
  for (const perfil of data ?? []) {
    if (perfil.full_name) nomes.set(perfil.user_id, perfil.full_name);
  }
  return nomes;
}

export async function listInvitationEvents(invitationId: string): Promise<InvitationEventRow[]> {
  const { data, error } = await supabase
    .from('sicoob_invitation_events')
    .select(COLUNAS)
    .eq('invitation_id', invitationId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);

  const eventos = data ?? [];
  const ids = [
    ...new Set(
      eventos.flatMap((evento) => [evento.actor_id, evento.target_user_id]).filter(Boolean),
    ),
  ] as string[];
  const nomes = await buscarNomes(ids);

  return eventos.map((evento) => ({
    ...evento,
    actor_name: nomes.get(evento.actor_id) ?? 'Usuário',
    target_name: evento.target_user_id ? (nomes.get(evento.target_user_id) ?? 'Usuário') : null,
  }));
}
