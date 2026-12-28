/**
 * Hook to manage QuoteViewPage state and data fetching.
 */
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useQuotes, type Quote } from '@/hooks/quotes/useQuotes';
import { useAuth } from '@/contexts/AuthContext';
import { useQuoteCrmSync } from '@/hooks/quotes/useQuoteCrmSync';
import { useQuoteApproval } from '@/hooks/useQuoteApproval';
import { registrarAcessoOrcamento } from '@/hooks/useQuoteAccessLog';
import { fetchQuoteDirectoryCompanies, selectCrmById } from '@/lib/crm-db';
import { toast } from 'sonner';
import { generateProposalPDFv2, downloadPDF } from '@/utils/proposalPdfReactGenerator';
import { type ProposalTemplateData } from '@/components/pdf/ProposalHtmlTemplate';
import { quoteTaxState } from '@/components/pdf/proposal/ProposalTaxes';
import { formatCurrency as formatCurrencyHelper, formatCNPJ } from './QuoteActionHandlers';
import type { CrmCompany } from '@/types/crm';

type QuoteItem = NonNullable<Quote['items']>[number];

// EXT-AUD10-02: o PDF mostrava um total próprio, somando item a item e ignorando
// `negotiation_markup_percent`, então divergia do total gravado. `save_quote_atomic`
// calcula esses três campos e recusa o save quando divergem (>0,01) do enviado,
// então `quotes.subtotal/discount_amount/total` já são a verdade — inclusive o frete
// fob/fob_pre embutido em `total`.
export function quoteTotalsFromDatabase(quote: Quote) {
  return {
    subtotal: quote.subtotal || 0,
    discount: quote.discount_amount || 0,
    total: quote.total || 0,
  };
}

function getComposedProductCode(item: QuoteItem) {
  if (!item.product_sku) return undefined;
  return item.color_name ? `${item.product_sku}-${item.color_name}` : item.product_sku;
}

function buildProposalItem(item: QuoteItem): ProposalTemplateData['items'][number] {
  return {
    name: item.product_name,
    sku: item.product_sku || undefined,
    composedCode: getComposedProductCode(item),
    colorHex: item.color_hex || undefined,
    quantity: item.quantity,
    unitPrice: item.unit_price,
    color: item.color_name || undefined,
    imageUrl: item.product_image_url || undefined,
    kit_group_id: item.kit_group_id || null,
    kit_name: item.kit_name || null,
    personalizations: (item.personalizations || []).map((personalization) => ({
      technique_name: personalization.technique_name || 'Personalizacao',
      colors_count: personalization.colors_count || 1,
      width_cm: personalization.width_cm || undefined,
      height_cm: personalization.height_cm || undefined,
      area_cm2: personalization.area_cm2 || undefined,
      unit_cost: personalization.unit_cost || 0,
      setup_cost: personalization.setup_cost || 0,
      total_cost: personalization.total_cost || 0,
      notes: personalization.notes || undefined,
    })),
  };
}

function formatProposalDate(value: string | null | undefined, fallback: string) {
  if (!value) return fallback;
  return format(new Date(value), "dd 'de' MMMM 'de' yyyy", { locale: ptBR });
}

function asOptional<T>(value: T | null | undefined) {
  return value || undefined;
}

function getProposalClientName(quote: Quote) {
  return quote.client_company || quote.client_name || 'Não especificado';
}

function buildProposalData(
  quote: Quote,
  clientCnpj: string | undefined,
  seller: { name: string; email?: string; signatureUrl?: string },
): ProposalTemplateData {
  const totals = quoteTotalsFromDatabase(quote);
  return {
    quoteId: asOptional(quote.id),
    quoteNumber: String(asOptional(quote.quote_number) ?? '').replace(/\s+/g, ''),
    version: typeof quote.version === 'number' ? quote.version : undefined,
    date: formatProposalDate(quote.created_at, ''),
    validUntil: formatProposalDate(quote.valid_until, '30 dias'),
    client: {
      name: getProposalClientName(quote),
      phone: asOptional(quote.client_phone),
      company: asOptional(quote.client_company),
      contactName: asOptional(quote.client_name),
      cnpj: clientCnpj,
    },
    seller,
    items: (quote.items ?? []).map(buildProposalItem),
    subtotal: totals.subtotal,
    discount: asOptional(totals.discount),
    shippingCost: asOptional(quote.shipping_cost),
    shippingType: asOptional(quote.shipping_type),
    taxesIncluded: quote.taxes_included ?? [],
    taxesPending: quote.taxes_pending ?? [],
    taxNote: asOptional(quote.tax_note),
    total: totals.total,
    notes: asOptional(quote.notes),
    paymentTerms: asOptional(quote.payment_terms),
    deliveryTime: asOptional(quote.delivery_time),
  };
}

function buildWhatsAppMessage(quote: Quote | null, approvalLink: string | null) {
  const lines = [
    `📋 *Proposta Comercial ${quote?.quote_number || ''}*`,
    '',
    `💰 Valor Total: *${formatCurrencyHelper(quote?.total || 0)}*`,
  ];
  // PLB-10: o texto enviado ao cliente tem que declarar a mesma situacao
  // fiscal do PDF; antes so o total ia, escondendo tributo nao incluido.
  const taxes = quoteTaxState(quote ?? {});
  if (taxes.hasTaxes) lines.push('', '🏷️ *Tributos*', ...taxes.lines);
  if (quote?.valid_until) {
    lines.push(
      `📅 Válida até: ${format(new Date(quote.valid_until), 'dd/MM/yyyy', { locale: ptBR })}`,
    );
  }
  if (approvalLink) lines.push('', `✅ Aprovar proposta: ${approvalLink}`);
  lines.push('', 'Qualquer dúvida, estou à disposição! 😊');
  return encodeURIComponent(lines.join('\n'));
}

function getWhatsAppUrl(phone: string | undefined, message: string) {
  const digits = phone?.replace(/\D/g, '') || '';
  return digits ? `https://wa.me/55${digits}?text=${message}` : `https://wa.me/?text=${message}`;
}

type QuoteFetcher = ReturnType<typeof useQuotes>['fetchQuote'];
type HistoryLogger = ReturnType<typeof useQuotes>['logQuoteHistory'];

/**
 * `fetchQuote` é `QuoteService.getById` cru, sem try/catch próprio
 * (`src/hooks/quotes/useQuotes.ts:79`): sem este envelope a falha subia como
 * rejeição não tratada e o `setIsLoadingQuote(false)` nunca rodava, deixando a
 * tela em esqueleto para sempre.
 */

function quoteLoadErrorMessage(err: unknown): string {
  return err instanceof Error && err.message
    ? err.message
    : 'Não foi possível carregar o orçamento. Tente novamente.';
}

async function fillClientCnpj(
  clientId: string,
  setClientCnpj: (value: string | undefined) => void,
): Promise<void> {
  try {
    // Vendedor e agente abrem /orcamentos/:id sem guarda de papel, e o select
    // genérico do crm-db-bridge é negado para eles. O contrato fechado projeta
    // o cnpj, que é o único campo que esta tela usa daqui: `bitrix_company_id`
    // era estado morto, sem nenhum leitor em src, tests ou e2e.
    const [company] = await fetchQuoteDirectoryCompanies({ companyId: clientId, limit: 1 });
    if (company?.cnpj) {
      setClientCnpj(formatCNPJ(company.cnpj));
      return;
    }
    // O Edge impõe `is_customer = true` no contrato fechado. Empresa de
    // orçamento que não esteja marcada como cliente só aparece pelo select por
    // id, que supervisão ainda pode — sem isto o CNPJ desapareceria do card e
    // do PDF até para dev nesses orçamentos.
    const full = await selectCrmById<Pick<CrmCompany, 'cnpj'>>('companies', clientId);
    if (full?.cnpj) setClientCnpj(formatCNPJ(full.cnpj));
  } catch {
    // Empresa não encontrada no CRM ou leitura negada para este papel.
  }
}

export function useLoadedQuote(id: string | undefined, fetchQuote: QuoteFetcher) {
  const [quote, setQuote] = useState<Quote | null>(null);
  const [isLoadingQuote, setIsLoadingQuote] = useState(true);
  const [quoteLoadError, setQuoteLoadError] = useState<string | null>(null);
  const [clientCnpj, setClientCnpj] = useState<string | undefined>(undefined);
  const loadQuote = useCallback(async () => {
    // `isLoadingQuote` nasce ligado, e `QuoteViewPage.tsx:194` devolve o
    // esqueleto enquanto ele estiver ligado. Sair daqui sem desligar deixava a
    // tela em esqueleto para sempre, e a tela "Orçamento não encontrado"
    // (`:195`) nunca era alcançada: rota sem identificador travava a aba.
    if (!id) {
      setQuote(null);
      setQuoteLoadError(null);
      setIsLoadingQuote(false);
      return;
    }
    setIsLoadingQuote(true);
    setQuoteLoadError(null);
    let data: Quote | null;
    try {
      data = await fetchQuote(id);
    } catch (err) {
      // `fetchQuote` é `QuoteService.getById` cru, sem try/catch próprio
      // (`src/hooks/quotes/useQuotes.ts:79`): sem este envelope a falha subia como
      // rejeição não tratada e o `setIsLoadingQuote(false)` nunca rodava, deixando a
      // tela em esqueleto para sempre.
      console.error("Error loading quote:", err);
      setQuote(null);
      setQuoteLoadError(quoteLoadErrorMessage(err));
      setIsLoadingQuote(false);
      return;
    }
    setQuote(data);
    setIsLoadingQuote(false);
    if (data?.client_id) await fillClientCnpj(data.client_id, setClientCnpj);
  }, [fetchQuote, id]);
  useEffect(() => {
    // Sem a chamada incondicional, rota sem identificador nem entrava em
    // `loadQuote`, então `isLoadingQuote` continuava ligado desde o estado
    // inicial. O próprio `loadQuote` já trata o caso de não haver `id`.
    void loadQuote();
  }, [loadQuote]);
  return {
    quote,
    setQuote,
    isLoadingQuote,
    quoteLoadError,
    retryQuoteLoad: loadQuote,
    clientCnpj,
  };
}

function useProposalData(quote: Quote | null, clientCnpj: string | undefined) {
  const { user, profile } = useAuth();
  return useMemo(() => {
    if (!quote) return null;
    return buildProposalData(quote, clientCnpj, {
      name: profile?.full_name || user?.email || 'Vendedor',
      email: user?.email || undefined,
      // DB-11: sem assinatura cadastrada o PDF segue com a versao em fonte
      // manuscrita, que e o fallback do rodape.
      signatureUrl: profile?.signature_url || undefined,
    });
  }, [quote, user, profile, clientCnpj]);
}

function usePdfDownload(quote: Quote | null, proposalData: ProposalTemplateData | null) {
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const handleDownloadPDF = async () => {
    if (!proposalData) return;
    setIsGeneratingPDF(true);
    try {
      const blob = await generateProposalPDFv2(proposalData, {
        isDraft: quote?.status === 'draft',
      });
      const number = (quote?.quote_number || 'sem-numero').replace(/\s+/g, '');
      downloadPDF(blob, `proposta-${number}.pdf`);
      if (quote?.id) void registrarAcessoOrcamento(quote.id, 'pdf_downloaded', { quote_number: number });
      toast.success('PDF gerado com sucesso!');
    } catch {
      toast.error('Erro ao gerar PDF');
    } finally {
      setIsGeneratingPDF(false);
    }
  };
  return { isGeneratingPDF, handleDownloadPDF };
}

interface ApprovalShareInput {
  id?: string;
  quote: Quote | null;
  generateApprovalLink: ReturnType<typeof useQuoteApproval>['generateApprovalLink'];
  copyToClipboard: ReturnType<typeof useQuoteApproval>['copyToClipboard'];
}

function useApprovalShare(input: ApprovalShareInput) {
  const [approvalLink, setApprovalLink] = useState<string | null>(null);
  const handleGenerateApprovalLink = async () => {
    if (!input.id) return;
    const result = await input.generateApprovalLink(input.id);
    if (result) setApprovalLink(result.link);
  };
  const handleWhatsAppShare = () => {
    const message = buildWhatsAppMessage(input.quote, approvalLink);
    window.open(getWhatsAppUrl(input.quote?.client_phone, message), '_blank');
    toast.success('WhatsApp aberto!');
  };
  const handleShareLink = async () => {
    if (approvalLink) {
      if (input.id) void registrarAcessoOrcamento(input.id, 'approval_link_shared');
      return input.copyToClipboard(approvalLink);
    }
    if (!input.id) return;
    const result = await input.generateApprovalLink(input.id);
    if (!result) return;
    setApprovalLink(result.link);
    void registrarAcessoOrcamento(input.id, 'approval_link_shared');
    await input.copyToClipboard(result.link);
  };
  return { approvalLink, handleGenerateApprovalLink, handleWhatsAppShare, handleShareLink };
}

interface SendQuoteToClientInput {
  quote: Quote | null;
  setQuote: Dispatch<SetStateAction<Quote | null>>;
  logQuoteHistory: HistoryLogger;
}

function useSendQuoteToClient(input: SendQuoteToClientInput) {
  const [isSyncing, setIsSyncing] = useState(false);
  const handleSendToClient = async () => {
    if (!input.quote) return;
    setIsSyncing(true);
    try {
      const { sendQuoteToClient } = await import('./QuoteBitrixSync');
      const result = await sendQuoteToClient({
        quote: input.quote,
        logQuoteHistory: input.logQuoteHistory,
      });
      if (result.success && result.updatedQuote) {
        input.setQuote((current) => (current ? { ...current, ...result.updatedQuote } : current));
      }
    } catch (error: unknown) {
      const description = error instanceof Error ? error.message : 'erro desconhecido';
      toast.error('Erro ao enviar', { description });
    } finally {
      setIsSyncing(false);
    }
  };
  return { isSyncing, handleSendToClient };
}

export function useQuoteViewData(id: string | undefined) {
  const { fetchQuote, logQuoteHistory, reorderQuote } = useQuotes();
  const approval = useQuoteApproval();
  const loaded = useLoadedQuote(id, fetchQuote);
  const proposalData = useProposalData(loaded.quote, loaded.clientCnpj);
  const pdf = usePdfDownload(loaded.quote, proposalData);
  const sharing = useApprovalShare({
    id,
    quote: loaded.quote,
    generateApprovalLink: approval.generateApprovalLink,
    copyToClipboard: approval.copyToClipboard,
  });
  const clientDelivery = useSendQuoteToClient({
    quote: loaded.quote,
    setQuote: loaded.setQuote,
    logQuoteHistory,
  });
  const crmSync = useQuoteCrmSync({
    quoteId: loaded.quote?.id,
    status: loaded.quote?.status,
    onSynced: () => {
      if (id) void fetchQuote(id).then(loaded.setQuote);
    },
  });
  const [showPresentation, setShowPresentation] = useState(false);
  return {
    ...loaded,
    ...pdf,
    ...sharing,
    ...clientDelivery,
    ...crmSync,
    showPresentation,
    setShowPresentation,
    proposalData,
    isGenerating: approval.isGenerating,
    fetchQuote,
    logQuoteHistory,
    reorderQuote,
  };
}
