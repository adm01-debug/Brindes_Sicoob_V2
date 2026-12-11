export const INCIDENT_CATEGORIES = [
  { value: 'avaria', label: 'Avaria' },
  { value: 'falta', label: 'Falta de item' },
  { value: 'troca', label: 'Item trocado' },
  { value: 'atraso', label: 'Atraso na entrega' },
  { value: 'divergencia', label: 'Divergência de especificação' },
] as const;

export const INCIDENT_STATUSES = [
  { value: 'aberta', label: 'Aberta' },
  { value: 'em_analise', label: 'Em análise' },
  { value: 'aguardando_cooperado', label: 'Aguardando cooperado' },
  { value: 'resolvida', label: 'Resolvida' },
  { value: 'recusada', label: 'Recusada' },
  { value: 'reaberta', label: 'Reaberta' },
] as const;

export const INCIDENT_SOLUTIONS = [
  { value: 'reposicao', label: 'Reposição' },
  { value: 'coleta', label: 'Coleta' },
  { value: 'credito', label: 'Crédito' },
  { value: 'reembolso', label: 'Reembolso' },
  { value: 'sem_acao', label: 'Sem ação' },
] as const;

export type IncidentCategory = (typeof INCIDENT_CATEGORIES)[number]['value'];
export type IncidentStatus = (typeof INCIDENT_STATUSES)[number]['value'];
export type IncidentSolution = (typeof INCIDENT_SOLUTIONS)[number]['value'];

// A matriz abaixo espelha o CASE de public.sicoob_transition_order_incident.
// Se as duas divergirem, a tela oferece um botão que o servidor recusa.
export const INCIDENT_TRANSITIONS: Record<IncidentStatus, IncidentStatus[]> = {
  aberta: ['em_analise', 'recusada'],
  reaberta: ['em_analise', 'recusada'],
  em_analise: ['aguardando_cooperado', 'resolvida', 'recusada'],
  aguardando_cooperado: ['em_analise', 'resolvida', 'recusada'],
  resolvida: ['reaberta'],
  recusada: ['reaberta'],
};

export const INCIDENT_OPEN_STATUSES: IncidentStatus[] = [
  'aberta',
  'em_analise',
  'aguardando_cooperado',
  'reaberta',
];

// Transições que mexem em dinheiro ou reenvio: só a competência de atendimento decide.
export const INCIDENT_GESTOR_ONLY: IncidentStatus[] = ['resolvida', 'recusada'];

export const INCIDENT_REOPEN_WINDOW_DAYS = 30;

export function allowedIncidentTransitions(status: IncidentStatus): IncidentStatus[] {
  return INCIDENT_TRANSITIONS[status] ?? [];
}

export function canTransitionIncident(from: IncidentStatus, to: IncidentStatus): boolean {
  return allowedIncidentTransitions(from).includes(to);
}

export function isIncidentOpen(status: IncidentStatus): boolean {
  return INCIDENT_OPEN_STATUSES.includes(status);
}

export function incidentRequiresSolution(to: IncidentStatus): boolean {
  return to === 'resolvida';
}

export function incidentRequiresNote(from: IncidentStatus, to: IncidentStatus): boolean {
  return to === 'reaberta';
}

export function incidentIsGestorOnly(to: IncidentStatus): boolean {
  return INCIDENT_GESTOR_ONLY.includes(to);
}

export function incidentReopenDeadline(resolvedAt: string | null | undefined): Date | null {
  if (!resolvedAt) return null;
  const base = new Date(resolvedAt);
  if (Number.isNaN(base.getTime())) return null;
  return new Date(base.getTime() + INCIDENT_REOPEN_WINDOW_DAYS * 24 * 60 * 60 * 1000);
}

export function canReopenIncident(resolvedAt: string | null | undefined, now: Date = new Date()): boolean {
  const deadline = incidentReopenDeadline(resolvedAt);
  return deadline === null || now <= deadline;
}

export function incidentStatusLabel(status: string): string {
  return INCIDENT_STATUSES.find((s) => s.value === status)?.label ?? status;
}

export function incidentCategoryLabel(categoria: string): string {
  return INCIDENT_CATEGORIES.find((c) => c.value === categoria)?.label ?? categoria;
}

export function incidentSolutionLabel(solucao: string | null | undefined): string {
  if (!solucao) return '—';
  return INCIDENT_SOLUTIONS.find((s) => s.value === solucao)?.label ?? solucao;
}

export interface IncidentEvidenceDraft {
  url: string;
}

export function validateIncidentDraft(input: {
  categoria: IncidentCategory | '';
  descricao: string;
  evidencias: string[];
}): string | null {
  if (!input.categoria) return 'Escolha a categoria da ocorrência.';
  const descricao = input.descricao.trim();
  if (descricao.length < 10) return 'Descreva a ocorrência com pelo menos 10 caracteres.';
  if (descricao.length > 4000) return 'A descrição passa de 4000 caracteres.';
  if (input.evidencias.length > 5) return 'Envie no máximo 5 evidências.';
  const invalida = input.evidencias.find((url) => !/^https?:\/\//i.test(url));
  if (invalida) return `Evidência inválida: ${invalida}`;
  return null;
}