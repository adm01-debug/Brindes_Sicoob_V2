import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { encontrarCanal, validarCanal } from '@/lib/notification-channel-catalog';

/**
 * ADM-27: o painel oferecia canais que nao existem. `whatsapp_enabled` era
 * gravado e nenhum codigo lia `profiles.phone`.
 * Resolvido no canal WhatsApp: o despachante entrega pelo Zapp Web V2 quando o
 * colaborador tem telefone em `profiles.phone` (PR `feat-zapp-whatsapp`). SMS
 * segue sem entrega e por isso continua so desligado.
 */
const fonte = readFileSync('src/components/settings/NotificationPreferences.tsx', 'utf8');

describe('canais de notificacao so oferecem o que existe (ADM-27)', () => {
  it('grava a preferencia de WhatsApp porque o canal tem entrega pelo Zapp Web V2', () => {
    expect(fonte).toContain('update({ whatsapp_enabled');
    expect(fonte).toContain('Zapp Web V2');
    expect(encontrarCanal('whatsapp')?.entregaImplementada).toBe(true);
    expect(encontrarCanal('whatsapp')?.provedor).toBe('zapp_web_v2');
  });

  it('mantem SMS sem entrega implementada', () => {
    expect(encontrarCanal('sms')?.entregaImplementada).toBe(false);
    expect(validarCanal('sms', true)).toMatch(/não tem entrega implementada/);
  });

  it('rotula o canal de app como Push no navegador', () => {
    expect(fonte).toContain('Push no navegador');
    expect(fonte).not.toContain('Alertas em tempo real dentro da plataforma');
  });
});