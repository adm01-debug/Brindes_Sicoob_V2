import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MANAGER_NOTIFICATION_CONFIG,
  normalizeSlackWebhookUrl,
  readConfig,
  validateSlackWebhookUrl,
} from '@/services/sicoob/managerNotificationConfigService';

describe('normalizeSlackWebhookUrl', () => {
  it('devolve null para vazio, só espaços e nulo', () => {
    expect(normalizeSlackWebhookUrl('')).toBeNull();
    expect(normalizeSlackWebhookUrl('   ')).toBeNull();
    expect(normalizeSlackWebhookUrl(null)).toBeNull();
    expect(normalizeSlackWebhookUrl(undefined)).toBeNull();
  });

  it('remove espaços em volta de um endereço válido', () => {
    expect(normalizeSlackWebhookUrl('  https://hooks.slack.com/services/x  ')).toBe(
      'https://hooks.slack.com/services/x',
    );
  });
});

describe('validateSlackWebhookUrl', () => {
  it('aceita vazio (canal desligado) e endereço do Slack', () => {
    expect(validateSlackWebhookUrl('')).toBeNull();
    expect(validateSlackWebhookUrl('https://hooks.slack.com/services/T/B/x')).toBeNull();
  });

  it('recusa qualquer domínio fora do Slack para não virar proxy de URL arbitrária', () => {
    expect(validateSlackWebhookUrl('https://exemplo.com/webhook')).toMatch(/hooks\.slack\.com/);
    expect(validateSlackWebhookUrl('http://hooks.slack.com/services/x')).toMatch(/hooks\.slack\.com/);
  });
});

describe('readConfig', () => {
  it('sem linha salva devolve o padrão (e-mail ligado, Slack desligado)', () => {
    expect(readConfig(null)).toEqual({ ...DEFAULT_MANAGER_NOTIFICATION_CONFIG });
  });

  it('usa o padrão quando a coluna vem nula e normaliza o webhook', () => {
    expect(
      readConfig({ email_enabled: null, slack_enabled: null, slack_webhook_url: '   ' }),
    ).toEqual({ emailEnabled: true, slackEnabled: false, slackWebhookUrl: null });
  });

  it('preserva o que o gestor escolheu', () => {
    expect(
      readConfig({ email_enabled: false, slack_enabled: true, slack_webhook_url: 'https://hooks.slack.com/services/a' }),
    ).toEqual({ emailEnabled: false, slackEnabled: true, slackWebhookUrl: 'https://hooks.slack.com/services/a' });
  });
});
