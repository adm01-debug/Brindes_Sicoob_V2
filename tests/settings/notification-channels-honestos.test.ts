import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

/**
 * ADM-27: o painel oferecia canais que nao existem. `whatsapp_enabled` era
 * gravado e nenhum codigo lia `profiles.phone`, que tem 0 linhas em producao.
 */
const fonte = readFileSync('src/components/settings/NotificationPreferences.tsx', 'utf8');

describe('canais de notificacao so oferecem o que existe (ADM-27)', () => {
  it('nao grava preferencia de WhatsApp sem canal de envio', () => {
    expect(fonte).not.toContain('update({ whatsapp_enabled');
    expect(fonte).toContain('id="whatsapp-notifications" checked={false} disabled');
  });

  it('rotula o canal de app como Push no navegador', () => {
    expect(fonte).toContain('Push no navegador');
    expect(fonte).not.toContain('Alertas em tempo real dentro da plataforma');
  });
});