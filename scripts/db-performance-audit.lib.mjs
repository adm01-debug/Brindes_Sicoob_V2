/**
 * Regras do gate `db-performance-audit.mjs`, separadas para poder testar sem rede.
 *
 * O RPC `inspect_query_plan` captura a excecao e devolve o erro como texto
 * (`Error executing EXPLAIN: ...`, migration 20260513165451). Quem so olha o
 * `error` do supabase-js le isso como sucesso e o gate fica verde mesmo quando
 * o EXPLAIN falhou — e o falso verde descrito em PLA-T012.
 */

export const TABLES_TO_EXPLAIN = [
  'quotes',
  'quote_items',
  'orders',
  'order_items',
  'profiles',
  'workspace_notifications',
];

export const RPC_ERROR_PREFIX = 'Error executing EXPLAIN:';

/**
 * O RPC faz `EXPLAIN ` + p_query, entao passar `(FORMAT JSON)` na frente da
 * query devolve o plano completo em JSON (sem isso ele devolve so a linha raiz,
 * e Seq Scan nos filhos fica invisivel).
 */
export const EXPLAIN_OPTIONS = '(FORMAT JSON) ';

/** Query explicada por tabela: filtro plausivel em vez de `SELECT *`. */
export const QUERIES_TO_EXPLAIN = {
  quotes: 'SELECT id, status, created_at FROM quotes ORDER BY created_at DESC LIMIT 100',
  quote_items: 'SELECT id, quote_id FROM quote_items WHERE quote_id IS NOT NULL LIMIT 100',
  orders: 'SELECT id, status, created_at FROM orders ORDER BY created_at DESC LIMIT 100',
  order_items: 'SELECT id, order_id FROM order_items WHERE order_id IS NOT NULL LIMIT 100',
  profiles: 'SELECT id, updated_at FROM profiles ORDER BY updated_at DESC LIMIT 100',
  workspace_notifications:
    'SELECT id, user_id, is_read FROM workspace_notifications WHERE is_read = false LIMIT 100',
};

/** Coleta o Node Type de todos os nos do plano JSON (recursivo em `Plans`). */
function collectNodeTypes(node, acc = []) {
  if (!node || typeof node !== 'object') return acc;
  if (typeof node['Node Type'] === 'string') acc.push(node['Node Type']);
  const children = Array.isArray(node.Plans) ? node.Plans : [];
  for (const child of children) collectNodeTypes(child, acc);
  return acc;
}

function parseJsonPlan(output) {
  const trimmed = output.trimStart();
  if (!trimmed.startsWith('[') && !trimmed.startsWith('{')) return null;
  try {
    const parsed = JSON.parse(trimmed);
    const roots = Array.isArray(parsed) ? parsed : [parsed];
    const nodeTypes = roots.flatMap((entry) => collectNodeTypes(entry?.Plan ?? entry));
    return nodeTypes.length === 0 ? null : nodeTypes;
  } catch {
    return null;
  }
}

/**
 * @param {unknown} output
 * @returns {{ ok: boolean, reason: string | null, seqScan: boolean, nodeTypes: string[] }}
 */
export function inspectPlanOutput(output) {
  if (typeof output !== 'string' || output.trim() === '') {
    return { ok: false, reason: 'plano vazio: o RPC nao devolveu plano', seqScan: false, nodeTypes: [] };
  }
  if (output.trimStart().startsWith(RPC_ERROR_PREFIX)) {
    const reason = output.trimStart().slice(RPC_ERROR_PREFIX.length).trim();
    return { ok: false, reason: reason || 'erro sem mensagem do RPC', seqScan: false, nodeTypes: [] };
  }
  const nodeTypes = parseJsonPlan(output);
  if (nodeTypes) {
    return { ok: true, reason: null, seqScan: nodeTypes.includes('Seq Scan'), nodeTypes };
  }
  return { ok: true, reason: null, seqScan: /Seq Scan/i.test(output), nodeTypes: [] };
}
