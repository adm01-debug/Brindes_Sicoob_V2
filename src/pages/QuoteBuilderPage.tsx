/**
 * QuoteBuilderPage — Módulo de criação/edição de orçamentos
 * Refatorado: lógica em useQuoteBuilderState, UI em sub-componentes.
 */

// import { MainLayout } from "@/components/layout/MainLayout";
import { PageSEO } from "@/components/seo/PageSEO";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  FileText, Plus, Package, Loader2, BookTemplate, ArrowLeft,
  Edit, AlertTriangle, Lock, Sparkles, ExternalLink
} from "lucide-react";
import { toast } from "sonner";
import { format, addDays } from "date-fns";

import type { ReactNode } from "react";
import { QuoteTemplateSelector } from "@/components/quotes/QuoteTemplateSelector";
import { QuoteAIRecommendationsDialog } from "@/components/quotes/QuoteAIRecommendationsDialog";
import { SaveAsTemplateButton } from "@/components/quotes/SaveAsTemplateButton";
import { QuoteProductCustomization } from "@/components/quotes/QuoteProductCustomization";
import { QuoteClientSelector } from "@/components/quotes/QuoteClientSelector";
import { QuoteCampaignField } from "@/components/quotes/QuoteCampaignField";
import { QuoteProductSelector } from "@/components/quotes/QuoteProductSelector";
import { QuoteAutoSave, limparRascunhoDoOrcamento } from "@/components/quotes/QuoteAutoSave";
import { QuoteBuilderStepper } from "@/components/quotes/QuoteBuilderStepper";
import { QuoteBuilderSummaryColumn } from "@/components/quotes/QuoteBuilderSummaryColumn";
import { useInternalMargin } from "@/hooks/quote/useInternalMargin";
import { DraggableQuoteItems } from "@/components/quotes/DraggableQuoteItems";
import { CommercialConditions } from "@/components/quotes/builder/CommercialConditions";
import { ValidityPicker } from "@/components/quotes/builder/ValidityPicker";
import { useQuoteBuilderState } from "@/hooks/useQuoteBuilderState";
import { quoteShippingCost } from "@/hooks/quotes/quoteHelpers";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import { useScreenDirtyState } from "@/hooks/useScreenDirtyState";
import { useDescartarRascunhoAoDesmontar } from "@/hooks/useDescartarRascunhoAoDesmontar";
import { UnsavedChangesDialog } from "@/components/common/UnsavedChangesDialog";
import { TagManager } from "@/components/quotes/TagManager";
import { ReorderCatalogValidityBanner } from "@/components/quotes/ReorderCatalogValidityBanner";
import { SalesCoachCard } from "@/components/quotes/SalesCoachCard";
import { getPriceFreshness } from "@/utils/price-freshness";
import type { SelectedCompanyInfo, SelectedContactInfo } from "@/components/quotes/CompanyContactSelector";

import { createClientLogger } from '@/lib/telemetry/structuredLogger';
function isSelectedInfo(value: unknown): value is SelectedCompanyInfo & SelectedContactInfo {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.id === "string" && typeof candidate.name === "string";
}

type QuoteBuilderState = ReturnType<typeof useQuoteBuilderState>;

/** Campos do rascunho local. Tem que casar com `restoreQuoteDraft` (PR #112). */
export function montarRascunhoDoOrcamento(state: QuoteBuilderState) {
  return {
    clientId: state.clientId,
    contactId: state.contactId,
    companyInfo: state.companyInfo,
    contactInfo: state.contactInfo,
    validityDays: state.validityDays,
    validUntil: state.validUntil,
    discountType: state.discountType,
    discountValue: state.discountValue,
    negotiationMarkup: state.negotiationMarkup,
    notes: state.notes,
    internalNotes: state.internalNotes,
    campaignId: state.campaignId,
    paymentTerms: state.paymentTerms,
    deliveryMode: state.deliveryMode,
    deliveryDate: state.deliveryDate,
    deliveryTime: state.deliveryTime,
    shippingType: state.shippingType,
    shippingCost: state.shippingCost,
    taxesIncluded: state.taxesIncluded,
    taxesPending: state.taxesPending,
    items: state.items,
    tags: state.tags,
  };
}

function texto(value: unknown, padrao = ""): string {
  return typeof value === "string" ? value : padrao;
}

function numero(value: unknown, padrao = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : padrao;
}

/**
 * PR #112: o rascunho guardava 8 campos e restaurava os mesmos 8, mas a tela tem
 * 22 — contato, empresa, validade em dias, markup de negociação, condição de
 * pagamento, entrega, frete e impostos ficavam de fora. O toast dizia "Rascunho
 * restaurado!" do mesmo jeito, então o vendedor reabria achando que tinha tudo e
 * refazia as condições comerciais sem perceber.
 */
export function restoreQuoteDraft(state: QuoteBuilderState, data: Record<string, unknown>) {
  state.setClientId(texto(data.clientId));
  state.setContactId(texto(data.contactId));
  state.setCompanyInfo(isSelectedInfo(data.companyInfo) ? data.companyInfo : null);
  state.setContactInfo(isSelectedInfo(data.contactInfo) ? data.contactInfo : null);
  state.setValidityDays(texto(data.validityDays, "7"));
  state.setValidUntil(texto(data.validUntil, format(addDays(new Date(), 30), "yyyy-MM-dd")));
  state.setDiscountType(data.discountType === "amount" ? "amount" : "percent");
  state.setDiscountValue(numero(data.discountValue));
  state.setNegotiationMarkup(numero(data.negotiationMarkup));
  state.setNotes(texto(data.notes));
  state.setInternalNotes(texto(data.internalNotes));
  state.setCampaignId(texto(data.campaignId));
  state.setPaymentTerms(texto(data.paymentTerms));
  state.setDeliveryMode(data.deliveryMode === "data" ? "data" : "prazo");
  // O rascunho vai para o localStorage em JSON: a data volta como string ISO.
  state.setDeliveryDate(
    typeof data.deliveryDate === "string" && !Number.isNaN(Date.parse(data.deliveryDate))
      ? new Date(data.deliveryDate)
      : undefined,
  );
  state.setDeliveryTime(texto(data.deliveryTime));
  state.setShippingType(texto(data.shippingType));
  state.setShippingCost(numero(data.shippingCost));
  state.setTaxesIncluded(texto(data.taxesIncluded));
  state.setTaxesPending(texto(data.taxesPending));
  state.setItems(Array.isArray(data.items) ? data.items as QuoteBuilderState["items"] : []);
  state.setTags(Array.isArray(data.tags) ? data.tags.filter((tag): tag is string => typeof tag === "string") : []);
  toast.success("Rascunho restaurado!");
}

function QuoteBuilderHeader({ state, onBack }: { state: QuoteBuilderState; onBack: () => void }) {
  const subtitle = state.isEditMode && state.quoteNumber ? <>Editando: <strong>{state.quoteNumber}</strong></> : "Crie um orçamento com produtos e personalizações";
  return <div className="flex items-center justify-between flex-wrap gap-4"><div className="flex items-center gap-4"><Button variant="ghost" size="icon" aria-label="Voltar" onClick={onBack}><ArrowLeft className="h-5 w-5" /></Button><div><div className="flex items-center gap-2"><h1 data-testid="page-title-orcamento-novo" className="font-display text-2xl font-bold text-foreground flex items-center gap-3"><div className="p-2 rounded-xl bg-gradient-to-br from-primary/20 to-primary/10">{state.isEditMode ? <Edit className="h-6 w-6 text-primary" /> : <FileText className="h-6 w-6 text-primary" />}</div>{state.isEditMode ? "Editar Orçamento" : "Novo Orçamento"}</h1>{!state.canEdit && <Badge variant="outline" className="gap-1 bg-muted/50"><Lock className="h-3 w-3" /> Somente Leitura</Badge>}</div><p className="text-muted-foreground mt-1">{subtitle}</p></div></div><QuoteTemplateActions state={state} /></div>;
}

function templateButtonData(state: QuoteBuilderState) {
  return {
    items: state.getTemplateItems().map((item) => ({ product_id: item.productId, product_name: item.productName, product_sku: item.productSku, product_image_url: item.productImageUrl, quantity: item.quantity, unit_price: item.unitPrice, color_name: item.colorName, color_hex: item.colorHex, personalizations: item.personalizations?.map((personalization) => ({ technique_id: personalization.techniqueId || "", technique_name: personalization.techniqueName, colors_count: personalization.colorsCount, positions_count: personalization.positionsCount, unit_cost: personalization.unitCost, setup_cost: personalization.setupCost })) })),
    discount_percent: state.discountType === "percent" ? state.discountValue : 0,
    notes: state.notes, payment_terms: state.paymentTerms, delivery_time: state.deliveryTime,
  };
}

function QuoteTemplateActions({ state }: { state: QuoteBuilderState }) {
  return <div className="flex items-center gap-2">{!state.isEditMode && <QuoteTemplateSelector onSelect={state.applyTemplate} />}{state.items.length > 0 && <SaveAsTemplateButton quoteData={templateButtonData(state)} />}</div>;
}

function QuoteTemplateNotices({ state }: { state: QuoteBuilderState }) {
  if (state.templateApplied) return <Card className="bg-primary/5 border-primary/20"><CardContent className="py-3 flex items-center justify-between"><div className="flex items-center gap-2"><BookTemplate className="h-4 w-4 text-primary" /><span className="text-sm">Template <strong>"{state.templateApplied}"</strong> aplicado</span></div><Button variant="ghost" size="sm" onClick={() => state.setTemplateApplied(null)}>Fechar</Button></CardContent></Card>;
  const template = state.defaultTemplate;
  if (state.isEditMode || !template || state.items.length > 0) return null;
  return <Card className="bg-muted/50 border-dashed"><CardContent className="py-4 flex items-center justify-between"><div className="flex items-center gap-3"><BookTemplate className="h-5 w-5 text-muted-foreground" /><div><p className="font-medium">Template padrão disponível</p><p className="text-sm text-muted-foreground">Use "{template.name}" para começar rapidamente</p></div></div><Button variant="outline" onClick={() => state.applyTemplate(template)}>Aplicar Template</Button></CardContent></Card>;
}

function QuoteClientValidation({ state }: { state: QuoteBuilderState }) {
  const hasCompanyError = state.validationErrors.includes("empresa");
  const hasContactError = state.validationErrors.includes("contato");
  if (!hasCompanyError && !hasContactError) return null;
  return <p className="text-xs text-destructive flex items-center gap-1"><AlertTriangle className="h-3 w-3 shrink-0" />{hasCompanyError ? "Selecione uma empresa" : "Selecione um contato"}</p>;
}

function ClientAnalyticsLink({ state }: { state: QuoteBuilderState }) {
  if (!state.companyInfo?.id) return null;
  return <a href={`/ferramentas/bi?clientId=${state.companyInfo.id}`} target="_blank" rel="noopener noreferrer" className="group flex items-center gap-3 rounded-2xl border border-dashed border-primary/30 bg-primary/5 p-3 hover:bg-primary/10 hover:border-primary/50 transition-colors"><div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0"><Sparkles className="h-4 w-4 text-primary" /></div><div className="flex-1 min-w-0"><p className="font-display font-semibold text-sm leading-tight">Inteligência completa deste cliente</p><p className="text-[11px] text-muted-foreground leading-tight mt-0.5">Histórico, afinidade, sazonalidade e tendência do setor</p></div><ExternalLink className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary transition-colors shrink-0" /></a>;
}

/**
 * Somente leitura das colunas de cliente e de itens era só visual:
 * `pointer-events-none` barra o mouse e não barra o teclado, então em orçamento
 * sem permissão de edição o Tab ainda alcançava cliente, contato, condições
 * comerciais, etiquetas e o botão "Produto", e o vendedor digitava num
 * formulário que a tela dizia estar travado.
 *
 * `<fieldset disabled>` desliga todo controle de formulário descendente pelo
 * próprio HTML, teclado incluído. `display: contents` mantém o layout
 * exatamente como estava — o `fieldset` não vira caixa nenhuma. As classes de
 * aparência continuam no `div` de fora porque `fieldset` não alcança link
 * (`ClientAnalyticsLink`).
 *
 * A coluna de resumo já tratava isso direito, por `readOnly` explícito
 * (`QuoteSummaryColumn`), e por isso não usa este portão.
 */
export function ReadOnlyFieldset({ canEdit, children }: { canEdit: boolean; children: ReactNode }) {
  return <fieldset disabled={!canEdit} className="contents">{children}</fieldset>;
}

function QuoteClientColumn({ state }: { state: QuoteBuilderState }) {
  const hasClientError = state.validationErrors.includes("empresa") || state.validationErrors.includes("contato");
  return <div className={cn("lg:col-span-3", !state.canEdit && "pointer-events-none grayscale-[0.3] opacity-80")}><ReadOnlyFieldset canEdit={state.canEdit}><div className="sticky top-24 space-y-3 overflow-y-auto max-h-[calc(100vh-7rem)] pr-1"><div className={cn("rounded-2xl border bg-card p-4 space-y-4", hasClientError ? "border-destructive/50" : "border-border/50")}><QuoteClientSelector clientId={state.clientId} contactId={state.contactId} onClientChange={state.setClientId} onContactChange={state.setContactId} onClientInfoChange={(info) => state.setCompanyInfo(isSelectedInfo(info) ? info : null)} onContactInfoChange={(info) => state.setContactInfo(isSelectedInfo(info) ? info : null)} /><QuoteClientValidation state={state} /></div><QuoteCampaignField campaignId={state.campaignId} onChange={state.setCampaignId} disabled={!state.canEdit} /><ValidityPicker validityDays={state.validityDays} setValidityDays={state.setValidityDays} setValidUntil={state.setValidUntil} /><CommercialConditions paymentTerms={state.paymentTerms} setPaymentTerms={state.setPaymentTerms} deliveryMode={state.deliveryMode} setDeliveryMode={state.setDeliveryMode} deliveryTime={state.deliveryTime} setDeliveryTime={state.setDeliveryTime} deliveryDate={state.deliveryDate} setDeliveryDate={state.setDeliveryDate} shippingType={state.shippingType} setShippingType={state.setShippingType} shippingCost={state.shippingCost} setShippingCost={state.setShippingCost} taxesIncluded={state.taxesIncluded} setTaxesIncluded={state.setTaxesIncluded} taxesPending={state.taxesPending} setTaxesPending={state.setTaxesPending} validationErrors={state.validationErrors} /><div className="rounded-2xl border border-border/50 bg-card p-4 space-y-3"><h3 className="font-display font-semibold text-sm flex items-center gap-2"><span className="text-primary">🏷️</span>Etiquetas</h3><TagManager tags={state.tags} onChange={state.setTags} /><p className="text-[10px] text-muted-foreground">Etiquetas ajudam a organizar e filtrar orçamentos depois.</p></div><CoachSlot state={state} /><ClientAnalyticsLink state={state} /></div></ReadOnlyFieldset></div>;
}

function CoachSlot({ state }: { state: QuoteBuilderState }) {
  const temPrecoStale = state.items.some((item) => !item.price_confirmed_at
    && getPriceFreshness(item.price_updated_at, item.price_freshness_threshold_days).shouldWarn);
  return <SalesCoachCard disabled={!state.canEdit} descontoPercentual={state.realDiscountPercent}
    limiteDeDescontoPercentual={state.maxDiscountPercent ?? null} temPrecoStale={temPrecoStale}
    dados={{ itens: state.items.length, quantidadeTotal: state.items.reduce((soma, item) => soma + item.quantity, 0),
      valorTotal: state.total, temCliente: Boolean(state.clientId), temContato: Boolean(state.contactId),
      temObservacao: Boolean(state.notes && state.notes.trim()),
      entregaEm: state.deliveryDate ? format(state.deliveryDate, "yyyy-MM-dd") : null }} />;
}

function EmptyItems() {
  return <div className="text-center py-12 text-muted-foreground"><Package className="h-10 w-10 mx-auto mb-3 opacity-30" /><p className="font-medium text-sm">Nenhum item adicionado</p><p className="text-xs mt-1">Pesquise e adicione produtos ao orçamento</p></div>;
}

function SelectItemPrompt() {
  return <div className="text-center py-12 text-muted-foreground"><Package className="h-10 w-10 mx-auto mb-3 opacity-30" /><p className="font-medium text-sm">Selecione um item no resumo</p><p className="text-xs mt-1">Ou adicione um novo produto</p></div>;
}

function ActiveQuoteItem({ state }: { state: QuoteBuilderState }) {
  const index = state.activeItemIndex;
  const item = index === null ? undefined : state.items[index];
  if (index === null || !item) return <SelectItemPrompt />;
  const remove = () => { state.removeItem(index); state.setActiveItemIndex(null); };
  return <div className="space-y-3"><DraggableQuoteItems items={[item]} onReorder={() => undefined} onUpdateQuantity={(_, quantity) => state.updateItemQuantity(index, quantity)} onUpdatePrice={(_, price) => state.updateItemPrice(index, price)} onRemove={remove} onTogglePersonalization={() => state.toggleExpanded(index)} expandedItems={new Set(state.expandedItems.has(index) ? [0] : [])} renderPersonalization={() => <QuoteProductCustomization productId={item.product_id} quantity={item.quantity} existingPersonalizations={item.personalizations} onPersonalizationsChange={(personalizations) => state.handlePersonalizationsChange(index, personalizations)} />} formatCurrency={state.formatCurrency} /></div>;
}

function QuoteItemsContent({ state }: { state: QuoteBuilderState }) {
  if (state.items.length === 0) return <EmptyItems />;
  return <ActiveQuoteItem state={state} />;
}

function QuoteItemsColumn({ state, onOpenAIRecommendations }: { state: QuoteBuilderState; onOpenAIRecommendations?: () => void }) {
  return <div className={cn("lg:col-span-5", !state.canEdit && "pointer-events-none grayscale-[0.3] opacity-80")}><ReadOnlyFieldset canEdit={state.canEdit}><div className="sticky top-24 flex flex-col max-h-[calc(100vh-7rem)]"><div className="rounded-2xl border border-border/50 bg-card overflow-hidden flex flex-col flex-1 min-h-0"><div className="flex items-center justify-between p-4 pb-3 shrink-0"><div><h3 className="font-display font-semibold text-sm">Itens do Orçamento</h3><p className="text-xs text-muted-foreground mt-0.5">{state.items.length} item(ns) adicionado(s)</p></div><div className="flex items-center gap-2"><Button size="sm" variant="outline" onClick={() => onOpenAIRecommendations?.()} disabled={!state.canEdit} title="Sugestões de produtos geradas por IA a partir do perfil do cliente"><Sparkles className="h-3.5 w-3.5 mr-1.5" />Sugerir</Button><Button size="sm" onClick={() => state.setProductSearchOpen(true)}><Plus className="h-3.5 w-3.5 mr-1.5" />Produto</Button></div></div><div className="flex-1 min-h-0 overflow-y-auto px-4 pb-4"><QuoteItemsContent state={state} /></div></div></div></ReadOnlyFieldset></div>;
}

function QuoteSummaryColumn({ state }: { state: QuoteBuilderState }) {
  const margin = useInternalMargin(state);
  return <QuoteBuilderSummaryColumn readOnly={!state.canEdit} items={state.items} activeItemIndex={state.activeItemIndex} setActiveItemIndex={state.setActiveItemIndex} removeItem={state.removeItem} discountType={state.discountType} setDiscountType={state.setDiscountType} discountValue={state.discountValue} setDiscountValue={state.setDiscountValue} discountAmount={state.discountAmount} total={state.total} shippingCost={quoteShippingCost({ shipping_type: state.shippingType, shipping_cost: state.shippingCost })} isFormValid={state.isFormValid} isDraftValid={state.isDraftValid} validationErrors={state.validationErrors} quotesLoading={state.quotesLoading} isEditMode={state.isEditMode} formatCurrency={state.formatCurrency} calculateItemPersonalizationTotal={state.calculateItemPersonalizationTotal} calculateItemTotal={state.calculateItemTotal} onSave={state.handleSaveQuote} maxDiscountPercent={state.maxDiscountPercent} isDiscountExceeded={state.isDiscountExceeded} negotiationMarkup={state.negotiationMarkup} setNegotiationMarkup={state.setNegotiationMarkup} realSubtotal={state.realSubtotal} realDiscountPercent={state.realDiscountPercent} {...margin} confirmItemPrice={state.confirmItemPrice} confirmAllStalePrices={state.confirmAllStalePrices} selectedIndexes={state.selectedItemIndexes} onToggleSelection={state.toggleItemSelection} onGroupItems={state.groupItemsIntoKit} onUngroup={state.ungroupItems} onClearSelection={() => state.setSelectedItemIndexes(new Set())} />;
}

/** Só os campos que o seletor consome: o diálogo não precisa do estado inteiro. */
type QuoteProductSelectorState = Pick<
  QuoteBuilderState,
  | "canEdit"
  | "productSearchOpen"
  | "setProductSearchOpen"
  | "productSearch"
  | "setProductSearch"
  | "filteredProducts"
  | "selectedProductForColor"
  | "setSelectedProductForColor"
  | "handleProductClick"
  | "addProductWithColor"
  | "formatCurrency"
>;

export function QuoteBuilderDialogs({ state }: { state: QuoteProductSelectorState }) {
  return <QuoteProductSelector canEdit={state.canEdit} open={state.productSearchOpen} onOpenChange={state.setProductSearchOpen} productSearch={state.productSearch} setProductSearch={state.setProductSearch} filteredProducts={state.filteredProducts} selectedProductForColor={state.selectedProductForColor} setSelectedProductForColor={state.setSelectedProductForColor} onProductClick={state.handleProductClick} onAddWithColor={state.addProductWithColor} formatCurrency={state.formatCurrency} />;
}

export default function QuoteBuilderPage() {
  const log = createClientLogger('quotes.builder');
  log.debug('quotes.builder.view');
  const state = useQuoteBuilderState();
  // Sair sem salvar descarta também o rascunho local: senão a edição recusada
  // volta sozinha na próxima vez que o orçamento abrir.
  const dadosDoRascunho = montarRascunhoDoOrcamento(state);
  const descartarRascunhoLocal = useDescartarRascunhoAoDesmontar(() =>
    limparRascunhoDoOrcamento({
      scopeId: state.draftScopeId,
      quoteId: state.quoteId,
      data: dadosDoRascunho,
    }));
  const unsaved = useUnsavedChangesGuard({
    hasUnsavedChanges: state.hasUnsavedData,
    aoDescartar: descartarRascunhoLocal,
  });
  // Até aqui o voltar global perguntava por causa do pathname `/orcamentos/novo`,
  // mesmo com o orçamento em branco. Quem sabe é esta tela.
  useScreenDirtyState(state.hasUnsavedData, undefined, undefined, descartarRascunhoLocal);
  if (state.quoteLoadError) return (
    <div className="flex flex-col items-center justify-center gap-3 min-h-[60vh] text-center px-4">
      <AlertTriangle className="h-8 w-8 text-destructive" />
      <p className="text-sm text-muted-foreground max-w-sm" role="alert">{state.quoteLoadError}</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button variant="outline" onClick={() => state.navigate("/orcamentos/lista")}>Voltar para orçamentos</Button>
        <Button onClick={() => state.recarregarOrcamento()}>Tentar novamente</Button>
      </div>
    </div>
  );
  if (state.loadingQuote) return <div className="flex items-center justify-center min-h-[60vh]"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  return <><PageSEO title={state.quoteId ? "Editar Orçamento" : "Novo Orçamento"} description="Crie e edite orçamentos com seleção de produtos e personalização." path="/orcamentos/novo" noIndex /><QuoteAutoSave enabled={state.canEdit} quoteId={state.quoteId} scopeId={state.draftScopeId} onServerSaved={state.salvoNoServidor} data={dadosDoRascunho} onRestore={(data) => restoreQuoteDraft(state, data)} className="fixed top-20 right-4 z-40" /><div className="w-full max-w-[1920px] mx-auto px-3 sm:px-4 lg:px-6 xl:px-8 py-3 sm:py-4 space-y-3 sm:space-y-4 pb-24 md:pb-6 animate-fade-in"><QuoteBuilderHeader state={state} onBack={() => unsaved.guardNavigation(() => state.navigate(-1))} /><QuoteBuilderStepper completedSteps={state.completedSteps} /><ReorderCatalogValidityBanner quoteId={state.quoteId} hasUnsavedChanges={state.hasUnsavedData} canRevalidate={state.canEdit} onRevalidated={() => { limparRascunhoDoOrcamento({ scopeId: state.draftScopeId, quoteId: state.quoteId, data: dadosDoRascunho }); window.location.reload(); }} /><QuoteTemplateNotices state={state} /><div className="grid gap-4 lg:grid-cols-12"><QuoteClientColumn state={state} /><QuoteItemsColumn state={state} onOpenAIRecommendations={() => state.setAiSuggestionsOpen(true)} /><QuoteSummaryColumn state={state} /></div></div><QuoteBuilderDialogs state={state} /><QuoteAIRecommendationsDialog open={state.aiSuggestionsOpen} onOpenChange={state.setAiSuggestionsOpen} products={state.filteredProducts} clienteNome={state.companyInfo?.name ?? null} onProductClick={(productId) => { const produto = state.filteredProducts.find((item) => item.id === productId); if (produto) { state.handleProductClick(produto); state.setProductSearchOpen(true); } }} /><UnsavedChangesDialog open={unsaved.showDialog} onConfirm={unsaved.confirmLeave} onCancel={unsaved.cancelLeave} message={unsaved.message} /></>;
}
