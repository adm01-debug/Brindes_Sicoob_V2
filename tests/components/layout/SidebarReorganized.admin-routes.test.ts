import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { navGroups } from '@/components/layout/SidebarReorganized';

const ROUTES_DIR = join(process.cwd(), 'src', 'routes', 'config');

// Telas de acao (criacao e promocao) abrem por botao dentro da tela-pai, nao por
// item de menu: /admin/cadastros/produtos/novo vem do botao em AdminCadastrosPage
// e /admin/usuarios/promover do botao em AdminUsuariosPage.
const ACTION_SCREENS = new Set(['/admin/cadastros/produtos/novo', '/admin/usuarios/promover']);

function registeredAdminRoutes(): string[] {
  const routes = new Set<string>();
  for (const file of readdirSync(ROUTES_DIR)) {
    if (!file.endsWith('.ts')) continue;
    const source = readFileSync(join(ROUTES_DIR, file), 'utf8');
    for (const match of source.matchAll(/path:\s*["'](\/admin\/[a-z0-9/-]+)["']/gi)) {
      routes.add(match[1]);
    }
  }
  return [...routes].sort();
}

function menuHrefs(): Set<string> {
  const hrefs = new Set<string>();
  const walk = (items: ReadonlyArray<{ href: string; children?: ReadonlyArray<{ href: string; children?: unknown }> }>) => {
    for (const item of items) {
      if (item.href.includes('/admin/')) hrefs.add(item.href.split('?')[0]);
      if (item.children) walk(item.children as typeof items);
    }
  };
  for (const group of navGroups) walk(group.items as typeof navGroups[number]['items']);
  return hrefs;
}

describe('ADM-11 — rota admin sempre tem ponto de entrada no menu', () => {
  it('toda rota /admin/* registrada aparece na navegação lateral', () => {
    const routes = registeredAdminRoutes();
    const hrefs = menuHrefs();

    expect(routes.length).toBeGreaterThan(10);
    const missing = routes.filter((route) => !hrefs.has(route) && !ACTION_SCREENS.has(route));
    expect(missing, missing.join(' | ')).toEqual([]);
  });

  it('a validade de preços entra no grupo de cadastros, não só na URL', () => {
    const cadastros = navGroups.find((group) => group.id === 'admin');
    const validade = cadastros?.items
      .flatMap((item) => [item, ...(item.children ?? [])])
      .find((item) => item.href === '/admin/validade-precos');

    expect(validade).toBeDefined();
    expect(validade?.label).toBe('Validade de preços');
  });
});