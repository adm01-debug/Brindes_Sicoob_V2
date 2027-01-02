import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";

/**
 * A arte pode ser anexada antes de o mockup existir, e aí nasce sem
 * `mockup_id`. Quando o mockup é salvo, vincula só as artes anexadas nesta
 * tela: as soltas de outros trabalhos do usuário não são deste mockup.
 */
export function useLinkArtToMockup(attachments: ReadonlyArray<{ id: string }>, mockupId?: string | null) {
  const ids = attachments.map((attachment) => attachment.id).join(",");
  useEffect(() => {
    if (!mockupId || !ids) return;
    void supabase
      .from("art_file_attachments")
      .update({ mockup_id: mockupId })
      .in("id", ids.split(","))
      .is("mockup_id", null)
      .then(({ error }) => {
        if (error) logger.warn("[mockup] falha ao vincular artes ao mockup", error);
      });
  }, [ids, mockupId]);
}
