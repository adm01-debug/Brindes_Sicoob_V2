import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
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

  // ADM-14: /admin/temas personaliza o tema em localStorage (dado do próprio
  // usuário), mas ficava solto entre os Feature Modules e o grupo Admin, fora
  // do bloco que monta o MainLayout, então não herdava a navegação das demais
  // telas logadas.
  it('mantém a página de temas no mesmo grupo das rotas compartilhadas', () => {
    const app = readFileSync('src/App.tsx', 'utf-8');
    const temas = app.indexOf('path="/admin/temas"');
    const compartilhadas = app.indexOf('{/* Shared App Routes */}');
    expect(temas).toBeGreaterThan(-1);
    expect(compartilhadas).toBeGreaterThan(-1);
    expect(temas).toBeGreaterThan(compartilhadas);
    // E nunca de volta entre os Feature Modules (antes do grupo Admin).
    expect(temas).toBeGreaterThan(app.indexOf('{/* Admin & Sicoob Group */}'));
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

  // Auditoria orfa: AuditEvidenceDashboard lia rls_denial_log com polling de 30s
  // sem rota, e o botao "Dossier Enterprise" da trilha apontava para
  // /admin/auditoria/enterprise, que nunca existiu (link morto).
  it('publica o dashboard de evidencias e nenhum botao aponta para rota inexistente', () => {
    expect(adminRoutes.map((route) => route.path)).toContain('/admin/auditoria/evidencias');

    const trilha = readFileSync('src/pages/admin/AdminAuditPage.tsx', 'utf8');
    expect(trilha).not.toContain("navigate('/admin/auditoria/enterprise')");
    expect(trilha).toContain("navigate('/admin/auditoria/evidencias')");
  });

  // qa_runs tem registros reais, QARunDetailPage le qa_run_steps e declara
  // /admin/qa/run/:id no SEO, mas nem a rota nem uma lista existiam.
  it('publica o detalhe de execucao de QA e alcanca pela tela de pre-flight', () => {
    expect(adminRoutes.map((route) => route.path)).toContain('/admin/qa/run/:id');

    const preflight = readFileSync('src/pages/admin/qa/PreflightPage.tsx', 'utf8');
    expect(preflight).toContain("from('qa_runs')");
    expect(preflight).toContain('/admin/qa/run/${run.id}');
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
  // ADM-21: /admin/seguranca/chaves existia em dev.ts mas nenhuma tela linkava.
  // mcp_api_keys existe em producao e mcp_access_violations tem registros.
  it('alcanca a gestao de chaves MCP a partir da central de seguranca', () => {
    const seguranca = readFileSync('src/pages/admin/AdminSegurancaPage.tsx', 'utf8');
    expect(seguranca).toContain('<McpKeysList />');
    expect(seguranca).toContain('value="chaves"');
  });
});
