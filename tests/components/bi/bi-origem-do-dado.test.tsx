/**
 * ADM-34 — catraca: painel do BI 360 que lê o histórico do cliente tem de dizer
 * de onde o número veio.
 *
 * `useClientBI` devolve `MOCK_CLIENT_STATS` para o cliente de demonstração.
 * Seis painéis liam esse número e renderizavam sem nenhum indicativo — o
 * vendedor via saúde, risco de churn, linha do tempo, lookalikes, briefing e
 * resumo executivo calculados sobre histórico inventado. Este arquivo trava o
 * contrato: quem consome o histórico renderiza `BIDataSourceBadge` (direto ou
 * recebendo a origem por prop) ou declara exceção aqui, com motivo.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';

const DIR = 'src/components/bi';

/** Painéis que leem o histórico e, por decisão registrada, não mostram o selo. */
const EXCECOES = new Map<string, string>([
  // Mostra a origem em texto corrido no tooltip do próprio cartão (RadarHelp).
  ['ClientCategoryRadar.tsx', 'tooltip RadarHelp descreve a origem em texto'],
  // Já tem selo próprio desde a correção do carimbo "Dados reais" (OrigemDoDado).
  ['ClientVsIndustryComparison.tsx', 'componente OrigemDoDado, selo próprio'],
  // Não renderiza número: só monta o contexto e já envia as flags de mock ao copilot.
  ['BIAiCopilot.tsx', 'repassa *IsMock no contexto enviado à edge bi-copilot'],
]);

const HOOKS_DE_HISTORICO = /useClientBI|useChurnRisk|useClientHealthScore/;

function arquivosQueLeemHistorico(): string[] {
  return readdirSync(DIR)
    .filter((nome) => nome.endsWith('.tsx'))
    .filter((nome) => HOOKS_DE_HISTORICO.test(readFileSync(`${DIR}/${nome}`, 'utf8')));
}

describe('origem do dado nos painéis de BI', () => {
  it('todo painel que lê o histórico do cliente anuncia a origem', () => {
    const faltando = arquivosQueLeemHistorico().filter((nome) => {
      if (EXCECOES.has(nome)) return false;
      const fonte = readFileSync(`${DIR}/${nome}`, 'utf8');
      return !/BIDataSourceBadge|isMock/.test(fonte);
    });
    expect(faltando, `painéis sem indicativo de origem: ${faltando.join(', ')}`).toEqual([]);
  });

  it('as exceções declaradas continuam existindo e continuam justificadas', () => {
    const existentes = new Set(readdirSync(DIR));
    for (const [nome, motivo] of EXCECOES) {
      expect(existentes.has(nome), `exceção obsoleta: ${nome}`).toBe(true);
      const fonte = readFileSync(`${DIR}/${nome}`, 'utf8');
      expect(/isMock/.test(fonte), `${nome} alegava "${motivo}" mas não olha isMock`).toBe(true);
    }
  });

  it('o selo compartilhado é usado pelos seis painéis corrigidos', () => {
    const corrigidos = [
      'BIBriefingMode.tsx',
      'ChurnRiskBanner.tsx',
      'ClientHealthHero.tsx',
      'ClientLookalikes.tsx',
      'EnrichedOrdersTimeline.tsx',
      'ExecutiveSummaryButton.tsx',
    ];
    for (const nome of corrigidos) {
      const fonte = readFileSync(`${DIR}/${nome}`, 'utf8');
      expect(/BIDataSourceBadge/.test(fonte), `${nome} perdeu o selo`).toBe(true);
    }
  });
});

const churn = vi.fn();
const cats = vi.fn();
vi.mock('@/hooks/bi/useChurnRisk', () => ({ useChurnRisk: () => churn() }));
vi.mock('@/hooks/bi/useClientCategoryAffinity', () => ({ useClientCategoryAffinity: () => cats() }));

const { ChurnRiskBanner } = await import('@/components/bi/ChurnRiskBanner');

describe('ChurnRiskBanner com histórico simulado', () => {
  beforeEach(() => {
    cats.mockReturnValue({ favorite: null, categories: [], isError: false });
    churn.mockReturnValue({
      atRisk: true,
      severity: 'high',
      daysSinceLastOrder: 200,
      averageInterval: 30,
      reason: 'Última compra há 200d',
      suggestedAction: 'Ligar hoje',
      isMock: false,
      isUnavailable: false,
    });
  });

  it('dado real: sem selo e com o botão de WhatsApp', () => {
    render(<ChurnRiskBanner clientId="c1" clientName="Coop" clientPhone="11999999999" />);
    expect(screen.queryByTestId('bi-data-source-badge')).toBeNull();
    expect(screen.getByRole('link', { name: /Ligar \/ WhatsApp/i })).toBeInTheDocument();
  });

  it('dado simulado: anuncia o selo e não oferece disparo para o cliente real', () => {
    churn.mockReturnValue({
      atRisk: true,
      severity: 'high',
      daysSinceLastOrder: 200,
      averageInterval: 30,
      reason: 'Última compra há 200d',
      suggestedAction: 'Ligar hoje',
      isMock: true,
      isUnavailable: false,
    });
    render(<ChurnRiskBanner clientId="c1" clientName="Coop" clientPhone="11999999999" />);
    expect(screen.getByTestId('bi-data-source-badge').dataset.source).toBe('simulado');
    expect(screen.queryByRole('link', { name: /Ligar \/ WhatsApp/i })).toBeNull();
  });
});
