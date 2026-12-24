import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * SLO 4 — tempo de resposta a incidente (docs/SLO.md).
 *
 * `bot_detection_log` guarda a detecção automática e o booleano `blocked` diz se
 * ela virou mitigação. `blocked: true` é gravado **no ato do bloqueio**
 * (`_shared/bot-protection.ts`, `collections|comparisons|favorites-public-react`),
 * então `created_at` de uma linha bloqueada é o instante da mitigação. O que não
 * existe é o instante da **primeira** detecção daquele IP: um ataque barrado na
 * requisição nº 1 e outro barrado na nº 200 têm a mesma latência aparente (zero).
 * Medir o intervalo exigiria correlacionar a sequência por IP; o que dá para
 * medir sem inventar número é a cobertura: quantas detecções foram bloqueadas e
 * quantos IPs reincidentes em falha de login ficaram sem bloqueio.
 *
 * Requisições legítimas também são logadas (`detection_reason: 'ok'`) para o
 * rate-limit contar — `ehDeteccao` as exclui da conta.
 */
export const SECURITY_WINDOW_DAYS = 30;
/** Mínimo de detecções para o veredito valer (não classificar com 3 linhas). */
export const MIN_DETECTIONS = 10;
/** Falhas de login do mesmo IP que caracterizam reincidência. */
export const REPEAT_FAILURE_THRESHOLD = 5;
export const SECURITY_ROW_LIMIT = 5000;

export type SecurityStatus = 'bom' | 'atencao' | 'sem_dados';

export interface SecuritySource {
  table: 'bot_detection_log' | 'login_attempts';
  rows: number;
  /** Preenchido quando a leitura falhou (RLS, rede): a fonte está cega, não vazia. */
  error: string | null;
}

export interface SecurityLevelsResult {
  windowDays: number;
  detections: number;
  mitigated: number;
  unmitigated: number;
  detectedIps: number;
  reincidentIps: number;
  reincidentWithoutBlock: number;
  loginAttempts: number;
  loginFailures: number;
  failureRate: number | null;
  status: SecurityStatus;
  lastDetectionAt: string | null;
  sources: SecuritySource[];
}

export interface BotRow {
  ip_address: string | null;
  blocked: boolean | null;
  detection_reason?: string | null;
  created_at: string;
}

export interface LoginRow {
  ip_address: string | null;
  success: boolean | null;
  created_at: string;
}

interface DetectionSummary {
  mitigated: number;
  /** Detecções que não viraram mitigação — exclui as requisições legítimas (`ok`). */
  unmitigated: number;
  detectedIps: number;
  blockedIps: Set<string>;
  lastDetectionAt: string | null;
}

/**
 * Requisições legítimas também são logadas (`blocked: false`, `detection_reason: 'ok'`)
 * para o rate-limit saber quantas o IP fez. Elas não são detecção: contá-las como
 * "não mitigada" fazia todo tráfego normal aparecer como incidente em aberto.
 */
export function ehDeteccao(row: BotRow): boolean {
  return row.blocked === true || row.detection_reason !== 'ok';
}

function summarizeDetections(rows: BotRow[]): DetectionSummary {
  const detectedIps = new Set<string>();
  const blockedIps = new Set<string>();
  let mitigated = 0;
  let unmitigated = 0;
  let lastDetectionAt: string | null = null;

  for (const row of rows) {
    if (!ehDeteccao(row)) continue;
    if (row.ip_address) detectedIps.add(row.ip_address);
    if (row.blocked === true) {
      mitigated += 1;
      if (row.ip_address) blockedIps.add(row.ip_address);
    } else {
      unmitigated += 1;
    }
    if (!lastDetectionAt || row.created_at > lastDetectionAt) lastDetectionAt = row.created_at;
  }

  return { mitigated, unmitigated, detectedIps: detectedIps.size, blockedIps, lastDetectionAt };
}

function summarizeFailures(rows: LoginRow[]): { failures: number; byIp: Map<string, number> } {
  const byIp = new Map<string, number>();
  let failures = 0;
  for (const row of rows) {
    if (row.success !== false) continue;
    failures += 1;
    if (row.ip_address) byIp.set(row.ip_address, (byIp.get(row.ip_address) ?? 0) + 1);
  }
  return { failures, byIp };
}

function countReincidence(
  byIp: Map<string, number>,
  blockedIps: Set<string>,
): { reincidentIps: number; reincidentWithoutBlock: number } {
  let reincidentIps = 0;
  let reincidentWithoutBlock = 0;
  for (const [ip, count] of byIp) {
    if (count < REPEAT_FAILURE_THRESHOLD) continue;
    reincidentIps += 1;
    if (!blockedIps.has(ip)) reincidentWithoutBlock += 1;
  }
  return { reincidentIps, reincidentWithoutBlock };
}

function resolveStatus(input: {
  detections: number;
  unmitigated: number;
  reincidentIps: number;
  reincidentWithoutBlock: number;
  blindSource: boolean;
}): SecurityStatus {
  if (input.detections < MIN_DETECTIONS && input.reincidentIps === 0) return 'sem_dados';
  if (input.blindSource) return 'atencao';
  if (input.unmitigated > 0 || input.reincidentWithoutBlock > 0) return 'atencao';
  return 'bom';
}

export function buildSecurityLevels(
  botRows: BotRow[],
  loginRows: LoginRow[],
  windowDays: number,
  sources: SecuritySource[] = [],
): SecurityLevelsResult {
  const detections = summarizeDetections(botRows);
  const failures = summarizeFailures(loginRows);
  const reincidence = countReincidence(failures.byIp, detections.blockedIps);

  return {
    windowDays,
    detections: detections.mitigated + detections.unmitigated,
    mitigated: detections.mitigated,
    unmitigated: detections.unmitigated,
    detectedIps: detections.detectedIps,
    reincidentIps: reincidence.reincidentIps,
    reincidentWithoutBlock: reincidence.reincidentWithoutBlock,
    loginAttempts: loginRows.length,
    loginFailures: failures.failures,
    failureRate: loginRows.length === 0 ? null : Number((failures.failures / loginRows.length).toFixed(4)),
    status: resolveStatus({
      detections: detections.mitigated + detections.unmitigated,
      unmitigated: detections.unmitigated,
      reincidentIps: reincidence.reincidentIps,
      reincidentWithoutBlock: reincidence.reincidentWithoutBlock,
      blindSource: sources.some((s) => s.error !== null),
    }),
    lastDetectionAt: detections.lastDetectionAt,
    sources,
  };
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'object' && error !== null && 'message' in error) {
    return String((error as { message: unknown }).message);
  }
  return 'falha desconhecida';
}

async function readSource<T>(
  table: SecuritySource['table'],
  select: string,
  since: string,
): Promise<{ rows: T[]; source: SecuritySource }> {
  const { data, error } = await supabase
    .from(table)
    .select(select)
    .gte('created_at', since)
    .order('created_at', { ascending: false })
    .limit(SECURITY_ROW_LIMIT);

  const rows = (data ?? []) as T[];
  return {
    rows,
    source: { table, rows: rows.length, error: error ? errorMessage(error) : null },
  };
}

export async function fetchSecurityLevels(): Promise<SecurityLevelsResult> {
  const since = new Date(Date.now() - SECURITY_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString();

  const [bot, login] = await Promise.all([
    readSource<BotRow>('bot_detection_log', 'ip_address, blocked, detection_reason, created_at', since),
    readSource<LoginRow>('login_attempts', 'ip_address, success, created_at', since),
  ]);

  if (bot.source.error !== null && login.source.error !== null) {
    throw new Error(bot.source.error ?? 'falha ao ler as fontes de segurança');
  }

  return buildSecurityLevels(bot.rows, login.rows, SECURITY_WINDOW_DAYS, [bot.source, login.source]);
}

export function useSecurityLevels() {
  return useQuery({
    queryKey: ['security-levels', SECURITY_WINDOW_DAYS],
    queryFn: fetchSecurityLevels,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}