import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { adminRoutes } from '@/routes/config/admin';

describe('contrato das rotas administrativas', () => {
  it('não publica o formulário de escrita do catálogo mestre somente leitura', () => {
    expect(adminRoutes.map((route) => route.path)).not.toContain('/admin/cadastros/produto/:id');
  });

  // ADM-14: /admin/temas personaliza o tema em localStorage (dado do próprio
  // usuário), mas ficava fora do grupo protegido e o menu mostrava "Skins" a
  // todos; vendedor clicava e caía em 403. Precisa estar sob ProtectedRoute.
  it('mantém a página de temas no mesmo grupo das rotas compartilhadas', () => {
    // ADM-14: o menu "Skins" navega para /admin/temas. A rota ficava solta entre
    // os Feature Modules e o grupo Admin, fora do bloco que monta o MainLayout,
    // então não herdava a estrutura de navegação das demais telas logadas.
    const app = readFileSync('src/App.tsx', 'utf-8');
    const temas = app.indexOf('path="/admin/temas"');
    const compartilhadas = app.indexOf('{/* Shared App Routes */}');
    expect(temas).toBeGreaterThan(-1);
    expect(compartilhadas).toBeGreaterThan(-1);
    expect(temas).toBeGreaterThan(compartilhadas);
    // E nunca de volta entre os Feature Modules (antes do grupo Admin).
    expect(temas).toBeGreaterThan(app.indexOf('{/* Admin & Sicoob Group */}'));
  });
});
