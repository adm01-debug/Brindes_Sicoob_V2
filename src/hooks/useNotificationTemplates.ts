/**
 * useNotificationTemplates — modelos de texto das notificações (`notification_templates`).
 *
 * CRUD direto na tabela; a RLS libera só `is_admin()`. A validação (variáveis
 * permitidas pelo evento, limites de tamanho, evento/canal do catálogo) roda
 * aqui antes de gravar, com as mesmas funções puras da edge. Sem linha, a edge
 * usa o texto padrão do código.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  LIMITE_MENSAGEM,
  LIMITE_TITULO,
  encontrarEvento,
  validarTexto,
  type CanalModelo,
} from "@/lib/notification-template-render";

export interface ModeloSalvoUi {
  id: string;
  system: string;
  event_type: string;
  channel: string;
  title_template: string;
  message_template: string;
  updated_at: string | null;
}

export interface FormularioModelo {
  system: string;
  event_type: string;
  channel: CanalModelo;
  title_template: string;
  message_template: string;
}

const CHAVE = ["notification-templates"] as const;

/** Erros (PT-BR) do formulário; lista vazia = pode gravar. */
export function validarModelo(form: FormularioModelo): string[] {
  const evento = encontrarEvento(form.system, form.event_type);
  if (!evento) return ["Evento fora do catálogo"];
  if (!evento.canais.includes(form.channel)) return ["Canal sem suporte para este evento"];
  const permitidas = evento.variaveis.map((v) => v.nome);
  return [
    ...validarTexto(form.title_template, permitidas, LIMITE_TITULO, "Título"),
    ...validarTexto(form.message_template, permitidas, LIMITE_MENSAGEM, "Mensagem"),
  ];
}

export function useNotificationTemplates() {
  return useQuery({
    queryKey: CHAVE,
    queryFn: async (): Promise<ModeloSalvoUi[]> => {
      const { data, error } = await supabase
        .from("notification_templates")
        .select("id, system, event_type, channel, title_template, message_template, updated_at")
        .order("system")
        .order("event_type");
      if (error) throw error;
      return (data ?? []) as ModeloSalvoUi[];
    },
  });
}

export function useSalvarModelo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (form: FormularioModelo) => {
      const erros = validarModelo(form);
      const evento = encontrarEvento(form.system, form.event_type);
      if (erros.length || !evento) throw new Error(erros.join("; ") || "Evento fora do catálogo");
      const { error } = await supabase.from("notification_templates").upsert(
        {
          system: form.system,
          event_type: form.event_type,
          channel: form.channel,
          title_template: form.title_template.trim(),
          message_template: form.message_template.trim(),
          variables: evento.variaveis.map((v) => v.nome),
        },
        { onConflict: "system,event_type,channel" },
      );
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CHAVE }),
  });
}

export function useRemoverModelo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("notification_templates").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CHAVE }),
  });
}
