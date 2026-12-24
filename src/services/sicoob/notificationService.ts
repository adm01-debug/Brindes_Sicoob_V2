import { supabase } from '@/integrations/supabase/client';
import type { NotificationDraft } from '@/lib/sicoob/notification-events';

/**
 * SIC-114 — emissor único dos avisos de arte, documento, remessa e avaria.
 *
 * Duas regras que valem para todos os eventos:
 *
 * 1. **Aviso nunca derruba o negócio.** Aprovar uma arte ou registrar uma
 *    avaria tem que funcionar mesmo se a notificação falhar (`notifications`
 *    indisponível, e-mail fora do ar). Por isso todo erro aqui morre no
 *    `catch` e vira log — nada é relançado para o chamador.
 * 2. **O destinatário interno é resolvido pelo banco.** A função
 *    `notify_internal_event` (migration SIC-114) escolhe os usuários a partir
 *    dos papéis, não do navegador. O cliente manda só o evento e a referência.
 */
type NotifyRpc = (
  name: 'notify_internal_event',
  args: Record<string, unknown>,
) => Promise<{ data: unknown; error: { message: string } | null }>;

// A RPC nasce na migration SIC-114; os tipos gerados do Supabase só passam a
// listá-la depois de aplicada em produção. Cast local, no padrão do repo.
const notifyRpc = supabase.rpc as unknown as NotifyRpc;

export async function notifySicoobEvent(draft: NotificationDraft): Promise<void> {
  try {
    const { error } = await notifyRpc('notify_internal_event', {
      p_title: draft.title,
      p_message: draft.message,
      p_type: draft.type,
      p_category: draft.category,
      p_priority: draft.priority,
      p_channels: draft.channels,
      p_action_url: draft.action_url,
      p_source_system: draft.source_system,
      p_source_entity_type: draft.source_entity_type,
      p_source_entity_id: draft.source_entity_id,
    });
    if (error) throw new Error(error.message);
  } catch (e) {
    console.error('[SIC-114] aviso nao entregue:', draft.category, e);
  }
}

/** Variante que aceita `null` para transições que não geram aviso. */
export async function notifySicoobEvents(drafts: Array<NotificationDraft | null>): Promise<void> {
  for (const draft of drafts) {
    if (draft) await notifySicoobEvent(draft);
  }
}
