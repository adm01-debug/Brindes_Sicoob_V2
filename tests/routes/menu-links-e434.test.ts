/**
 * E434 - Links do menu e das telas: todo destino visivel para um papel precisa
 * existir no roteador e ser permitido pela mesma regra que protege a rota.
 *
 * A visibilidade sai das funcoes que o menu realmente usa (`hasDeclaredAccess`,
 * `hasRouteAccess`); a permissao sai dos guards que o router realmente usa
 * (`AdminRoute` = dev|supervisor via `hasRequiredRole`, `DevRoute` = dev,
 * `SicoobRoute` = `rolesForSicoobPath`).
 */
import { describe, expect, it } from 'vitest';
import {
  navGroups,
  hasDeclaredAccess,
  hasRouteAccess,
  type NavGroup,
} from '@/components/layout/SidebarReorganized';
import { hasRequiredRole, rolesForSicoobPath } from '@/lib/access/role-policy';
import { isAdminOnlyPath, isDevOnlyPath } from '@/lib/navigation/restricted-routes';
import { RBAC_ROUTES } from '@/lib/rbac/route-matrix';
import { adminRoutes } from '@/routes/config/admin';
import { devRoutes } from '@/routes/config/dev';
import { productRoutes } from '@/routes/config/products';
import { publicRoutes } from '@/routes/config/public';
import { quoteRoutes } from '@/routes/config/quotes';
import { sicoobRoutes } from '@/routes/config/sicoob';
import { toolRoutes } from '@/routes/config/tools';

type Papel = 'dev' | 'supervisor' | 'gestor_compras' | 'comprador_singular'
  | 'gerente_pa' | 'comprador_pac' | 'vendedor' | 'agente';

const PAPEIS: Papel[] = [
  'dev', 'supervisor', 'gestor_compras', 'comprador_singular',
  'gerente_pa', 'comprador_pac', 'vendedor', 'agente',
];

type ItemMenu = NonNullable<NavGroup['items'][number]>;

const itens = navGroups.flatMap((grupo) =>
  grupo.items.flatMap((item) => [
    { grupo: grupo.id, item },
    ...(item.children ?? []).map((filho) => ({ grupo: grupo.id, item: filho })),
  ]),
);

type RotaRegistrada = {
  path: string;
  escopo: 'publica' | 'autenticada' | 'admin' | 'sicoob' | 'dev';
};

const ROTAS: RotaRegistrada[] = [
  ...publicRoutes.map((r) => ({ path: r.path, escopo: 'publica' as const })),
  ...productRoutes.map((r) => ({ path: r.path, escopo: 'autenticada' as const })),
  ...quoteRoutes.map((r) => ({ path: r.path, escopo: 'autenticada' as const })),
  ...toolRoutes.map((r) => ({ path: r.path, escopo: 'autenticada' as const })),
  ...adminRoutes.map((r) => ({ path: r.path, escopo: 'admin' as const })),
  ...sicoobRoutes.map((r) => ({ path: r.path, escopo: 'sicoob' as const })),
  ...devRoutes.map((r) => ({ path: r.path, escopo: 'dev' as const })),
  { path: '/', escopo: 'autenticada' },
  { path: '/dashboard', escopo: 'autenticada' },
  { path: '/perfil', escopo: 'autenticada' },
  { path: '/configuracoes', escopo: 'autenticada' },
  { path: '/seguranca', escopo: 'autenticada' },
  { path: '/pedidos', escopo: 'autenticada' },
  { path: '/pedidos/:id', escopo: 'autenticada' },
  { path: '/clientes', escopo: 'autenticada' },
  { path: '/clientes/:id', escopo: 'autenticada' },
  { path: '/notificacoes', escopo: 'autenticada' },
  { path: '/admin/temas', escopo: 'autenticada' },
  { path: '/minhas-skins', escopo: 'autenticada' },
  { path: '/pedidos/:id/auditoria', escopo: 'autenticada' },
  { path: '/403', escopo: 'autenticada' },
  { path: '/admin/aprovacoes-desconto', escopo: 'admin' },
  { path: '/admin/design-system/colors', escopo: 'admin' },
  { path: '/admin/saude-testes', escopo: 'admin' },
  { path: '/admin/recomendacoes-ramo', escopo: 'admin' },
];

/** Remove query string/hash e barra final; mantem o parametro. */
function normalizarHref(href: string): string {
  const caminho = href.split('#')[0].split('?')[0];
  return caminho.length > 1 ? caminho.replace(/\/+$/, '') : caminho;
}

function pareceParam(segmento: string): boolean {
  return segmento.startsWith(':') || segmento.startsWith('*');
}

/** Caminho registrado casa com o destino (segmento a segmento, :param casa qualquer um)? */
function casaRota(destino: string, rota: string): boolean {
  const a = destino.split('/').filter(Boolean);
  const b = rota.split('/').filter(Boolean);
  if (b.length !== a.length) return false;
  return b.every((segmento, i) => pareceParam(segmento) || segmento === a[i]);
}

function rotaRegistrada(destino: string): RotaRegistrada | undefined {
  return ROTAS.find((r) => r.path === destino) ?? ROTAS.find((r) => casaRota(destino, r.path));
}

/**
 * Destinos dinamicos (montados em tempo de execucao, ex. `/orcamentos/${id}`):
 * nao sao ignorados; ficam listados a parte e cada padrao tem de cair em rota
 * registrada.
 */
const DESTINOS_DINAMICOS: Array<{ origem: string; padrao: string; amostra: string }> = [
  { origem: 'QuoteViewPage (orcamento aberto)', padrao: '/orcamentos/:id', amostra: '/orcamentos/00000000-0000-0000-0000-000000000000' },
  { origem: 'OrderDetailPage (pedido)', padrao: '/pedidos/:id', amostra: '/pedidos/123' },
  { origem: 'ClientDetailPage (cliente)', padrao: '/clientes/:id', amostra: '/clientes/123' },
  { origem: 'SicoobRoute (pedido Sicoob)', padrao: '/sicoob/pedidos/:id', amostra: '/sicoob/pedidos/123' },
  { origem: 'OrderAuditPage (auditoria do pedido)', padrao: '/pedidos/:id/auditoria', amostra: '/pedidos/123/auditoria' },
];

/** O que o guard real deixa o papel ver numa rota registrada. */
function guardaPermite(rota: RotaRegistrada, papel: Papel, isDev: boolean): boolean {
  if (rota.escopo === 'publica' || rota.escopo === 'autenticada') return true;
  if (rota.escopo === 'dev') return isDev;
  if (rota.escopo === 'admin') {
    if (rota.path === '/admin/temas') return true;
    return hasRequiredRole([papel] as never, 'supervisor');
  }
  // sicoob: SicoobRoute consulta SICOOB_ROUTE_ACCESS; fora da tabela libera.
  const roles = rolesForSicoobPath(rota.path);
  if (roles.length === 0) return true;
  return roles.includes(papel);
}

/** Visibilidade do item no menu para o papel (mesma regra do useVisibleSidebarGroups). */
function visivelNoMenu(item: ItemMenu, grupoId: string, papel: Papel, isDev: boolean): boolean {
  const grupo = navGroups.find((g) => g.id === grupoId);
  if (grupo?.adminOnly && !hasRequiredRole([papel] as never, 'supervisor')) return false;
  if (grupo?.devOnly && !isDev) return false;
  return hasDeclaredAccess(item, isDev, [papel] as never) && hasRouteAccess(item.href ?? '', isDev, [papel] as never);
}

type Defeito = { papel: Papel; origem: string; href: string; motivo: string };

function defeitosDoPapel(papel: Papel): Defeito[] {
  const isDev = papel === 'dev';
  const defeitos: Defeito[] = [];
  for (const { grupo, item } of itens) {
    const href = item.href?.trim();
    if (!href || !href.startsWith('/')) continue; // href vazio = grupo/submenu; externos ficam de fora
    if (!visivelNoMenu(item, grupo, papel, isDev)) continue;
    const destino = normalizarHref(href);
    const rota = rotaRegistrada(destino);
    if (!rota) {
      defeitos.push({ papel, origem: item.label, href, motivo: 'rota inexistente (404)' });
      continue;
    }
    if (!guardaPermite(rota, papel, isDev)) {
      defeitos.push({
        papel,
        origem: item.label,
        href,
        motivo: `rota ${rota.path} (${rota.escopo}) nega acesso a ${papel} (403)`,
      });
    }
  }
  return defeitos;
}

function origemRotulo(item: ItemMenu, grupo: string): string {
  return `${grupo}/${item.label}`;
}

describe('E434 - destinos do menu', () => {
  it('todo item visivel para um papel leva a rota registrada e permitida', () => {
    const todos = PAPEIS.flatMap((papel) => defeitosDoPapel(papel));
    const linhas = todos.map(
      (d) => `${d.papel} -> ${d.origem} (${d.href}): ${d.motivo}`,
    );
    expect(linhas).toEqual([]);
  });

  it('lista os destinos dinamicos a parte e cada padrao cai em rota registrada', () => {
    expect(DESTINOS_DINAMICOS.length).toBeGreaterThan(0);
    for (const d of DESTINOS_DINAMICOS) {
      expect(rotaRegistrada(d.amostra)?.path, `${d.origem}: ${d.padrao}`).toBe(d.padrao);
    }
  });

  it('cada item de menu com href e uma rota valida ou um redirecionamento registrado', () => {
    const semRota = itens
      .filter(({ item }) => item.href && item.href.startsWith('/'))
      .map(({ item }) => item.href as string)
      .filter((href) => !rotaRegistrada(normalizarHref(href)));
    expect(semRota).toEqual([]);
  });

  it('exemplo de erro: link para rota inexistente acusa origem e destino', () => {
    const itemFalso: ItemMenu = { icon: () => null, label: 'Link quebrado', href: '/rota-que-nao-existe' };
    const destino = normalizarHref(itemFalso.href ?? '');
    expect(rotaRegistrada(destino)).toBeUndefined();
    expect(`${origemRotulo(itemFalso, 'teste')} -> ${itemFalso.href}`).toBe('teste/Link quebrado -> /rota-que-nao-existe');
  });

  it('rota com parametro e query string sao reconhecidas', () => {
    expect(rotaRegistrada('/pedidos/:id')?.path).toBe('/pedidos/:id');
    expect(rotaRegistrada('/orcamentos/abc-123')?.path).toBe('/orcamentos/:id');
    expect(rotaRegistrada('/sicoob/pedidos/pedido-1')?.path).toBe('/sicoob/pedidos/:id');
    const itemComQuery: ItemMenu = { icon: () => null, label: 'Aprovações Singular', href: '/orcamentos?status=pending_singular_approval' };
    expect(normalizarHref(itemComQuery.href ?? '')).toBe('/orcamentos');
    expect(rotaRegistrada('/orcamentos')).toBeDefined();
  });

  it('cada papel ve o proprio menu: quem nao pode abrir a rota nao ve o item', () => {
    for (const papel of PAPEIS) {
      const isDev = papel === 'dev';
      for (const { grupo, item } of itens) {
        const href = item.href?.trim();
        if (!href || !href.startsWith('/')) continue;
        const visivel = visivelNoMenu(item, grupo, papel, isDev);
        if (!visivel) continue;
        const rota = rotaRegistrada(normalizarHref(href));
        expect(rota, `${papel} ve ${href} mas a rota nao existe`).toBeDefined();
        expect(
          guardaPermite(rota!, papel, isDev),
          `${papel} ve ${href} mas a guarda ${rota!.escopo} nega`,
        ).toBe(true);
      }
    }
  });

  it('visitante (sem sessao) nao recebe menu: guardas exigem autenticacao', () => {
    // O menu so e montado dentro de <ProtectedRoute>; sem usuario ele redireciona a /login.
    // Aqui confirmamos que nenhuma rota interna usada no menu e publica.
    const internas = ['/gestor', '/admin/usuarios', '/admin/telemetria', '/sicoob/pedidos'];
    for (const rota of internas) {
      const registrada = rotaRegistrada(rota);
      expect(registrada, `${rota} deve existir`).toBeDefined();
      expect(registrada!.escopo).not.toBe('publica');
    }
  });

  it('links de rota proibida continuam negados para quem nao tem permissao', () => {
    // O papel nao tem permissao: a rota permanece protegida (nao ampliamos acesso).
    expect(guardaPermite(rotaRegistrada('/admin/usuarios')!, 'gestor_compras', false)).toBe(false);
    expect(guardaPermite(rotaRegistrada('/admin/telemetria')!, 'supervisor', false)).toBe(false);
    expect(guardaPermite(rotaRegistrada('/sicoob/logistica')!, 'vendedor', false)).toBe(false);
    expect(guardaPermite(rotaRegistrada('/admin/usuarios')!, 'supervisor', false)).toBe(true);
    expect(guardaPermite(rotaRegistrada('/admin/telemetria')!, 'dev', true)).toBe(true);
  });

  it('matriz RBAC e coerente com as rotas registradas', () => {
    for (const rota of ROTAS) {
      if (rota.escopo === 'publica') continue;
      // Toda rota protegida administravel aparece na matriz.
      if (rota.escopo === 'admin' || rota.escopo === 'dev' || rota.escopo === 'sicoob') {
        expect(
          RBAC_ROUTES.find((r) => r.path === rota.path),
          `${rota.path} (${rota.escopo}) sem entrada na matriz`,
        ).toBeDefined();
      }
    }
  });

  it('isAdminOnlyPath e isDevOnlyPath continuam coerentes com o menu', () => {
    expect(isAdminOnlyPath('/admin/usuarios')).toBe(true);
    expect(isAdminOnlyPath('/admin/temas')).toBe(false);
    expect(isAdminOnlyPath('/dropbox')).toBe(true);
    expect(isDevOnlyPath('/admin/telemetria')).toBe(true);
    expect(isDevOnlyPath('/status')).toBe(false);
  });
});
