/**
 * DOC-35 — modo leitura (plano de recuperação de desastres).
 *
 * Durante um incidente e principalmente depois de um restore, escritas feitas
 * enquanto o banco é restaurado se perdem no restore seguinte — e o usuário
 * acha que salvou. O modo leitura para a escrita **antes** disso acontecer.
 *
 * Duas fontes, nesta ordem de precedência:
 *  1. Flag `feature_readonly_mode` em `system_settings` (ligada pelo admin);
 *     é o caminho normal, visível e auditado.
 *  2. Arquivo estático `public/maintenance.json` presente **no bundle** —
 *     sobrevive ao banco fora do ar, que é exatamente o cenário do incidente.
 *     Só vale em produção (`import.meta.env.PROD`): no preview, um arquivo
 *     esquecido no repositório travaria o desenvolvimento.
 *
 * Falha ao ler qualquer fonte = modo leitura **não** é ativado. Travar escrita
 * por causa de uma leitura que falhou troca um risco por um incidente real.
 */

export interface ReadonlyModeState {
  active: boolean;
  /** De onde veio a decisão; `nulo` quando nada está ligado. */
  source: 'flag' | 'arquivo' | null;
  /** Mensagem exibida no banner, quando o arquivo estático a define. */
  message: string | null;
}

export const READONLY_OFF: ReadonlyModeState = { active: false, source: null, message: null };

/** Caminho servido pela própria aplicação (build). */
export const READONLY_FILE = '/maintenance.json';

export function fromFlag(flagLigada: boolean): ReadonlyModeState {
  return flagLigada ? { active: true, source: 'flag', message: null } : READONLY_OFF;
}

/**
 * Avalia a resposta de `maintenance.json`. Qualquer coisa diferente de
 * `{ "enabled": true }` significa "não ligado" — arquivo truncado, JSON
 * inválido ou resposta 404 não podem ser confundidos com manutenção ativa.
 */
export function fromFilePayload(payload: unknown): ReadonlyModeState {
  if (typeof payload !== 'object' || payload === null) return READONLY_OFF;
  const dados = payload as { enabled?: unknown; message?: unknown };
  if (dados.enabled !== true) return READONLY_OFF;
  const message = typeof dados.message === 'string' && dados.message.trim() !== ''
    ? dados.message.trim()
    : null;
  return { active: true, source: 'arquivo', message };
}

export function resolveReadonlyMode(
  flagLigada: boolean,
  arquivoLigado: ReadonlyModeState,
): ReadonlyModeState {
  if (flagLigada) return { ...fromFlag(true), message: arquivoLigado.message };
  return arquivoLigado;
}

/**
 * Usuário que ainda pode escrever com o modo leitura ligado. Só o `dev`
 * (desenvolvedor/dono do sistema) — porque é ele quem conduz o incidente e
 * precisa desligar a própria chave. Administrador e gestor **não** passam:
 * o cenário de risco é justamente alguém operando durante a recuperação.
 */
export function podeEscreverEmModoLeitura(papel: string | null | undefined): boolean {
  return typeof papel === 'string' && papel.trim().toLowerCase() === 'dev';
}

export function escritaBloqueada(estado: ReadonlyModeState, papel: string | null | undefined): boolean {
  if (!estado.active) return false;
  return !podeEscreverEmModoLeitura(papel);
}

export interface MaintenanceCopy {
  title: string;
  body: string;
}

export function maintenanceCopy(estado: ReadonlyModeState): MaintenanceCopy {
  const title = 'Sistema em modo leitura';
  const body = estado.message
    ?? 'Novas gravações estão suspensas enquanto a equipe recupera o sistema. O que você já salvou continua disponível para consulta.';
  return { title, body };
}
