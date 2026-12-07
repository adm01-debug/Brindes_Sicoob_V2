import { supabase } from "@/integrations/supabase/client";

const UNAUTHENTICATED_MESSAGE = "Usuário não autenticado";
const TABELA = "manager_notification_config";
const COLUNAS = "email_enabled, slack_enabled, slack_webhook_url";

/** Único destino aceito: webhook de entrada do Slack. Evita usar a tabela como proxy para qualquer URL. */
export const SLACK_WEBHOOK_PREFIX = "https://hooks.slack.com/";

export type ManagerNotificationConfig = {
  emailEnabled: boolean;
  slackEnabled: boolean;
  slackWebhookUrl: string | null;
};

export const DEFAULT_MANAGER_NOTIFICATION_CONFIG: ManagerNotificationConfig = {
  emailEnabled: true,
  slackEnabled: false,
  slackWebhookUrl: null,
};

/** Converte string vazia ou só espaços em null — a coluna aceita null, não "". */
export function normalizeSlackWebhookUrl(value: string | null | undefined): string | null {
  const trimmed = (value ?? "").trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** Devolve a mensagem de erro, ou null quando o endereço é aceitável. */
export function validateSlackWebhookUrl(value: string | null | undefined): string | null {
  const url = normalizeSlackWebhookUrl(value);
  if (!url) return null;
  if (!url.startsWith(SLACK_WEBHOOK_PREFIX)) {
    return `O endereço precisa começar com ${SLACK_WEBHOOK_PREFIX}`;
  }
  return null;
}

type ConfigRow = {
  email_enabled: boolean | null;
  slack_enabled: boolean | null;
  slack_webhook_url: string | null;
} | null;

export function readConfig(row: ConfigRow): ManagerNotificationConfig {
  if (!row) return { ...DEFAULT_MANAGER_NOTIFICATION_CONFIG };
  return {
    emailEnabled: row.email_enabled ?? DEFAULT_MANAGER_NOTIFICATION_CONFIG.emailEnabled,
    slackEnabled: row.slack_enabled ?? DEFAULT_MANAGER_NOTIFICATION_CONFIG.slackEnabled,
    slackWebhookUrl: normalizeSlackWebhookUrl(row.slack_webhook_url),
  };
}

export const managerNotificationConfigService = {
  async getConfig(userId: string): Promise<ManagerNotificationConfig> {
    const { data, error } = await supabase
      // rls-allow: preferências do próprio gestor (policy user_id = auth.uid())
      .from(TABELA)
      .select(COLUNAS)
      .eq("user_id", userId)
      .maybeSingle();

    if (error) throw error;
    return readConfig(data);
  },

  /**
   * A tabela não tem UNIQUE em user_id, então não há upsert por conflito:
   * procura a linha do gestor e atualiza; se não existir, cria.
   */
  async saveConfig(userId: string, config: ManagerNotificationConfig): Promise<ManagerNotificationConfig> {
    if (!userId) throw new Error(UNAUTHENTICATED_MESSAGE);

    const webhookError = validateSlackWebhookUrl(config.slackWebhookUrl);
    if (webhookError) throw new Error(webhookError);

    const payload = {
      email_enabled: config.emailEnabled,
      slack_enabled: config.slackEnabled,
      slack_webhook_url: normalizeSlackWebhookUrl(config.slackWebhookUrl),
    };

    const { data: existente, error: erroLeitura } = await supabase
      // rls-allow: preferências do próprio gestor
      .from(TABELA)
      .select("id")
      .eq("user_id", userId)
      .maybeSingle();
    if (erroLeitura) throw erroLeitura;

    if (existente?.id) {
      const { data, error } = await supabase
        // rls-allow: preferências do próprio gestor
        .from(TABELA)
        .update(payload)
        .eq("id", existente.id)
        .select(COLUNAS)
        .single();
      if (error) throw error;
      return readConfig(data);
    }

    const { data, error } = await supabase
      // rls-allow: preferências do próprio gestor
      .from(TABELA)
      .insert({ user_id: userId, ...payload })
      .select(COLUNAS)
      .single();
    if (error) throw error;
    return readConfig(data);
  },
};
