import { describe, expect, it } from 'vitest';
import { navGroups, withItemBadge } from '@/components/layout/SidebarReorganized';

describe('navegaÃ§Ã£o lateral por papel', () => {
  it('expÃµe os painÃ©is de gestÃ£o aos papÃ©is Sicoob autorizados', () => {
    const portal = navGroups.find((group) => group.id === 'sicoob-portal');
    const quotes = navGroups.find((group) => group.id === 'quotes');
    const manager = portal?.items.find((item) => item.href === '/gestor');
    const approvals = quotes?.items.find((item) => item.href === '/gestor/aprovacoes');

    expect(manager?.adminOnly).not.toBe(true);
    expect(manager?.allowedRoles).toContain('gestor_compras');
    expect(approvals?.allowedRoles).toContain('gerente_pa');
  });

  it('aplica contadores tambÃ©m a itens filhos', () => {
    const admin = navGroups.find((group) => group.id === 'admin');
    expect(admin).toBeDefined();

    const enriched = withItemBadge(admin!, '/admin/usuarios?tab=discounts', 4);
    const users = enriched.items.find((item) => item.href === '/admin/usuarios');
    const discounts = users?.children?.find(
      (item) => item.href === '/admin/usuarios?tab=discounts',
    );

    expect(discounts?.badge).toBe(4);
  });

  it('FE-011: oferece a fila "Aprovações Singular" apontando para a lista filtrada', () => {
    const quotes = navGroups.find((group) => group.id === 'quotes');
    const item = quotes?.items.find((i) => i.label === 'Aprovações Singular');
    expect(item?.href).toBe('/orcamentos?status=pending_singular_approval');
    expect(item?.allowedRoles).toEqual(['dev', 'gestor_compras', 'comprador_singular']);
  });

  it('FE-011: o contador de aprovações Singular aparece no item da fila, não em Gestão Singular', () => {
    const quotes = navGroups.find((group) => group.id === 'quotes');
    const enriched = withItemBadge(quotes!, '/orcamentos?status=pending_singular_approval', 3);
    const fila = enriched.items.find((i) => i.label === 'Aprovações Singular');
    const gestao = enriched.items.find((i) => i.href === '/gestor/orcamentos');
    expect(fila?.badge).toBe(3);
    expect(gestao?.badge).toBeUndefined();
  });
});
