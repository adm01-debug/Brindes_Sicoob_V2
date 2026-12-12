import { describe, expect, it } from 'vitest';
import { rotuloUsuarioMarca, rotuloCooperativaMarca } from '@/lib/sicoob/brandCompetenceLabels';

describe('rotuloUsuarioMarca', () => {
  it('usa o nome completo quando disponível', () => {
    expect(
      rotuloUsuarioMarca({ user_id: 'u1', full_name: 'Ana Souza', email: 'ana@coop.com.br' }, 'u1'),
    ).toBe('Ana Souza');
  });

  it('cai para o e-mail quando não há nome', () => {
    expect(rotuloUsuarioMarca({ user_id: 'u1', full_name: null, email: 'ana@coop.com.br' }, 'u1')).toBe(
      'ana@coop.com.br',
    );
  });

  it('cai para o id cru quando não há perfil carregado', () => {
    expect(rotuloUsuarioMarca(undefined, 'u1')).toBe('u1');
  });

  it('cai para o id cru quando nome e e-mail são nulos', () => {
    expect(rotuloUsuarioMarca({ user_id: 'u1', full_name: null, email: null }, 'u1')).toBe('u1');
  });
});

describe('rotuloCooperativaMarca', () => {
  const cooperativas = [
    { id: 'c1', nome: 'Sicoob Norte' },
    { id: 'c2', nome: 'Sicoob Sul' },
  ];

  it('indica escopo global quando o id é nulo', () => {
    expect(rotuloCooperativaMarca(null, cooperativas)).toBe('Todas as cooperativas (global)');
  });

  it('resolve o nome da cooperativa pelo id', () => {
    expect(rotuloCooperativaMarca('c2', cooperativas)).toBe('Sicoob Sul');
  });

  it('cai para o id cru quando a cooperativa não está na lista carregada', () => {
    expect(rotuloCooperativaMarca('c9', cooperativas)).toBe('c9');
  });
});