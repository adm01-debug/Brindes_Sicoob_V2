import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { adminRoutes } from '@/routes/config/admin';

describe('contrato das rotas administrativas', () => {
  it('não publica o formulário de escrita do catálogo mestre somente leitura', () => {
    expect(adminRoutes.map((route) => route.path)).not.toContain('/admin/cadastros/produto/:id');
  });

  // ADM-06: o link em AdminUsuariosPage levava a 404 porque a página existia
  // sem rota registrada. Toda página de admin linkada precisa de rota publicada.
  it('publica a rota para a qual a gestão de usuários aponta', () => {
    expect(adminRoutes.map((route) => route.path)).toContain('/admin/usuarios/promover');
  });

  // ADM-07: logAdminAction grava em admin_audit_log, mas nenhuma rota
  // referenciava AdminAuditPage, então o registro nunca era revisto.
  it('publica a trilha de auditoria administrativa para que o que foi registrado possa ser revisto', () => {
    expect(adminRoutes.map((route) => route.path)).toContain('/admin/auditoria');
  });

  // ADM-10: o dashboard executivo existia sem rota e a meta mensal nunca era
  // escrita por ninguém, então a diretoria não via meta x realizado.
  it('publica o dashboard executivo e permite definir a meta mensal pelo portal', () => {
    expect(adminRoutes.map((route) => route.path)).toContain('/admin/business');
    const tracker = readFileSync('src/components/admin/GoalTracker.tsx', 'utf8');
    expect(tracker).toContain('useMonthlySalesGoal');
    expect(tracker).toContain('Definir meta mensal');
  });

  // ADM-16: KitTemplatesMetricsPage lia kit_templates e custom_kits sem rota;
  // registra a rota e o botão que leva até ela a partir da lista.
  it('publica as metricas de templates de kit e as alcanca a partir da lista de templates', () => {
    expect(adminRoutes.map((route) => route.path)).toContain('/admin/kit-templates/metricas');
    const fonte = readFileSync('src/pages/admin/KitTemplatesAdminPage.tsx', 'utf8');
    expect(fonte).toContain("to=\"/admin/kit-templates/metricas\"");
  });

  // Orfa exposta: QuoteApprovalHistoryPage tinha SEO apontando para
  // /orcamentos/historico-aprovacoes mas nenhuma rota a montava.
  // Cuidado de ordem: "/orcamentos/:id" captura qualquer segmento, entao a rota
  // estatica precisa vir ANTES dela para nao ser engolida.
  it('publica o historico de alcadas antes da rota dinamica de orcamento e o alcanca pela lista', () => {
    const fonte = readFileSync('src/routes/config/quotes.ts', 'utf8');
    const historico = fonte.indexOf('"/orcamentos/historico-aprovacoes"');
    const dinamica = fonte.indexOf('path: "/orcamentos/:id"');
    expect(historico).toBeGreaterThan(-1);
    expect(dinamica).toBeGreaterThan(-1);
    expect(historico).toBeLessThan(dinamica);

    const lista = readFileSync('src/pages/QuotesListPage.tsx', 'utf8');
    expect(lista).toContain("'/orcamentos/historico-aprovacoes'");
  });
});
