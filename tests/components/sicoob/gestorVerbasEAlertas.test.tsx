/**
 * SIC-017 — o gestor da Singular distribui verba entre seus PAs e enxerga os
 * avisos da unidade sem depender da Promo.
 *
 * A ficha afirmava que `/gestor/verbas` e `/gestor/alertas` não existiam; a PR
 * #468 já entregou as duas páginas. Este teste trava o contrato para a ficha
 * não voltar a divergir do código.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const RAIZ = process.cwd();
const ler = (rel: string) => readFileSync(resolve(RAIZ, rel), 'utf8');

describe('SIC-017 — verba e alertas no escopo do gestor', () => {
  it('as duas rotas estão registradas no RBAC do Sicoob', () => {
    const rotas = ler('src/routes/config/sicoob-rbac.ts');
    expect(rotas).toContain('path: "/gestor/verbas"');
    expect(rotas).toContain('path: "/gestor/alertas"');
  });

  it('o gestor entra nas rotas; o PA não herda a tela de verbas', () => {
    const politica = ler('src/lib/access/role-policy.ts');
    const verbas = politica.split('\n').find((l) => l.includes("'/gestor/verbas'"));
    const alertas = politica.split('\n').find((l) => l.includes("'/gestor/alertas'"));
    expect(verbas).toContain('BUDGET_AUTHORITY');
    expect(alertas).toContain('MANAGERS');
  });

  it('verbas deixa o gestor definir o teto de cada PA e da Singular', () => {
    const pagina = ler('src/pages/sicoob/GestorBudgetsPage.tsx');
    expect(pagina).toContain('CooperativaCeilingCard');
    expect(pagina).toContain('BudgetsTab');
    // distribuir verba é ação sensível: exige reautenticação (MFA)
    expect(pagina).toContain('MfaGate');
  });

  it('alertas mostra os canais da unidade sem deixar o gestor alterá-los', () => {
    const pagina = ler('src/pages/sicoob/GestorAlertsPage.tsx');
    expect(pagina).toContain('NotificationSettingsTab readOnly');
  });

  it('o painel do gestor linka para verbas dentro do próprio escopo', () => {
    const painel = ler('src/pages/sicoob/GestorDashboardPage.tsx');
    expect(painel).toContain('to="/gestor/verbas"');
    expect(painel).not.toContain('to="/admin/verbas"');
  });

  it('o menu lateral expõe as duas telas ao gestor', () => {
    const menu = ler('src/components/layout/SidebarReorganized.tsx');
    expect(menu).toContain("href: '/gestor/verbas'");
    expect(menu).toContain("href: '/gestor/alertas'");
  });
});
