import { supabase } from '@/integrations/supabase/client';
import { applySellerScope } from '@/lib/auth/apply-seller-scope';
import type { SalesScope } from '@/lib/auth/visibility-scope';
import type { Json } from '@/integrations/supabase/types';
import type { Quote, QuoteItem, QuoteItemPersonalization } from '@/hooks/quotes/quoteTypes';
import {
  calculateQuoteTotals,
  buildInsertPayload,
  buildUpdatePayload,
  buildAtomicQuoteItems,
} from '@/hooks/quotes/quoteHelpers';
import { logger } from '@/lib/logger';
import {
  registrarEventoDeUso,
  EVENTO_ORCAMENTO_CRIADO,
  EVENTO_RECOMPRA,
} from '@/lib/usage-telemetry';
import { beginReorderIntent, completeReorderIntent } from '@/services/sicoob/reorderIdempotency';
import { assertCoresAprovadas } from '@/services/quotePaleta';

/**
 * Normaliza uma linha crua de `quote_items` (colunas nulas no banco) para o
 * tipo de domínio `QuoteItem` (campos opcionais, sem `null`). Extraído de
 * `QuoteService.getById` só para manter a complexidade ciclomática do método
 * sob o limite do lint — a lógica em si é reta, sem ramificação real.
 */
function mapDbQuoteItemRow(
  item: Record<string, unknown> & { id: string; product_id: string | null },
  allPersonalizations: Array<Record<string, unknown>>,
): QuoteItem {
  return {
    ...item,
    product_id: item.product_id ?? '',
    notes: (item.notes as string | null | undefined) ?? undefined,
    sort_order: (item.sort_order as number | null | undefined) ?? undefined,
    color_hex: (item.color_hex as string | null | undefined) ?? undefined,
    color_name: (item.color_name as string | null | undefined) ?? undefined,
    product_image_url: (item.product_image_url as string | null | undefined) ?? undefined,
    product_sku: (item.product_sku as string | null | undefined) ?? undefined,
    subtotal: (item.subtotal as number | null | undefined) ?? undefined,
    unit_cost: (item.unit_cost as number | null | undefined) ?? undefined,
    personalizations: allPersonalizations.filter(
      (p) => p.quote_item_id === item.id,
    ) as unknown as QuoteItemPersonalization[],
  } as QuoteItem;
}

function describeQuoteHeaderChanges(oldQuote: Quote, newQuote: Partial<Quote>): string[] {
  const changes: string[] = [];
  if (
    newQuote.discount_percent !== undefined &&
    newQuote.discount_percent !== oldQuote.discount_percent
  ) {
    changes.push(
      `Desconto alterado de ${oldQuote.discount_percent}% para ${newQuote.discount_percent}%`,
    );
  }
  if (
    newQuote.negotiation_markup_percent !== undefined &&
    newQuote.negotiation_markup_percent !== oldQuote.negotiation_markup_percent
  ) {
    changes.push(
      `Markup alterado de ${oldQuote.negotiation_markup_percent}% para ${newQuote.negotiation_markup_percent}%`,
    );
  }

  return changes;
}

const sameQuoteItem = (left: QuoteItem, right: QuoteItem): boolean =>
  left.product_id === right.product_id && left.color_name === right.color_name;

function describeQuoteItemChanges(oldItems: QuoteItem[], newItems: QuoteItem[]): string[] {
  const changes: string[] = [];
  for (const oldItem of oldItems) {
    const stillExists = newItems.some((item) => sameQuoteItem(item, oldItem));
    if (!stillExists) changes.push(`Item removido: ${oldItem.product_name}`);
  }
  for (const newItem of newItems) {
    const oldItem = oldItems.find((item) => sameQuoteItem(item, newItem));
    if (!oldItem) {
      changes.push(`Item adicionado: ${newItem.product_name} (${newItem.quantity}x)`);
      continue;
    }
    if (newItem.quantity !== oldItem.quantity) {
      changes.push(
        `Quantidade de ${newItem.product_name} alterada: ${oldItem.quantity} -> ${newItem.quantity}`,
      );
    }
    if (newItem.unit_price !== oldItem.unit_price) {
      changes.push(
        `Preço unitário de ${newItem.product_name} alterado: R$${oldItem.unit_price} -> R$${newItem.unit_price}`,
      );
    }
  }
  return changes;
}

function describeQuoteChanges(
  oldQuote: Quote,
  newQuote: Partial<Quote>,
  newItems: QuoteItem[],
): string[] {
  return [
    ...describeQuoteHeaderChanges(oldQuote, newQuote),
    ...describeQuoteItemChanges(oldQuote.items || [], newItems),
  ];
}

function calculateDocumentTotals(quote: Partial<Quote>, items: QuoteItem[]) {
  const discountType = quote.discount_percent ? 'percent' : 'amount';
  const discountValue = quote.discount_percent || quote.discount_amount || 0;
  return calculateQuoteTotals(
    quote,
    items,
    quote.negotiation_markup_percent,
    discountType,
    discountValue,
  );
}

function quoteHistoryOrDefault(changes: string[]): Json {
  return changes.length > 0 ? changes : ['Orçamento atualizado'];
}

function assertAtomicQuoteResult(data: Json | null, message: string): Quote {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error(message);
  return data as unknown as Quote;
}

/** PostgREST responde com este código quando a função chamada não existe no banco. */
const RPC_NAO_APLICADA = 'PGRST202';

interface QuoteSavePayload {
  p_quote: Json;
  p_items: Json;
  p_quote_id: string;
  p_expected_row_version: number;
  p_history: Json;
}

function throwQuoteSaveError(
  error: { code?: string; message?: string } | null,
  context: string,
): void {
  if (!error) return;
  if (error.code === '40001') {
    throw new Error(
      'Concorrência detectada: Este orçamento foi modificado por outro usuário. Por favor, recarregue a página.',
    );
  }
  logger.error(context, error);
  throw error;
}

async function fetchQuoteRecord(quoteId: string) {
  // rls-allow: lookup por id permanece sujeito a quotes_select_scope e quotes_role_access
  const { data, error } = await supabase.from('quotes').select('*').eq('id', quoteId).maybeSingle();
  if (error) {
    logger.error('Error fetching quote:', error);
    throw error;
  }
  return data;
}

async function fetchQuoteItems(quoteId: string) {
  return fetchQuoteItemsForQuotes([quoteId]);
}

const CHILD_QUERY_BATCH_SIZE = 100;
const CHILD_QUERY_PAGE_SIZE = 1000;

function chunkValues<T>(values: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < values.length; index += size)
    chunks.push(values.slice(index, index + size));
  return chunks;
}

async function fetchQuoteItemsForQuotes(quoteIds: string[]) {
  if (quoteIds.length === 0) return [];
  const batches = await Promise.all(
    chunkValues(quoteIds, CHILD_QUERY_BATCH_SIZE).map(async (ids) => {
      const rows: Array<Record<string, unknown> & { id: string; product_id: string | null }> = [];
      for (let offset = 0; ; offset += CHILD_QUERY_PAGE_SIZE) {
        const { data, error } = await supabase
          .from('quote_items')
          .select('*')
          .in('quote_id', ids)
          .order('sort_order', { ascending: true, nullsFirst: false })
          .order('id', { ascending: true })
          .range(offset, offset + CHILD_QUERY_PAGE_SIZE - 1);
        if (error) {
          logger.error('Error fetching quote items:', error);
          throw error;
        }
        const page = (data ?? []) as Array<
          Record<string, unknown> & { id: string; product_id: string | null }
        >;
        rows.push(...page);
        if (page.length < CHILD_QUERY_PAGE_SIZE) break;
      }
      return rows;
    }),
  );
  return batches.flat();
}

async function fetchQuotePersonalizations(
  itemIds: string[],
): Promise<Array<Record<string, unknown>>> {
  if (itemIds.length === 0) return [];
  const batches = await Promise.all(
    chunkValues(itemIds, CHILD_QUERY_BATCH_SIZE).map(async (ids) => {
      const rows: Array<Record<string, unknown>> = [];
      for (let offset = 0; ; offset += CHILD_QUERY_PAGE_SIZE) {
        const { data, error } = await supabase
          .from('quote_item_personalizations')
          .select('*')
          .in('quote_item_id', ids)
          .order('quote_item_id', { ascending: true })
          .order('id', { ascending: true })
          .range(offset, offset + CHILD_QUERY_PAGE_SIZE - 1);
        if (error) {
          logger.error('Error fetching quote personalizations:', error);
          throw error;
        }
        const page = (data ?? []) as Array<Record<string, unknown>>;
        rows.push(...page);
        if (page.length < CHILD_QUERY_PAGE_SIZE) break;
      }
      return rows;
    }),
  );
  return batches.flat();
}

function hydrateQuotesWithItems(
  quotes: Quote[],
  itemRows: Array<Record<string, unknown> & { id: string; product_id: string | null }>,
  personalizations: Array<Record<string, unknown>>,
): Quote[] {
  const personalizationsByItem = new Map<string, Array<Record<string, unknown>>>();
  for (const personalization of personalizations) {
    const itemId = personalization.quote_item_id;
    if (typeof itemId !== 'string') continue;
    const current = personalizationsByItem.get(itemId) ?? [];
    current.push(personalization);
    personalizationsByItem.set(itemId, current);
  }

  const itemsByQuote = new Map<string, QuoteItem[]>();
  for (const item of itemRows) {
    const quoteId = item.quote_id;
    if (typeof quoteId !== 'string') continue;
    const quoteItems = itemsByQuote.get(quoteId) ?? [];
    quoteItems.push(mapDbQuoteItemRow(item, personalizationsByItem.get(item.id) ?? []));
    itemsByQuote.set(quoteId, quoteItems);
  }

  return quotes.map((quote) => ({ ...quote, items: itemsByQuote.get(quote.id ?? '') ?? [] }));
}

function createClientMetadata(metadata?: Record<string, unknown>): Record<string, unknown> {
  const userAgent = typeof navigator === 'undefined' ? 'unknown' : navigator.userAgent;
  return {
    ip: metadata?.ip ?? 'client',
    user_agent: metadata?.user_agent ?? userAgent,
    timestamp: new Date().toISOString(),
    ...(metadata ?? {}),
  };
}

const QUOTE_LIST_LIMIT = 500;

/** Função que hospeda o atesto de preço hoje. Ver o comentário em `requestQuotePriceAttestation`. */
export const ROTA_ATESTADO_DE_PRECO = 'sicoob-kit-quote';
async function requestQuotePriceAttestation(params: {
  quote: Record<string, unknown>;
  items: Json;
  history: Json;
  quoteId?: string;
  expectedRowVersion?: number;
}): Promise<string> {
  // O atesto é servido por `sicoob-kit-quote`: o projeto Supabase está no teto
  // de edge functions do plano e `quote-price-attestation` não pôde ser criada
  // (402 `function.max_count`). Mesmo handler, mesma validação, mesma fronteira
  // de confiança — ver o cabeçalho de `desviarParaAtestadoDePreco` lá.
  const { data, error } = await supabase.functions.invoke(ROTA_ATESTADO_DE_PRECO, {
    body: {
      op: 'price-attestation',
      quote: params.quote,
      items: params.items,
      history: params.history,
      quoteId: params.quoteId ?? null,
      expectedRowVersion: params.expectedRowVersion ?? null,
    },
  });
  if (error) {
    const responseData = data as { error?: unknown } | null;
    const message = typeof responseData?.error === 'string' ? responseData.error : error.message;
    throw new Error(message || 'Não foi possível validar os preços do orçamento.');
  }
  const attestationId = (data as { attestationId?: unknown } | null)?.attestationId;
  if (typeof attestationId !== 'string' || !attestationId) {
    throw new Error('O serviço de catálogo não retornou um atestado de preço válido.');
  }
  return attestationId;
}

function registrarOrcamentoCriado(quote: Quote, itens: number) {
  void registrarEventoDeUso(EVENTO_ORCAMENTO_CRIADO, { quote_id: quote.id, itens });
}

/**
 * Gravação da edição: usa a RPC idempotente (SIC-051) quando há chave, mas cai
 * no caminho anterior se a função ainda não existe no banco. As migrations são
 * aplicadas por workflow e o merge pode chegar antes da aplicação: sem este
 * recuo, toda edição de orçamento falhava e o vendedor perdia o trabalho.
 */
export async function saveQuoteUpdate(
  payload: QuoteSavePayload,
  idempotencyKey?: string,
) {
  if (!idempotencyKey) return supabase.rpc('save_quote_atomic_attested', payload);
  const attempt = await supabase.rpc('update_quote_atomic_idempotent_attested', {
    ...payload,
    p_idempotency_key: idempotencyKey,
  });
  if (attempt.error?.code !== RPC_NAO_APLICADA) return attempt;
  logger.warn('Edição idempotente indisponível no banco; salvando pelo caminho anterior.');
  return supabase.rpc('save_quote_atomic_attested', payload);
}

export class QuoteService {
  static async list(params: {
    userId: string;
    scope: SalesScope;
    orgId: string | null;
  }): Promise<Quote[]> {
    let q = supabase
      // rls-allow: scope self aplicado no builder seguinte; demais papéis dependem de RLS
      .from('quotes')
      .select('*, quote_items(unit_cost)', { count: 'estimated' })
      .order('created_at', { ascending: false })
      .limit(QUOTE_LIST_LIMIT);
    q = applySellerScope(q, { scope: params.scope, userId: params.userId });

    try {
      const { data, error, count } = await q;
      if (error) {
        logger.error('Error listing quotes:', error);
        throw error;
      }
      const rows = (data || []) as Quote[];
      // Detecta truncamento silencioso: se o banco sabe que há mais registros
      // do que o limite retornou, loga aviso explícito para orientar a
      // implementação de paginação antes que a lista cresça além de 500.
      if (count !== null && count > rows.length) {
        logger.error(
          `QuoteService.list: listagem truncada em ${QUOTE_LIST_LIMIT} orçamentos ` +
            `(total estimado no banco: ${count}). Implemente paginação ou aumente o limite.`,
        );
      }
      return rows;
    } catch (err) {
      logger.error('Unexpected error in QuoteService.list:', err);
      throw err;
    }
  }

  /** Lista os cabeçalhos no escopo atual e hidrata os filhos em lotes, sem N+1. */
  static async listForConsolidation(params: {
    userId: string;
    scope: SalesScope;
    orgId: string | null;
  }): Promise<Quote[]> {
    const quotes = await this.list(params);
    const quoteIds = quotes.flatMap((quote) => (quote.id ? [quote.id] : []));
    if (quoteIds.length === 0) return [];

    const itemRows = await fetchQuoteItemsForQuotes(quoteIds);
    const personalizations = await fetchQuotePersonalizations(itemRows.map((item) => item.id));
    return hydrateQuotesWithItems(quotes, itemRows, personalizations);
  }

  static async getById(quoteId: string): Promise<Quote | null> {
    if (!quoteId) return null;
    try {
      const quoteData = await fetchQuoteRecord(quoteId);
      if (!quoteData) return null;
      const itemsData = await fetchQuoteItems(quoteId);
      const allPersonalizations = await fetchQuotePersonalizations(
        itemsData.map((item) => item.id),
      );
      const items = itemsData.map((item) => mapDbQuoteItemRow(item, allPersonalizations));

      return { ...quoteData, items } as Quote;
    } catch (err) {
      logger.error('Unexpected error in QuoteService.getById:', err);
      throw err;
    }
  }

  static async create(params: {
    quote: Partial<Quote>;
    items: QuoteItem[];
    userId: string;
    orgId: string | null;
    idempotencyKey: string;
  }): Promise<Quote> {
    try {
      const totals = calculateDocumentTotals(params.quote, params.items);
      const insertPayload = buildInsertPayload(params.quote, params.userId, params.orgId, totals);
      const itemsPayload = buildAtomicQuoteItems(params.items);
      const history = ['Orçamento criado'] as Json;
      const { data: replay, error: replayError } = await supabase.rpc(
        'get_quote_save_idempotent_replay',
        {
          p_idempotency_key: params.idempotencyKey,
          p_quote: insertPayload as Json,
          p_items: itemsPayload as Json,
          p_history: history,
        },
      );
      throwQuoteSaveError(replayError, 'Error checking idempotent quote replay:');
      if (replay && typeof replay === 'object' && !Array.isArray(replay)) {
        return replay as unknown as Quote;
      }
      await assertCoresAprovadas(params.items);
      const attestationId = await requestQuotePriceAttestation({
        quote: insertPayload as Record<string, unknown>,
        items: itemsPayload as Json,
        history,
      });
      const { data: inserted, error: insErr } = await supabase.rpc(
        'save_quote_atomic_idempotent_attested',
        {
          p_quote: { ...insertPayload, price_attestation_id: attestationId } as Json,
          p_items: itemsPayload as Json,
          p_history: history,
          p_idempotency_key: params.idempotencyKey,
        },
      );
      throwQuoteSaveError(insErr, 'Error creating quote:');
      const criado = assertAtomicQuoteResult(inserted, 'O banco não retornou o orçamento criado.');
      registrarOrcamentoCriado(criado, params.items.length);
      return criado;
    } catch (err) {
      logger.error('Unexpected error in QuoteService.create:', err);
      throw err;
    }
  }

  static async update(params: {
    quoteId: string;
    quote: Partial<Quote>;
    items: QuoteItem[];
    userId: string;
    idempotencyKey?: string;
    expectedRowVersion: number;
  }): Promise<Quote> {
    try {
      const oldQuote = await this.getById(params.quoteId);
      if (!oldQuote) throw new Error('Orçamento não encontrado para atualização');

      if (!Number.isInteger(params.expectedRowVersion) || params.expectedRowVersion < 1) {
        throw new Error(
          'A versão do orçamento não está disponível. Recarregue a página antes de salvar.',
        );
      }

      await assertCoresAprovadas(params.items, oldQuote.items);
      const totals = calculateDocumentTotals(params.quote, params.items);
      const updatePayload = buildUpdatePayload(
        { ...params.quote, row_version: params.expectedRowVersion },
        totals,
      );
      const changes = describeQuoteChanges(oldQuote, params.quote, params.items);
      const itemsPayload = buildAtomicQuoteItems(params.items);
      const history = quoteHistoryOrDefault(changes);
      const attestationId = await requestQuotePriceAttestation({
        quote: updatePayload as Record<string, unknown>,
        items: itemsPayload as Json,
        history,
        quoteId: params.quoteId,
        expectedRowVersion: params.expectedRowVersion,
      });
      // SIC-051: com chave, o servidor devolve o orçamento já gravado quando o
      // salvamento é repetido (resposta perdida ou duplo clique), sem reexecutar
      // a escrita. Sem chave, o caminho anterior continua valendo.
      const savePayload = {
        p_quote: { ...updatePayload, price_attestation_id: attestationId } as Json,
        p_items: itemsPayload as Json,
        p_quote_id: params.quoteId,
        // A versão precisa ser aquela carregada pelo editor, nunca a de uma
        // leitura feita no instante do salvamento. Caso outro usuário tenha
        // gravado antes, a RPC recusa a atualização em vez de sobrescrever.
        p_expected_row_version: params.expectedRowVersion,
        p_history: history,
      };
      const { data: updated, error: updErr } = await saveQuoteUpdate(
        savePayload,
        params.idempotencyKey,
      );

      throwQuoteSaveError(updErr, 'Error updating quote:');
      return assertAtomicQuoteResult(updated, 'O banco não retornou o orçamento atualizado.');
    } catch (err) {
      logger.error('Unexpected error in QuoteService.update:', err);
      throw err;
    }
  }

  static async delete(quoteId: string) {
    // rls-allow: exclusão por id; RLS valida ownership e organização
    const { error } = await supabase.from('quotes').delete().eq('id', quoteId);
    if (error) throw error;
  }

  static async reorder(quoteId: string, userId: string, orgId: string | null): Promise<Quote> {
    void userId;
    void orgId;
    const intent = `quote:${quoteId}`;
    const { idempotencyKey, managed } = beginReorderIntent(intent);
    const { data, error } = await supabase.functions.invoke('sicoob-reorder', {
      body: { sourceQuoteId: quoteId, idempotencyKey },
    });
    if (error) {
      if (typeof data?.error === 'string') throw new Error(data.error);
      throw error;
    }
    if (typeof data?.quoteId !== 'string') {
      throw new Error('A recompra não retornou o novo orçamento.');
    }
    const reordered = await this.getById(data.quoteId);
    if (!reordered) throw new Error('O orçamento de recompra não ficou acessível após a criação.');
    completeReorderIntent(intent, idempotencyKey, managed);
    void registrarEventoDeUso(EVENTO_RECOMPRA, {
      origem_quote_id: quoteId,
      novo_quote_id: reordered.id,
    });
    return reordered;
  }

  static async reorderFromOrder(
    orderId: string,
    userId: string,
    orgId: string | null,
  ): Promise<Quote> {
    void userId;
    void orgId;
    const intent = `order:${orderId}`;
    const { idempotencyKey, managed } = beginReorderIntent(intent);
    const { data, error } = await supabase.functions.invoke('sicoob-reorder', {
      body: { orderId, idempotencyKey },
    });
    if (error) {
      if (typeof data?.error === 'string') throw new Error(data.error);
      throw error;
    }
    if (typeof data?.quoteId !== 'string') {
      throw new Error('A recompra não retornou o novo orçamento.');
    }
    const reordered = await this.getById(data.quoteId);
    if (!reordered) throw new Error('O orçamento de recompra não ficou acessível após a criação.');
    completeReorderIntent(intent, idempotencyKey, managed);
    return reordered;
  }

  static async logHistory(params: {
    quoteId: string;
    userId: string;
    action: string;
    description: string;
    fieldChanged?: string;
    oldValue?: string;
    newValue?: string;
    metadata?: Record<string, unknown>;
  }) {
    // Captura IP e UA do lado do cliente se não for fornecido. Anotação
    // explícita de tipo evita que o spread de Record<string, unknown> logo
    // abaixo confunda a inferência dos campos ip/user_agent (o TS chega a
    // inferir `{}` pra eles sem a anotação — quirk de spread + index
    // signature).
    const clientMetadata = createClientMetadata(params.metadata);

    const { error } = await supabase.rpc('append_quote_history_note', {
      p_quote_id: params.quoteId,
      p_action: params.action,
      p_description: params.description,
      p_field_changed: params.fieldChanged || undefined,
      p_old_value: params.oldValue || undefined,
      p_new_value: params.newValue || undefined,
      p_metadata: clientMetadata as Json,
    });
    if (error) {
      logger.error('Erro ao registrar histórico do orçamento:', error);
      throw error;
    }
  }

  static async listToConsolidate(singularId: string) {
    const { data, error } = await supabase
      // rls-allow: consolidação filtra singular; RLS valida a hierarquia do ator
      .from('quotes')
      .select('*')
      .eq('singular_id', singularId)
      .eq('status', 'approved_singular')
      .is('consolidation_id', null);
    if (error) throw error;
    return data;
  }

  static async consolidate(params: {
    singularId: string | null;
    quoteIds: string[];
    notes: string;
  }) {
    if (!params.singularId) throw new Error('Singular não identificada para a consolidação.');
    const { data, error } = await supabase.rpc('consolidate_sicoob_quotes', {
      p_singular_id: params.singularId,
      p_quote_ids: params.quoteIds,
      p_notes: params.notes || undefined,
    });
    if (error) throw error;
    return data;
  }
}
