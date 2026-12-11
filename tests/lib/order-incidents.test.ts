import { describe, expect, it } from 'vitest';

import {
  INCIDENT_REOPEN_WINDOW_DAYS,
  INCIDENT_STATUSES,
  allowedIncidentTransitions,
  canReopenIncident,
  canTransitionIncident,
  incidentCategoryLabel,
  incidentIsGestorOnly,
  incidentRequiresSolution,
  incidentSolutionLabel,
  isIncidentOpen,
  validateIncidentDraft,
  type IncidentStatus,
} from '@/lib/sicoob/orderIncidents';

describe('ocorrências de pedido (PLB-27)', () => {
  it('espelha as arestas permitidas do servidor', () => {
    expect(allowedIncidentTransitions('aberta')).toEqual(['em_analise', 'recusada']);
    expect(allowedIncidentTransitions('reaberta')).toEqual(['em_analise', 'recusada']);
    expect(allowedIncidentTransitions('em_analise')).toEqual(['aguardando_cooperado', 'resolvida', 'recusada']);
    expect(allowedIncidentTransitions('aguardando_cooperado')).toEqual(['em_analise', 'resolvida', 'recusada']);
    expect(allowedIncidentTransitions('resolvida')).toEqual(['reaberta']);
    expect(allowedIncidentTransitions('recusada')).toEqual(['reaberta']);
  });

  it('recusa atalhos e transições regressivas', () => {
    expect(canTransitionIncident('aberta', 'resolvida')).toBe(false);
    expect(canTransitionIncident('aberta', 'aberta')).toBe(false);
    expect(canTransitionIncident('em_analise', 'aberta')).toBe(false);
    expect(canTransitionIncident('resolvida', 'em_analise')).toBe(false);
    expect(canTransitionIncident('recusada', 'resolvida')).toBe(false);
    expect(canTransitionIncident('em_analise', 'resolvida')).toBe(true);
  });

  it('só resolve com solução e só o gestor resolve ou recusa', () => {
    expect(incidentRequiresSolution('resolvida')).toBe(true);
    expect(incidentRequiresSolution('recusada')).toBe(false);
    expect(incidentIsGestorOnly('resolvida')).toBe(true);
    expect(incidentIsGestorOnly('recusada')).toBe(true);
    expect(incidentIsGestorOnly('em_analise')).toBe(false);
  });

  it('trata aberta, em análise, aguardando cooperado e reaberta como em aberto', () => {
    const abertos = INCIDENT_STATUSES.filter((status) => isIncidentOpen(status.value)).map((status) => status.value);
    expect(abertos).toEqual(['aberta', 'em_analise', 'aguardando_cooperado', 'reaberta']);
  });

  it(`permite reabrir por ${INCIDENT_REOPEN_WINDOW_DAYS} dias`, () => {
    const resolvidoEm = '2026-12-01T12:00:00.000Z';
    expect(canReopenIncident(resolvidoEm, new Date('2026-12-30T12:00:00.000Z'))).toBe(true);
    expect(canReopenIncident(resolvidoEm, new Date('2027-01-05T12:00:00.000Z'))).toBe(false);
    expect(canReopenIncident(null)).toBe(true);
    expect(canReopenIncident('data-invalida')).toBe(true);
  });

  it('valida o rascunho de abertura', () => {
    const base = { categoria: 'avaria' as const, descricao: 'Chegaram 3 canecas trincadas.', evidencias: [] };
    expect(validateIncidentDraft(base)).toBeNull();
    expect(validateIncidentDraft({ ...base, categoria: '' })).toBe('Escolha a categoria da ocorrência.');
    expect(validateIncidentDraft({ ...base, descricao: 'curta' })).toBe('Descreva a ocorrência com pelo menos 10 caracteres.');
    expect(validateIncidentDraft({ ...base, descricao: 'x'.repeat(4001) })).toBe('A descrição passa de 4000 caracteres.');
    expect(validateIncidentDraft({ ...base, evidencias: ['https://a/1', 'https://a/2', 'https://a/3', 'https://a/4', 'https://a/5', 'https://a/6'] })).toBe('Envie no máximo 5 evidências.');
    expect(validateIncidentDraft({ ...base, evidencias: ['javascript:alert(1)'] })).toContain('Evidência inválida');
  });

  it('rotula status, categoria e solução conhecidos e desconhecidos', () => {
    expect(incidentCategoryLabel('avaria')).toBe('Avaria');
    expect(incidentCategoryLabel('outra')).toBe('outra');
    expect(incidentSolutionLabel('reposicao')).toBe('Reposição');
    expect(incidentSolutionLabel(null)).toBe('—');
    const statuses: IncidentStatus[] = ['aberta', 'resolvida'];
    expect(statuses.map((status) => allowedIncidentTransitions(status).length)).toEqual([2, 1]);
  });
});