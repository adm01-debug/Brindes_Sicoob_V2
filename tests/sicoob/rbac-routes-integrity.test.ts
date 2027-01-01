import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { sicoobRoutes } from '../../src/routes/config/sicoob';
import { toolRoutes } from '../../src/routes/config/tools';
import { productRoutes } from '../../src/routes/config/products';
import { RBAC_ROUTES } from '../../src/lib/rbac/route-matrix';
import { adminRoutes } from '../../src/routes/config/admin';
import { navGroups, hasDeclaredAccess, hasRouteAccess } from '../../src/components/layout/SidebarReorganized';
import { hasRequiredRole } from '../../src/lib/access/role-policy';
import { isAdminOnlyPath } from '../../src/lib/navigation/restricted-routes';

describe('SICOOB RBAC Routes Integrity', () => {
  it('should contain all matrix-mandated routes', () => {
    const paths = sicoobRoutes.map(r => r.path);
    expect(paths).toContain('/pa/verba');
    expect(paths).toContain('/dashboard-pa');
    expect(paths).toContain('/gestor');
    expect(paths).toContain('/vendedor/dashboard');
  });

  it('registra a instalação do PWA como rota autenticada', () => {
    // O item "Instalar App" do menu mobile (Header.tsx:118) navega para
    // /instalar e a página existe, mas a rota nunca foi registrada: o toque
    // caía no NotFound. Esta catraca impede a rota de se perder de novo.
    expect(toolRoutes.map((route) => route.path)).toContain('/instalar');

    const entrada = RBAC_ROUTES.find((route) => route.path === '/instalar');
    expect(entrada).toMatchObject({ guard: 'ProtectedRoute', role: 'authenticated' });
  });

  it('o cadastro de Centrais tem rota, guarda de admin e entrada no menu', () => {
    // sicoob_centrais só tinha política de leitura, e a tela de CRUD existia
    // sem rota: a Promo não conseguia cadastrar Central pelo sistema.
    expect(adminRoutes.map((route) => route.path)).toContain('/admin/centrais');

    const entrada = RBAC_ROUTES.find((route) => route.path === '/admin/centrais');
    expect(entrada).toMatchObject({ guard: 'AdminRoute', role: 'admin' });

    const itens = navGroups
      .flatMap((grupo) => grupo.items)
      .flatMap((item) => [item, ...(item.children ?? [])])
      .filter((item) => item.href === '/admin/centrais');
    expect(itens).toHaveLength(1);

    // Caso positivo: a catraca de visibilidade só reprova quem vê demais. Se
    // Centrais sumisse do menu para supervisores, ela continuaria verde.
    const item = itens[0]!;
    const enxerga = (papel: string) => {
      const isDev = papel === 'dev';
      return hasDeclaredAccess(item, isDev, [papel])
        && hasRouteAccess('/admin/centrais', isDev, [papel]);
    };
    expect(enxerga('dev')).toBe(true);
    expect(enxerga('supervisor')).toBe(true);
    for (const papel of ['gerente_pa', 'comprador_pac', 'comprador_singular', 'vendedor']) {
      expect(enxerga(papel), `${papel} não deve enxergar Centrais`).toBe(false);
    }

    // O grupo pai é filtrado antes dos itens em useVisibleSidebarGroups: se
    // "Estrutura SICOOB" virasse restrito a dev, Centrais sumiria para o
    // supervisor sem que as checagens acima falhassem.
    const grupoPai = navGroups.filter((grupo) =>
      grupo.items.some((item) => (item.children ?? []).some((filho) => filho.href === '/admin/centrais')),
    );
    expect(grupoPai).toHaveLength(1);
    expect(grupoPai[0]?.devOnly ?? false).toBe(false);
    expect(grupoPai[0]?.adminOnly ?? false).toBe(true);
  });

  it('Dropbox só aparece no menu para a equipe interna', () => {
    const item = navGroups.flatMap((grupo) => grupo.items).find((candidato) => candidato.href === '/dropbox')!;
    const enxerga = (papel: string) => hasDeclaredAccess(item, papel === 'dev', [papel])
      && hasRouteAccess('/dropbox', papel === 'dev', [papel]);
    expect(['dev', 'supervisor'].every(enxerga)).toBe(true);
    expect(['gestor_compras', 'comprador_singular', 'gerente_pa', 'comprador_pac', 'vendedor', 'agente'].filter(enxerga)).toEqual([]);
  });

  it('nenhum item de menu leva a /403: a visibilidade segue a guarda de rota', () => {
    // O menu usava `isSupervisorOrAbove` (que inclui gestor_compras) para decidir
    // quem vê /admin/*, mas o AdminRoute exige dev|supervisor. Resultado: gestor
    // via "Centrais" e caía em 403. Esta catraca amarra a visibilidade à guarda.
    const papeis = [
      'dev', 'supervisor', 'gestor_compras', 'comprador_singular',
      'gerente_pa', 'comprador_pac', 'vendedor', 'agente',
    ];
    const todosItens = navGroups.flatMap((grupo) =>
      grupo.items.flatMap((item) => [item, ...(item.children ?? [])]),
    );
    const vazamentos: string[] = [];

    for (const papel of papeis) {
      const isDev = papel === 'dev';
      for (const item of todosItens) {
        const href = item.href ?? '';
        const visivel = hasDeclaredAccess(item, isDev, [papel]) && hasRouteAccess(href, isDev, [papel]);
        if (!visivel || !isAdminOnlyPath(href)) continue;
        if (!hasRequiredRole([papel], 'supervisor')) vazamentos.push(`${papel} -> ${href}`);
      }
    }

    expect(vazamentos).toEqual([]);

    // A visibilidade do menu tem de concordar com a guarda declarada na matriz,
    // que e o que o router aplica (AdminRoute = supervisor+, DevRoute = dev).
    // Sem isto o teste de menu poderia passar com um menu que mente sobre a guarda.
    const exigeGuarda = (guard: string | undefined, papel: string, isDev: boolean) => {
      if (guard === 'AdminRoute') return hasRequiredRole([papel], 'supervisor');
      if (guard === 'DevRoute') return isDev;
      return true;
    };
    const conferidos: string[] = [];
    for (const item of todosItens) {
      const caminho = (item.href ?? '').split('?')[0];
      if (!caminho.startsWith('/admin')) continue;
      const entrada = RBAC_ROUTES.find((route) => route.path === caminho);
      expect(entrada, `rota ${caminho} sem entrada na matriz de RBAC`).toBeDefined();
      conferidos.push(caminho);
      for (const papel of papeis) {
        const isDev = papel === 'dev';
        const visivel = hasDeclaredAccess(item, isDev, [papel])
          && hasRouteAccess(item.href ?? '', isDev, [papel]);
        if (!visivel) continue;
        expect(
          exigeGuarda(entrada?.guard, papel, isDev),
          `${papel} enxerga ${caminho}, cuja guarda e ${entrada?.guard}`,
        ).toBe(true);
      }
    }
    expect(conferidos.length).toBeGreaterThanOrEqual(10);
  });

  it('todo destino do menu mobile tem rota registrada', () => {
    // Caso geral: item de menu apontando para caminho sem rota vira NotFound em
    // produção, como aconteceu com /instalar. Os três destinos do menu mobile
    // de Header.tsx:118 são /favoritos, /comparar e /instalar.
    const registradas = new Set<string>([
      ...toolRoutes.map((route) => route.path as string),
      ...productRoutes.map((route) => route.path as string),
      ...sicoobRoutes.map((route) => route.path as string),
    ]);

    expect(['/favoritos', '/comparar', '/instalar'].filter((d) => !registradas.has(d))).toEqual([]);
  });
  describe('matriz RBAC como retrato fiel das rotas (ADM-13)', () => {
    const caminhos = (fonte: string) =>
      Array.from(fonte.matchAll(/path: ['"]([^'"]+)['"]/g), (m) => m[1]!);

    it('toda rota de admin registrada tem entrada na matriz, com AdminRoute e AAL2', () => {
      const registradas = caminhos(readFileSync('src/routes/config/admin.ts', 'utf8'));

      for (const path of registradas) {
        const entrada = RBAC_ROUTES.find((route) => route.path === path);
        expect(entrada, `${path} registrada em admin.ts mas ausente da matriz RBAC`).toBeDefined();
        if (path === '/admin/temas') continue;
        expect(entrada, `${path} deveria exigir AdminRoute`).toMatchObject({ guard: 'AdminRoute', mfaAal2: true });
      }
    });

    it('toda rota registrada em dev.ts tem entrada na matriz exigindo DevRoute e AAL2', () => {
      const registradas = caminhos(readFileSync('src/routes/config/dev.ts', 'utf8'));

      for (const path of registradas) {
        const entrada = RBAC_ROUTES.find((route) => route.path === path);
        expect(entrada, `${path} registrada em dev.ts mas ausente da matriz RBAC`).toBeDefined();
        expect(entrada, `${path} deveria exigir DevRoute`).toMatchObject({ guard: 'DevRoute', mfaAal2: true });
      }
    });
  });
});
