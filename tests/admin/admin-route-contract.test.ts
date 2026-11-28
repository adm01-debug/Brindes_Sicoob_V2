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
});
