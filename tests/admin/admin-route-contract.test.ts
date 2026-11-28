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

  // ADM-16: KitTemplatesMetricsPage lia kit_templates e custom_kits sem rota;
  // registra a rota e o botão que leva até ela a partir da lista.
  it('publica as metricas de templates de kit e as alcanca a partir da lista de templates', () => {
    expect(adminRoutes.map((route) => route.path)).toContain('/admin/kit-templates/metricas');
    const fonte = readFileSync('src/pages/admin/KitTemplatesAdminPage.tsx', 'utf8');
    expect(fonte).toContain("to=\"/admin/kit-templates/metricas\"");
  });
});
