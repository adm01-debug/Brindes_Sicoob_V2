/**
 * E650 - o PDF do orcamento tem que mostrar o mesmo subtotal, desconto e total
 * gravados em `quotes` (inclusive com `negotiation_markup_percent` no total).
 * O template Tailwind e o ProposalTotals nao podem recalcular: recebem os tres
 * numeros de buildProposalData/mapQuoteToProposalData.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { PropostaComercialTailwind } from '@/components/pdf/PropostaComercialTailwind';
import { QuoteTotalsSummary } from '@/components/quotes/QuoteTotalsSummary';
import { ProposalTotals } from '@/components/pdf/proposal/ProposalTotals';
import { ProposalHtmlTemplate, type ProposalTemplateData } from '@/components/pdf/ProposalHtmlTemplate';
import { mapQuoteToProposalData } from '@/utils/quote-data-mapper';
import { quoteTotalsFromDatabase } from '@/pages/quote-view/useQuoteViewData';
import type { Quote } from '@/types/quote';

const brl = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function orcamento(over: Partial<Quote> = {}): Quote {
  return {
    id: '11111111-1111-1111-1111-111111111111',
    quote_number: 'ORC-2027-0001',
    client_id: null,
    client_name: 'Cliente Ficticio',
    client_email: null,
    client_phone: null,
    client_company: 'Empresa Ficticia',
    seller_id: null,
    status: 'sent' as Quote['status'],
    subtotal: 1100,
    discount_percent: 10,
    discount_amount: 110,
    total: 990,
    valid_until: '2027-01-15T03:00:00.000Z',
    payment_terms: null,
    delivery_time: null,
    shipping_type: 'cif',
    shipping_cost: null,
    campaign_id: null,
    taxes_included: [],
    taxes_pending: [],
    tax_note: null,
    notes: null,
    internal_notes: null,
    client_response: null,
    client_response_at: null,
    client_response_notes: null,
    created_at: '2027-01-01T12:00:00.000Z',
    updated_at: '2027-01-01T12:00:00.000Z',
    sent_at: null,
    ...over,
    items: [{
      id: '22222222-2222-2222-2222-222222222222',
      quote_id: '11111111-1111-1111-1111-111111111111',
      product_id: null,
      product_name: 'Produto Ficticio',
      product_sku: 'SKU-1',
      product_image_url: null,
      quantity: 10,
      unit_price: 100,
      subtotal: null,
      color_name: null,
      color_hex: null,
      personalization_type: null,
      personalization_colors: null,
      personalization_price: null,
      personalization_notes: null,
      notes: null,
      display_order: null,
      sort_order: null,
      created_at: '2027-01-01T12:00:00.000Z',
      updated_at: '2027-01-01T12:00:00.000Z',
    }] as Quote['items'],
  } as Quote;
}

function dadosDoPdf(quote: Quote): ProposalTemplateData {
  const mapped = mapQuoteToProposalData(quote, undefined, { name: 'Vendedor Ficticio' });
  const totals = quoteTotalsFromDatabase(quote);
  const base = { quoteId: quote.id, quoteNumber: quote.quote_number, date: '01 de janeiro de 2027', validUntil: '15 de janeiro de 2027' };
  return { ...mapped, ...base, subtotal: totals.subtotal, discount: totals.discount || undefined, total: totals.total, client: { name: 'Empresa Ficticia' }, seller: { name: 'Vendedor Ficticio' }, items: [] };
}

describe('E650 - PDF igual ao banco', () => {
  it('caso normal: 10% markup e desconto -> subtotal 1100, desconto 110, total 990 nos dois templates', () => {
    // items: 10 x 100 = 1000; com markup 10% o banco grava subtotal 1100 e total 990.
    const quote = orcamento();
    expect(quoteTotalsFromDatabase(quote)).toEqual({ subtotal: 1100, discount: 110, total: 990 });
    const m = mapQuoteToProposalData(quote, undefined, { name: 'Vendedor' });
    expect(m.subtotal).toBe(quote.subtotal);
    expect(m.discount).toBe(quote.discount_amount);
    expect(m.total).toBe(quote.total);
    const d = dadosDoPdf(quote);
    const html = renderToStaticMarkup(<PropostaComercialTailwind data={d} />);
    expect(html).toContain(brl(1100));
    expect(html).toContain(brl(110));
    expect(html).toContain(brl(990));
    const legado = renderToStaticMarkup(<ProposalHtmlTemplate data={d} />);
    expect(legado).toContain(brl(1100));
    expect(legado).toContain(brl(110));
    expect(legado).toContain(brl(990));
  });

  it('sem markup: subtotal 1000, desconto 100, total 900 e igual ao banco', () => {
    const quote = orcamento({ subtotal: 1000, discount_percent: 10, discount_amount: 100, total: 900 });
    const m = mapQuoteToProposalData(quote, undefined, { name: 'Vendedor' });
    expect([m.subtotal, m.discount, m.total]).toEqual([1000, 100, 900]);
    const html = renderToStaticMarkup(<ProposalTotals data={dadosDoPdf(quote)} />);
    expect(html).toContain(brl(1000));
    expect(html).toContain(brl(100));
    expect(html).toContain(brl(900));
  });

  it('centavos: banco 1.10 itens de R$ 10,33 com markup -> PDF igual centavo a centavo', () => {
    // 7 x 13,45 = 94,15; markup 10% -> subtotal 103,57 (arredondado pelo banco); desconto 11,39; total 92,18
    const quote = orcamento({ subtotal: 103.57, discount_percent: 11, discount_amount: 11.39, total: 92.18 });
    const d = dadosDoPdf(quote);
    const html = renderToStaticMarkup(<PropostaComercialTailwind data={d} />);
    expect(html).toContain(brl(103.57));
    expect(html).toContain(brl(11.39));
    expect(html).toContain(brl(92.18));
  });

  it('vazio/legado: sem itens e sem desconto nao gera NaN nem valor inventado', () => {
    const quote = orcamento({ subtotal: null, discount_percent: null, discount_amount: null, total: null } as Partial<Quote>);
    const m = mapQuoteToProposalData(quote, undefined, undefined);
    expect(Number.isNaN(Number(m.subtotal))).toBe(false);
    expect(Number.isNaN(Number(m.total))).toBe(false);
    const d = dadosDoPdf(quote);
    d.items = [];
    const html = renderToStaticMarkup(<PropostaComercialTailwind data={d} />);
    expect(html).not.toContain('NaN');
  });

  it('erro: sem proposalData nao ha PDF para gerar (tela nao chama o gerador)', () => {
    const fonte = readFileSync(resolve(process.cwd(), 'src/pages/quote-view/useQuoteViewData.ts'), 'utf8');
    expect(fonte).toContain('if (!proposalData) return;');
  });

  it('repetido: gerar o mesmo PDF duas vezes da os mesmos tres valores', () => {
    const quote = orcamento();
    const a = renderToStaticMarkup(<PropostaComercialTailwind data={dadosDoPdf(quote)} />);
    const b = renderToStaticMarkup(<PropostaComercialTailwind data={dadosDoPdf(quote)} />);
    expect(a).toBe(b);
  });

  it('tela: o resumo de totais mostra os valores gravados, nao o recalculo com markup', () => {
    // 10 x 100 = 1000 recalculado; o banco gravou 1100 (markup 10%) e 990 final.
    const quote = orcamento();
    const html = renderToStaticMarkup(
      <QuoteTotalsSummary
        items={quote.items || []}
        discountPercent={quote.discount_percent}
        discountAmount={quote.discount_amount}
        shippingType={quote.shipping_type}
        shippingCost={quote.shipping_cost}
        totals={{ subtotal: quote.subtotal, discount: quote.discount_amount, total: quote.total }}
      />,
    );
    expect(html).toContain(brl(1100));
    expect(html).toContain(brl(110));
    expect(html).toContain(brl(990));
    expect(html).not.toContain(brl(1000));
    // sem os valores gravados (orcamento antigo), a tela volta a somar os itens.
    const semBanco = renderToStaticMarkup(
      <QuoteTotalsSummary items={quote.items || []} discountPercent={0} discountAmount={0} />,
    );
    expect(semBanco).toContain(brl(1000));
  });
});
