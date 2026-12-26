import { describe, expect, it } from 'vitest';

import {
  INCIDENT_REOPEN_WINDOW_DAYS,
  incidentDeadlineState,
  incidentHoursLate,
  incidentSuggestedDeadline,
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
describe('PLA-T085 — prazo e responsável', () => {
  it('sugere prazo por categoria', () => {
    const agora = new Date('2026-12-31T12:00:00Z');
    expect(incidentSuggestedDeadline('atraso', agora).getTime()).toBeGreaterThan(agora.getTime());
    expect(
      incidentSuggestedDeadline('avaria', agora).getTime() >
        incidentSuggestedDeadline('atraso', agora).getTime(),
    ).toBe(true);
  });

  it('classifica o estado do prazo', () => {
    const agora = new Date('2026-12-31T12:00:00Z');
    expect(incidentDeadlineState({ status: 'aberta', prazoEm: null })).toBe('sem_prazo');
    expect(
      incidentDeadlineState({ status: 'resolvida', prazoEm: '2026-01-01T00:00:00Z' }),
    ).toBe('encerrada');
    expect(
      incidentDeadlineState({ status: 'aberta', prazoEm: '2026-12-30T12:00:00Z' }, agora),
    ).toBe('atrasada');
    expect(
      incidentDeadlineState({ status: 'aberta', prazoEm: '2026-12-31T20:00:00Z' }, agora),
    ).toBe('vence_hoje');
    expect(
      incidentDeadlineState({ status: 'aberta', prazoEm: '2027-01-10T12:00:00Z' }, agora),
    ).toBe('no_prazo');
  });

  it('conta horas de atraso só depois de vencer', () => {
    const agora = new Date('2026-12-31T12:00:00Z');
    expect(incidentHoursLate(null, agora)).toBe(0);
    expect(incidentHoursLate('2027-01-01T12:00:00Z', agora)).toBe(0);
    expect(incidentHoursLate('2026-12-31T02:00:00Z', agora)).toBe(10);
  });
});
