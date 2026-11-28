import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { adminRoutes } from '@/routes/config/admin';

describe('contrato das rotas administrativas', () => {
  it('não publica o formulário de escrita do catálogo mestre somente leitura', () => {
    expect(adminRoutes.map((route) => route.path)).not.toContain('/admin/cadastros/produto/:id');
  });

  it('publica as metricas de templates de kit e as alcanca a partir da lista de templates', () => {
    expect(adminRoutes.map((route) => route.path)).toContain('/admin/kit-templates/metricas');
    const fonte = readFileSync('src/pages/admin/KitTemplatesAdminPage.tsx', 'utf8');
    expect(fonte).toContain("to=\"/admin/kit-templates/metricas\"");
  });
});
