/**
 * Testes da matriz de permissões e da hierarquia de papéis.
 *
 * O arquivo anterior replicava inline uma tabela de permissões (`admin`/`manager`/
 * `seller`/`viewer`) que não existe mais no código: o papel `viewer` nunca foi usado
 * em `src/`, e a matriz real vive na tabela `role_permissions` do banco, não numa
 * constante. Estes testes passam a exercitar a política real em
 * `@/lib/access/role-policy`, que é o que decide acesso às rotas hoje.
 */
import { describe, it, expect } from 'vitest';
import {
  normalizeAssignedRoles,
  hasRequiredRole,
  SICOOB_ROUTE_ACCESS,
} from '@/lib/access/role-policy';

describe('normalizeAssignedRoles', () => {
  it('mapeia admin e manager para supervisor', () => {
    expect(normalizeAssignedRoles(['admin'])).toEqual(['supervisor']);
    expect(normalizeAssignedRoles(['manager'])).toEqual(['supervisor']);
  });

  it('preserva papéis que já pertencem à hierarquia', () => {
    expect(normalizeAssignedRoles(['dev'])).toEqual(['dev']);
    expect(normalizeAssignedRoles(['vendedor'])).toEqual(['vendedor']);
    expect(normalizeAssignedRoles(['gestor_compras'])).toEqual(['gestor_compras']);
  });

  it('descarta papéis desconhecidos', () => {
    expect(normalizeAssignedRoles(['viewer'])).toEqual([]);
    expect(normalizeAssignedRoles(['superuser'])).toEqual([]);
  });

  it('remove duplicatas', () => {
    expect(normalizeAssignedRoles(['admin', 'supervisor'])).toEqual(['supervisor']);
  });

  it('trata nulo e indefinido como lista vazia', () => {
    expect(normalizeAssignedRoles(null)).toEqual([]);
    expect(normalizeAssignedRoles(undefined)).toEqual([]);
  });
});

describe('hasRequiredRole', () => {
  it('dev acessa qualquer nível', () => {
    expect(hasRequiredRole(['dev'], 'dev')).toBe(true);
    expect(hasRequiredRole(['dev'], 'supervisor')).toBe(true);
    expect(hasRequiredRole(['dev'], 'vendedor')).toBe(true);
  });

  it('supervisor acessa nível de agente e de vendedor, não de dev', () => {
    expect(hasRequiredRole(['supervisor'], 'agente')).toBe(true);
    expect(hasRequiredRole(['supervisor'], 'vendedor')).toBe(true);
    expect(hasRequiredRole(['supervisor'], 'dev')).toBe(false);
  });

  it('vendedor não acessa supervisor nem dev', () => {
    expect(hasRequiredRole(['vendedor'], 'vendedor')).toBe(true);
    expect(hasRequiredRole(['vendedor'], 'supervisor')).toBe(false);
    expect(hasRequiredRole(['vendedor'], 'dev')).toBe(false);
  });

  it('admin legado é tratado como supervisor', () => {
    expect(hasRequiredRole(['admin'], 'supervisor')).toBe(true);
  });

  it('sem papel não acessa nada acima do básico', () => {
    expect(hasRequiredRole([], 'agente')).toBe(false);
    expect(hasRequiredRole([], 'supervisor')).toBe(false);
  });

  it('o nível padrão é agente', () => {
    expect(hasRequiredRole(['agente'])).toBe(true);
    expect(hasRequiredRole(['vendedor'])).toBe(true);
  });
});

describe('SICOOB_ROUTE_ACCESS', () => {
  it('a verba do PA é restrita e não inclui vendedor', () => {
    expect(SICOOB_ROUTE_ACCESS['/pa/verba']).toBeDefined();
    expect(SICOOB_ROUTE_ACCESS['/pa/verba']).not.toContain('vendedor');
  });

  it('toda rota mapeada libera dev', () => {
    for (const [route, roles] of Object.entries(SICOOB_ROUTE_ACCESS)) {
      expect(roles, route).toContain('dev');
    }
  });
});
