import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

/**
 * ADM-28: o painel Omnichannel exibia "Taxa de Sucesso: 99.4%" escrito no JSX,
 * sem consultar nada. notification_logs existe e estava vazia em producao.
 */
const fonte = readFileSync('src/components/settings/NotificationOmnichannelPanel.tsx', 'utf8');

describe('taxa de sucesso do painel Omnichannel vem dos logs (ADM-28)', () => {
  it('nao exibe percentual fixo no JSX', () => {
    expect(fonte).not.toMatch(/Taxa de Sucesso"[^}]*value: "\d/);
    expect(fonte).not.toContain('value: "99.4%"');
  });

  it('calcula a taxa a partir dos logs carregados', () => {
    expect(fonte).toContain('function successRate(');
    expect(fonte).toContain('logs: LogItem[]');
    expect(fonte).toContain('logs={logs}');
  });

  it('avisa quando nao ha envio registrado em vez de inventar numero', () => {
    expect(fonte).toContain('Sem dados');
    expect(fonte).toContain('Nenhum envio registrado');
  });
});
