
import { useCallback, useEffect } from "react";
import { format, addDays } from "date-fns";
import { toast } from "sonner";
import type { Quote, QuoteItem, QuoteItemPersonalization } from "@/hooks/quotes/quoteTypes";
import type { SelectedCompanyInfo, SelectedContactInfo } from "@/components/quotes/CompanyContactSelector";
import { useProductsContextSafe } from "@/contexts/ProductsContext";
import { useQuoteUrlPrefill } from "./useQuoteUrlPrefill";
import { logger } from "@/lib/logger";
import type { Product } from "@/types/quote-builder";
import { loadQuoteProductsByIds } from "@/hooks/quote/useQuoteProductSearch";
import { formatTaxList } from "@/lib/taxSituation";

export const QUOTE_LOAD_FAILED =
  "Não foi possível carregar este orçamento. Verifique a conexão e tente novamente.";
export const QUOTE_LOAD_NOT_FOUND =
  "Orçamento não encontrado ou sem permissão de acesso.";

interface InitParams {
  isEditMode: boolean;
  quoteId?: string;
  /** Incrementado pelo botão "Tentar novamente": refaz a busca do orçamento. */
  reloadKey?: number;
  fetchQuote: (id: string) => Promise<Quote | null>;
  locationState: unknown;
  searchParams: URLSearchParams;
  setters: {
    setClientId: (v: string) => void;
    setClientIdIfEmpty?: (v: string) => void;
    setContactId: (v: string) => void;
    setValidUntil: (v: string) => void;
    setNotes: (v: string) => void;
    setInternalNotes: (v: string) => void;
    setQuoteNumber: (v: string) => void;
    setCurrentStatus: (v: string) => void;
    setIsLatestVersion: (v: boolean) => void;
    setExpectedRowVersion: (v: number | null) => void;
    setContactInfo: (v: SelectedContactInfo | null) => void;
    setCompanyInfo: (v: SelectedCompanyInfo | null) => void;
    setDiscountType: (v: "percent" | "amount") => void;
    setDiscountValue: (v: number) => void;
    setNegotiationMarkup: (v: number) => void;
    setPaymentTerms: (v: string) => void;
    setShippingType: (v: string) => void;
    setShippingCost: (v: number) => void;
    setTaxesIncluded: (v: string) => void;
    setTaxesPending: (v: string) => void;
    setDeliveryMode: (v: "prazo" | "data") => void;
    setDeliveryDate: (v: Date | undefined) => void;
    setDeliveryTime: (v: string) => void;
    setItems: (v: QuoteItem[]) => void;
    setItemsIfEmpty?: (v: QuoteItem[]) => void;
    setTags: (v: string[]) => void;
    setCampaignId: (v: string) => void;
    setLoadingQuote: (v: boolean) => void;
    setQuoteLoadError?: (v: string | null) => void;
    setActiveItemIndex: (v: number | null) => void;
    setActiveItemIndexIfUnset?: (v: number) => void;
    setExpandedItems: (v: Set<number>) => void;
  };
}

export interface SimulatorPersonalization {
  technique?: { id?: string; name?: string };
  // O wizard envia a localização da gravação e o código de orçamento
  // (`StepComparison.tsx` passa a `Personalization` inteira). Sem eles o
  // orçamento importado não dizia ONDE grava nem com qual código de tabela.
  location?: { locationName?: string; locationCode?: string };
  specs?: {
    colors?: number;
    width?: number;
    height?: number;
    locationName?: string;
    locationCode?: string;
    composedCode?: string;
    techniqueCode?: string;
  };
  pricing?: {
    setupPrice?: number;
    handlingPrice?: number;
    unitPrice?: number;
    totalPrice?: number;
    budgetCode?: string;
  };
  notes?: string;
}

interface SimulatorImportData {
  product?: { id: string; name: string; sku?: string; imageUrl?: string; price?: number };
  quantity?: number;
  personalizations?: SimulatorPersonalization[];
}

interface CartImportItem {
  product_id: string;
  product_name: string;
  product_sku?: string;
  product_image_url?: string | null;
  quantity: number;
  unit_price: number;
  color_name?: string | null;
  color_hex?: string | null;
}

interface TemplateImportItem {
  product_id?: string;
  productId?: string;
  product_name?: string;
  productName?: string;
  product_sku?: string;
  productSku?: string;
  product_image_url?: string;
  productImageUrl?: string;
  quantity?: number;
  unit_price?: number;
  unitPrice?: number;
  color_name?: string;
  colorName?: string;
  color_hex?: string;
  colorHex?: string;
  personalizations?: QuoteItemPersonalization[];
}

interface CollectionImportItem {
  product_id?: string;
  productId?: string;
  product_name?: string;
  productName?: string;
  product_sku?: string;
  productSku?: string;
  product_image_url?: string | null;
  productImageUrl?: string | null;
  quantity?: number;
  unit_price?: number;
  unitPrice?: number;
  color_name?: string | null;
  colorName?: string | null;
  color_hex?: string | null;
  colorHex?: string | null;
  size_code?: string | null;
  price_updated_at?: string | null;
  price_freshness_threshold_days?: number | null;
}

type QuoteSetters = InitParams["setters"];

const MAX_SUGGESTED_PRODUCTS = 20;

export interface QuoteSuggestionParams {
  clientId: string | null;
  productIds: string[];
}

function safeIdentifier(value: string | null): string | null {
  const normalized = value?.trim();
  const hasControlCharacter = normalized
    ? Array.from(normalized).some((character) => character.charCodeAt(0) < 32)
    : false;
  if (!normalized || normalized.length > 128 || hasControlCharacter) return null;
  return normalized;
}

/**
 * PLB-09: frete estimado no montador de kit chega ao orçamento por parâmetro,
 * para o vendedor não ter de redigitar o número. Só valores plausíveis: até
 * R$ 1 milhão, com no máximo 2 casas.
 */
export interface QuoteFreightParams {
  shippingCost: number;
  uf: string | null;
}

export function parseQuoteFreightParams(searchParams: URLSearchParams): QuoteFreightParams | null {
  const raw = searchParams.get("frete");
  if (raw === null) return null;
  const valor = Number(raw.replace(",", "."));
  if (!Number.isFinite(valor) || valor <= 0 || valor > 1_000_000) return null;
  const uf = (searchParams.get("freteUf") ?? "").trim().toUpperCase();
  return {
    shippingCost: Math.round(valor * 100) / 100,
    uf: /^[A-Z]{2}$/.test(uf) ? uf : null,
  };
}

export function parseQuoteSuggestionParams(searchParams: URLSearchParams): QuoteSuggestionParams | null {
  const fromSuggestions = searchParams.get("source") === "bi-suggestions";
  const singleProductId = safeIdentifier(searchParams.get("produto"));
  if (!fromSuggestions && !singleProductId) return null;
  const rawIds = fromSuggestions ? (searchParams.get("productIds") ?? "").split(",") : [];
  const productIds = [...new Set(
    [...rawIds, ...(singleProductId ? [singleProductId] : [])]
      .map((id) => safeIdentifier(id))
      .filter((id): id is string => Boolean(id)),
  )].slice(0, MAX_SUGGESTED_PRODUCTS);
  return { clientId: safeIdentifier(searchParams.get("clientId")), productIds };
}

export function mapSuggestedProduct(product: Product): QuoteItem {
  return {
    product_id: product.id,
    product_name: product.name,
    product_sku: product.sku,
    product_image_url: product.images?.[0],
    quantity: 1,
    unit_price: product.price,
    unit_cost: product.costPrice ?? 0,
    price_updated_at: product.priceUpdatedAt ?? null,
    price_freshness_threshold_days: product.priceFreshnessThresholdDays ?? null,
    stock_available: product.totalStock ?? null,
    personalizations: [],
  };
}

function fallback<T>(value: T | null | undefined | false | "" | 0, defaultValue: T): T {
  return value ? value as T : defaultValue;
}

function validRowVersion(value: number | null | undefined): number | null {
  return typeof value === "number" && value > 0 ? value : null;
}

function applyQuoteIdentity(quote: Quote, setters: QuoteSetters): void {
  setters.setClientId(fallback(quote.client_id, ""));
  // Contato não é fabricado: quotes não persistia contact_id (a tabela não tem a
  // coluna). Preencher com client_id criava contato inválido que passava a
  // validação. O contato fica vazio até seleção real no formulário — inclusive
  // ao abrir outro orçamento na mesma montagem, sem herdar o contato anterior.
  setters.setContactId("");
  setters.setValidUntil(fallback(quote.valid_until, format(addDays(new Date(), 30), "yyyy-MM-dd")));
  setters.setNotes(fallback(quote.notes, ""));
  setters.setInternalNotes(fallback(quote.internal_notes, ""));
  setters.setQuoteNumber(fallback(quote.quote_number, ""));
  setters.setCurrentStatus(quote.status);
  setters.setIsLatestVersion(quote.is_latest_version !== false);
  setters.setExpectedRowVersion(validRowVersion(quote.row_version));
}

// PR #112: os applyQuote* abaixo só atribuíam quando o campo vinha preenchido
// (`if (quote.campo)`), então abrir outro orçamento na mesma montagem herdava o
// valor do anterior — empresa, contato, desconto, markup, pagamento, frete,
// itens, etiquetas, campanha e entrega. `applyQuoteIdentity` já atribuía sempre,
// com default explícito; o resto agora segue o mesmo padrão.
function applyQuoteClient(quote: Quote, setters: QuoteSetters): void {
  setters.setContactInfo(
    quote.client_name
      ? {
          id: "",
          name: quote.client_name,
          email: quote.client_email || undefined,
          phone: quote.client_phone || undefined,
        }
      : null,
  );
  setters.setCompanyInfo(
    quote.client_company
      ? {
          id: quote.client_id || "",
          name: quote.client_company,
          cnpj: quote.client_cnpj || undefined,
          ramo_atividade: undefined,
        }
      : null,
  );
}

function applyQuoteDiscount(quote: Quote, setters: QuoteSetters): void {
  if (quote.discount_percent && quote.discount_percent > 0) {
    setters.setDiscountType("percent");
    setters.setDiscountValue(quote.discount_percent);
    return;
  }
  if (quote.discount_amount && quote.discount_amount > 0) {
    setters.setDiscountType("amount");
    setters.setDiscountValue(quote.discount_amount);
    return;
  }
  setters.setDiscountType("percent");
  setters.setDiscountValue(0);
}

function applyQuoteConditions(quote: Quote, setters: QuoteSetters): void {
  setters.setNegotiationMarkup(
    typeof quote.negotiation_markup_percent === "number" ? quote.negotiation_markup_percent : 0,
  );
  setters.setPaymentTerms(fallback(quote.payment_terms, ""));
  setters.setShippingType(fallback(quote.shipping_type, ""));
  setters.setShippingCost(fallback(quote.shipping_cost, 0));
  setters.setTaxesIncluded(formatTaxList(quote.taxes_included));
  setters.setTaxesPending(formatTaxList(quote.taxes_pending));
  setters.setItems(quote.items ?? []);
  setters.setTags(quote.tags ?? []);
  setters.setCampaignId(fallback(quote.campaign_id, ""));
}

function applyQuoteDelivery(quote: Quote, setters: QuoteSetters): void {
  if (!quote.delivery_time) {
    setters.setDeliveryMode("prazo");
    setters.setDeliveryDate(undefined);
    setters.setDeliveryTime("");
    return;
  }
  if (quote.delivery_time.startsWith("date:")) {
    setters.setDeliveryMode("data");
    setters.setDeliveryDate(new Date(`${quote.delivery_time.slice(5)}T12:00:00`));
  } else {
    setters.setDeliveryMode("prazo");
    setters.setDeliveryDate(undefined);
  }
  setters.setDeliveryTime(quote.delivery_time);
}

function applyExistingQuote(quote: Quote, setters: QuoteSetters): void {
  applyQuoteIdentity(quote, setters);
  applyQuoteClient(quote, setters);
  applyQuoteDiscount(quote, setters);
  applyQuoteConditions(quote, setters);
  applyQuoteDelivery(quote, setters);
}

/**
 * PR #112: a localização e o código de orçamento vinham do wizard e eram
 * descartados aqui, e `notes` nunca era escrito — o orçamento gerado pelo
 * simulador não dizia onde a gravação entra. Monta a mesma nota que o caminho
 * manual já produz em `QuoteProductCustomization.tsx:36-37`, para as duas
 * origens lerem igual na tela e no PDF.
 */
function firstNonEmpty(...values: Array<string | undefined>): string {
  for (const value of values) {
    const trimmed = value?.trim();
    if (trimmed) return trimmed;
  }
  return "";
}

function formatSpecsHeader(local: string, codigoCurto: string, codigoComposto: string): string {
  const localParte = local ? `Local: ${local}${codigoCurto ? ` (${codigoCurto})` : ""}` : "";
  const codigoParte = codigoComposto ? `Código: ${codigoComposto}` : "";
  return [localParte, codigoParte].filter(Boolean).join(" · ");
}

function usesSpecsHeader(item: SimulatorPersonalization): boolean {
  const { specs } = item;
  return Boolean(specs?.locationName || specs?.composedCode || specs?.techniqueCode);
}

function simulatorHeaderParts(item: SimulatorPersonalization) {
  const { specs, location, pricing } = item;
  return {
    local: firstNonEmpty(specs?.locationName, location?.locationName),
    codigoCurto: firstNonEmpty(specs?.locationCode, pricing?.budgetCode, location?.locationCode),
    codigoComposto: firstNonEmpty(specs?.composedCode, specs?.techniqueCode),
  };
}

function simulatorNotesHeader(item: SimulatorPersonalization): string {
  const { local, codigoCurto, codigoComposto } = simulatorHeaderParts(item);
  // O simulador passou a mandar o par local/código dentro de `specs`
  // (`locationName`/`locationCode`/`composedCode`/`techniqueCode`). Nesse
  // formato a localização e o código composto ficam explícitos na nota.
  if (usesSpecsHeader(item)) {
    return formatSpecsHeader(local, codigoCurto, codigoComposto);
  }
  return [local, codigoCurto].filter(Boolean).join(" — ");
}

function simulatorPersonalizationNotes(item: SimulatorPersonalization): string | undefined {
  const cabecalho = simulatorNotesHeader(item);
  const notas = item.notes?.trim();
  if (!cabecalho && !notas) return undefined;
  const { width, height } = item.specs ?? {};
  const dimensoes = width && height ? `${width}×${height}cm` : "";
  const detalhe = [cabecalho, dimensoes].filter(Boolean).join(" | ");
  return [notas, detalhe].filter(Boolean).join(" · ");
}

export function mapSimulatorPersonalization(item: SimulatorPersonalization): QuoteItemPersonalization {
  const { technique = {}, specs = {}, pricing = {} } = item;
  const width = fallback(specs.width, 0);
  const height = fallback(specs.height, 0);
  const notes = simulatorPersonalizationNotes(item);
  return {
    technique_id: fallback(technique.id, ""),
    technique_name: fallback(technique.name, ""),
    colors_count: fallback(specs.colors, 1),
    positions_count: 1,
    width_cm: fallback(specs.width, undefined),
    height_cm: fallback(specs.height, undefined),
    area_cm2: width * height,
    // O custo fixo da personalização é setup + manuseio: o orçamento soma
    // `unit_cost × qtd + setup_cost` em `calculateItemPersonalizationCost`.
    setup_cost: fallback(pricing.setupPrice, 0) + fallback(pricing.handlingPrice, 0),
    unit_cost: fallback(pricing.unitPrice, 0),
    total_cost: fallback(pricing.totalPrice, 0),
    ...(notes ? { notes } : {}),
  };
}

function mapTemplateItem(item: TemplateImportItem, getProductCost?: (id: string) => number | undefined): QuoteItem {
  return {
    product_id: fallback(item.product_id, fallback(item.productId, "")),
    product_name: fallback(item.product_name, fallback(item.productName, "")),
    product_sku: fallback(item.product_sku, fallback(item.productSku, "")),
    product_image_url: fallback(item.product_image_url, item.productImageUrl),
    quantity: fallback(item.quantity, 1),
    unit_price: fallback(item.unit_price, fallback(item.unitPrice, 0)),
    unit_cost: getProductCost?.(fallback(item.product_id, fallback(item.productId, ""))),
    color_name: fallback(item.color_name, item.colorName),
    color_hex: fallback(item.color_hex, item.colorHex),
    personalizations: fallback(item.personalizations, []),
  };
}

function isCollectionImportItem(value: unknown): boolean {
  const record = value && typeof value === "object" ? value : null;
  return Boolean(
    record &&
      typeof (record as Record<string, unknown>).product_id === "string" &&
      typeof (record as Record<string, unknown>).product_name === "string"
  );
}

function mapCollectionItem(item: CollectionImportItem, getProductCost?: (id: string) => number | undefined): QuoteItem {
  const productId = fallback(item.product_id, fallback(item.productId, ""));
  return {
    product_id: productId,
    product_name: fallback(item.product_name, fallback(item.productName, "Produto")),
    product_sku: fallback(item.product_sku, fallback(item.productSku, "")),
    product_image_url: fallback(item.product_image_url, item.productImageUrl) ?? undefined,
    quantity: fallback(item.quantity, 1),
    unit_price: fallback(item.unit_price, fallback(item.unitPrice, 0)),
    unit_cost: getProductCost?.(productId) ?? 0,
    color_name: fallback(item.color_name, item.colorName) ?? undefined,
    color_hex: fallback(item.color_hex, item.colorHex) ?? undefined,
    size_code: fallback(item.size_code, undefined),
    price_updated_at: fallback(item.price_updated_at, null),
    price_freshness_threshold_days: fallback(item.price_freshness_threshold_days, null),
    personalizations: [],
  };
}

export function useQuoteInitialization({ isEditMode, quoteId, reloadKey = 0, fetchQuote, locationState, searchParams, setters }: InitParams) {
  const productsContext = useProductsContextSafe();
  const getProductById = productsContext?.getProductById;
  const getProductCost = useCallback(
    (productId: string): number | undefined => getProductById?.(productId)?.costPrice,
    [getProductById]
  );

  // 1. Load existing quote
  useEffect(() => {
    if (!isEditMode || !quoteId) return;
    setters.setLoadingQuote(true);
    setters.setQuoteLoadError?.(null);
    fetchQuote(quoteId).then((quote) => {
      if (!quote) {
        setters.setQuoteLoadError?.(QUOTE_LOAD_NOT_FOUND);
      } else {
        applyExistingQuote(quote, setters);
        // quote_items não persiste price_updated_at/freshness (schema sem as
        // colunas). Rehidrata do catálogo (SSOT) para o badge/validação de
        // preço defasado funcionarem ao reabrir um orçamento.
        const items = quote.items ?? [];
        if (items.length > 0) {
          setters.setItems(items.map((item) => {
            if (item.price_updated_at && item.price_freshness_threshold_days) return item;
            const product = getProductById?.(item.product_id);
            return {
              ...item,
              price_updated_at: product?.priceUpdatedAt ?? item.price_updated_at ?? null,
              price_freshness_threshold_days:
                product?.priceFreshnessThresholdDays ?? item.price_freshness_threshold_days ?? null,
            };
          }));
        }
      }
    }).catch((err) => {
      logger.error("Falha ao carregar orçamento:", err);
      setters.setQuoteLoadError?.(QUOTE_LOAD_FAILED);
    }).finally(() => {
      setters.setLoadingQuote(false);
    });
  }, [fetchQuote, isEditMode, quoteId, reloadKey, setters, getProductCost, getProductById]);

  // 2. Pre-fill from simulator
  useEffect(() => {
    const state = locationState as { fromSimulator?: boolean; simulationData?: SimulatorImportData } | null;
    if (!state?.fromSimulator || !state.simulationData) return;
    const { product, quantity, personalizations } = state.simulationData;
    if (!product) return;
    const quotePersonalizations = fallback(personalizations, []).map(mapSimulatorPersonalization);
    const newItem: QuoteItem = {
      product_id: product.id, product_name: product.name, product_sku: product.sku || '',
      product_image_url: product.imageUrl || undefined, quantity: quantity || 1,
      unit_price: product.price || 0, unit_cost: getProductCost(product.id), personalizations: quotePersonalizations,
    };
    setters.setItems([newItem]); setters.setActiveItemIndex(0);
    if (quotePersonalizations.length > 0) setters.setExpandedItems(new Set([0]));
    toast.success(`Produto "${product.name}" importado do simulador`);
    window.history.replaceState({}, document.title);
  }, [locationState, setters, getProductCost]);

  // 3. Pre-fill from cart
  useEffect(() => {
    const state = locationState as { fromCart?: boolean; companyId?: string; companyName?: string; couponCode?: string | null; discountAmount?: number; items?: CartImportItem[] } | null;
    if (!state?.fromCart || !state.items?.length) return;
    if (state.companyId) setters.setClientId(state.companyId);
    const cartItems: QuoteItem[] = state.items.map((i) => ({
      product_id: i.product_id, product_name: i.product_name, product_sku: i.product_sku || '',
      product_image_url: i.product_image_url || undefined, quantity: i.quantity,
      unit_price: i.unit_price, unit_cost: getProductCost(i.product_id), color_name: i.color_name || undefined,
      color_hex: i.color_hex || undefined, personalizations: [],
    }));
    setters.setItems(cartItems);
    if (typeof state.discountAmount === 'number' && state.discountAmount > 0) {
      setters.setDiscountType('amount');
      setters.setDiscountValue(state.discountAmount);
    }
    const cupom = state.couponCode ? ` · cupom ${state.couponCode} aplicado` : '';
    toast.success(`${cartItems.length} item(ns) importado(s) do carrinho${cupom}`);
    window.history.replaceState({}, document.title);
  }, [locationState, setters, getProductCost]);

  // 4. Pre-fill from URL params
  useQuoteUrlPrefill({
    isEditMode,
    searchParams,
    setClientId: setters.setClientId,
    setItems: setters.setItems,
    setActiveItemIndex: setters.setActiveItemIndex,
  });

  // 5. Preserva a seleção vinda das sugestões comerciais do BI.
  useEffect(() => {
    if (isEditMode) return;
    const suggestion = parseQuoteSuggestionParams(searchParams);
    if (!suggestion) return;
    let cancelled = false;
    if (suggestion.clientId) {
      (setters.setClientIdIfEmpty ?? setters.setClientId)(suggestion.clientId);
    }
    if (suggestion.productIds.length === 0) {
      toast.error("Nenhum produto válido foi recebido das sugestões do BI.");
      return;
    }
    void loadQuoteProductsByIds(suggestion.productIds)
      .then((products) => {
        if (cancelled) return;
        const items = products.map(mapSuggestedProduct);
        if (items.length === 0) {
          toast.error("Os produtos sugeridos não estão mais disponíveis no catálogo.");
          return;
        }
        (setters.setItemsIfEmpty ?? setters.setItems)(items);
        (setters.setActiveItemIndexIfUnset ?? setters.setActiveItemIndex)(0);
        toast.success(`${items.length} produto(s) sugerido(s) adicionado(s) ao orçamento`);
        const missing = suggestion.productIds.length - items.length;
        if (missing > 0) {
          toast.warning(`${missing} produto(s) não estão mais disponíveis e foram ignorados.`);
        }
        window.history.replaceState({}, document.title, window.location.pathname);
      })
      .catch(() => {
        if (!cancelled) toast.error("Não foi possível carregar os produtos sugeridos.");
      });
    return () => {
      cancelled = true;
    };
  }, [isEditMode, searchParams, setters]);

  // 5b. PLB-09: frete estimado no montador de kit, sem redigitar.
  useEffect(() => {
    if (isEditMode) return;
    const frete = parseQuoteFreightParams(searchParams);
    if (!frete) return;
    setters.setShippingType("fob");
    setters.setShippingCost(frete.shippingCost);
    toast.success(
      `Frete estimado de ${frete.uf ?? "destino"} aplicado ao orçamento: ${frete.shippingCost.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}.`,
      { description: "Confira a modalidade FOB e o valor antes de enviar ao cliente." },
    );
    // Limpa só os parâmetros do frete, sem apagar os das sugestões do BI.
    const url = new URL(window.location.href);
    url.searchParams.delete("frete");
    url.searchParams.delete("freteUf");
    window.history.replaceState({}, document.title, `${url.pathname}${url.search}`);
  }, [isEditMode, searchParams, setters]);

  // 6. Pre-fill from template (passed via state)
  useEffect(() => {
    const state = locationState as { templateItems?: TemplateImportItem[] } | null;
    if (!state?.templateItems?.length) return;
    
    const templateItems = state.templateItems.map((item) => mapTemplateItem(item, getProductCost));
    
    setters.setItems(templateItems);
    toast.success(`${templateItems.length} item(ns) importado(s) do template`);
    window.history.replaceState({}, document.title);
  }, [locationState, setters, getProductCost]);

  // 7. Pre-fill from collection (passed via state)
  useEffect(() => {
    const state = locationState as { fromCollection?: string; clientId?: string | null; clientName?: string | null; preloadProducts?: CollectionImportItem[] } | null;
    const preloadProducts = Array.isArray(state?.preloadProducts) ? state.preloadProducts.filter(isCollectionImportItem) : [];
    if (!state?.fromCollection || preloadProducts.length === 0) return;
    const source = state.fromCollection;
    if (state.clientId) setters.setClientId(state.clientId);
    if (state.clientName) {
      setters.setCompanyInfo({ id: state.clientId || "", name: state.clientName, cnpj: undefined });
    }
    const collectionItems = preloadProducts.map((item) => mapCollectionItem(item, getProductCost));
    setters.setItems(collectionItems);
    setters.setActiveItemIndex(0);
    toast.success(`${collectionItems.length} produto(s) importado(s) da coleção "${source}"`);
    window.history.replaceState({}, document.title);
  }, [locationState, setters, getProductCost]);
}
