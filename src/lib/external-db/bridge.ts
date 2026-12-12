/**
 * External DB Bridge — Core invocation layer.
 * Re-routes to the high-performance implementation in invoke.ts.
 * Kept for backward compatibility.
 */
import { invokeWithRetry, type InvokeOptions, type InvokeResult } from './invoke';

export type { InvokeOptions, InvokeResult } from './invoke';

export type Operation = 'select' | 'insert' | 'update' | 'delete' | 'upsert' | 'batch_insert';

export interface BridgeResponse<T> {
  success: boolean;
  data: T;
  error?: string;
}

export interface BatchQuery {
  table: string;
  operation?: 'select';
  select?: string;
  filters?: Record<string, unknown>;
  orderBy?: { column: string; ascending?: boolean };
  limit?: number;
  offset?: number;
  cacheKey?: string;
}

export interface BatchResult {
  success: boolean;
  data?: {
    records: unknown[];
    count: number | null;
    meta?: {
      pagination_degraded?: boolean;
      requested_limit?: number;
      effective_limit?: number;
      offset?: number;
      [key: string]: unknown;
    };
  };
  error?: string;
  fromCache?: boolean;
}

/**
 * Unified bridge call.
 */
export async function invokeBridge<T>(body: Record<string, unknown>): Promise<BridgeResponse<T>> {
  const { data, error } = await invokeWithRetry(body);
  if (error) {
    throw error;
  }
  return data as BridgeResponse<T>;
}

const BATCH_MAX_QUERIES = 10;

function extractBatchResults(payload: unknown): BatchResult[] {
  if (!payload || typeof payload !== 'object') return [];
  const directResults = (payload as { results?: BatchResult[] }).results;
  if (Array.isArray(directResults)) return directResults;
  const nestedResults = (payload as { data?: { results?: BatchResult[] } }).data?.results;
  if (Array.isArray(nestedResults)) return nestedResults;
  return [];
}

/**
 * Executes multiple queries in a single HTTP request.
 */
export async function invokeBatchBridge(queries: BatchQuery[]): Promise<BatchResult[]> {
  if (queries.length === 0) return [];
  
  const results: BatchResult[] = [];
  for (let i = 0; i < queries.length; i += BATCH_MAX_QUERIES) {
    const chunk = queries.slice(i, i + BATCH_MAX_QUERIES);
    const response = await invokeBridge<{ results: BatchResult[] }>({
      operation: 'batch',
      queries: chunk,
    });
    const parsedResults = extractBatchResults(response);
    results.push(...parsedResults);
  }
  return results;
}

/**
 * O catálogo externo é somente consulta por contrato (`external-read-only.ts`).
 * Sem esta tradução o admin via "CATALOG_READ_ONLY | O catálogo externo permite
 * somente consultas." no toast e interpretava como sistema quebrado (PLA-X01).
 */
export const CATALOG_READ_ONLY_MESSAGE =
  'O catálogo é somente leitura aqui. A alteração precisa ser feita no sistema de origem do catálogo (Promo Gifts).';

/**
 * PLC-47 / EDG-05: o catálogo mestre é somente leitura por contrato
 * (`_shared/external-db-config.ts` mantém `PERMISSIONS.products = ['select']`).
 * Toda entrada de UI que leva ao cadastro de produto precisa declarar isso antes
 * do clique — o formulário abre, mas não salva.
 */
export const CATALOG_MASTER_READ_ONLY = true;

function isCatalogReadOnlyError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? '');
  return /CATALOG_READ_ONLY/i.test(message);
}

/**
 * CRUD helper.
 */
export async function invokeExternalDb<T>(
  options: InvokeOptions
): Promise<InvokeResult<T>> {
  let response;
  try {
    response = await invokeBridge<InvokeResult<T> | T>(options as unknown as Record<string, unknown>);
  } catch (error) {
    if (options.operation !== 'select' && isCatalogReadOnlyError(error)) {
      throw new Error(CATALOG_READ_ONLY_MESSAGE);
    }
    throw error;
  }
  const payload = response.data;

  if (
    options.operation !== 'select' &&
    payload && typeof payload === 'object' &&
    !Array.isArray(payload) && !('records' in payload)
  ) {
    return { records: [payload as T], count: 1 };
  }
  return payload as InvokeResult<T>;
}

export async function invokeExternalDbSingle<T>(
  options: InvokeOptions
): Promise<T> {
  const result = await invokeExternalDb<T>(options);
  const record = result.records?.[0];
  if (!record) {
    throw new Error('Nenhum registro retornado');
  }
  return record;
}

export async function invokeExternalDbDelete(
  table: string,
  id: string
): Promise<void> {
  try {
    await invokeBridge<{ success: boolean; deleted_id: string }>({
      table,
      operation: 'delete',
      id,
    });
  } catch (error) {
    if (isCatalogReadOnlyError(error)) throw new Error(CATALOG_READ_ONLY_MESSAGE);
    throw error;
  }
}
