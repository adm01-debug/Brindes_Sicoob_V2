/**
 * `v_full_scope_grants` existia em produção com GRANT para `authenticated` e
 * nenhuma tela lia. O risco ao ligar é o de sempre numa auditoria: falha de
 * consulta aparecer como "nenhuma concessão", que é o oposto. Os testes fixam
 * os quatro estados e o filtro.
 */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import {
  filtrarConcessoes,
  type FullScopeGrantRow,
} from '@/components/admin/security/keys/audit/useFullScopeGrants';

const estado = {
  rows: [] as FullScopeGrantRow[],
  total: 0,
  loading: false,
  error: null as string | null,
  busca: '',
  setBusca: vi.fn(),
  reload: vi.fn(),
};

vi.mock('@/components/admin/security/keys/audit/useFullScopeGrants', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('@/components/admin/security/keys/audit/useFullScopeGrants')
    >();
  return { ...actual, useFullScopeGrants: () => estado };
});

const { FullScopeGrantsPanel } =
  await import('@/components/admin/security/keys/audit/FullScopeGrantsPanel');

const concessao: FullScopeGrantRow = {
  audit_id: 'a-1',
  granted_at: '2026-12-01T10:00:00Z',
  granted_to_user_id: 'u-1',
  granted_to_name: 'Ana Admin',
  granted_to_email: 'ana@example.com',
  step_up_action: 'mcp_key_full_scope',
  operation: 'issue',
  key_id: 'k-1',
  key_prefix: 'sk_live_ab',
  key_expires_at: '2027-01-01T10:00:00Z',
  justification: 'Migração do catálogo',
  ip_address: '200.1.2.3',
  user_agent: 'Chrome/140',
  request_id: 'req-77',
  verifications_applied: { totp: true, password: true },
};

function montar(parcial: Partial<typeof estado>) {
  Object.assign(estado, { rows: [], total: 0, loading: false, error: null, busca: '' }, parcial);
  return render(<FullScopeGrantsPanel />);
}

describe('FullScopeGrantsPanel', () => {
  it('estado vazio diz que não há concessão registrada', () => {
    montar({});
    expect(screen.getByText('Nenhuma concessão de escopo FULL registrada.')).toBeTruthy();
  });

  it('falha de consulta não vira lista vazia', () => {
    montar({ error: 'permission denied for view v_full_scope_grants' });
    const alerta = screen.getByRole('alert');
    expect(alerta.textContent).toContain('Isto não é uma lista vazia');
    expect(alerta.textContent).toContain('permission denied');
    expect(screen.queryByText('Nenhuma concessão de escopo FULL registrada.')).toBeNull();
  });

  it('mostra quem recebeu, a operação, a justificativa e a origem', () => {
    montar({ rows: [concessao], total: 1 });
    expect(screen.getByText('Emissão')).toBeTruthy();
    expect(screen.getByText('Ana Admin')).toBeTruthy();
    expect(screen.getByText(/Migração do catálogo/)).toBeTruthy();
    expect(screen.getByText(/sk_live_ab/)).toBeTruthy();
    expect(screen.getByText(/200\.1\.2\.3/)).toBeTruthy();
    expect(screen.getByText('2 verificação(ões)')).toBeTruthy();
  });

  it('o botão de atualizar refaz a consulta', () => {
    montar({ rows: [concessao], total: 1 });
    fireEvent.click(screen.getByLabelText('Atualizar concessões FULL'));
    expect(estado.reload).toHaveBeenCalled();
  });

  it('filtra por pessoa, e-mail, prefixo da chave e operação', () => {
    const outra = {
      ...concessao,
      audit_id: 'a-2',
      granted_to_name: 'Bruno',
      granted_to_email: 'bruno@example.com',
      key_prefix: 'sk_live_zz',
      operation: 'rotate',
    };
    const lista = [concessao, outra];
    expect(filtrarConcessoes(lista, 'ana').map((r) => r.audit_id)).toEqual(['a-1']);
    expect(filtrarConcessoes(lista, 'sk_live_zz').map((r) => r.audit_id)).toEqual(['a-2']);
    expect(filtrarConcessoes(lista, 'rotate').map((r) => r.audit_id)).toEqual(['a-2']);
    expect(filtrarConcessoes(lista, '   ')).toHaveLength(2);
  });
});
