/**
 * EDG-12 — sync-quote-bitrix: regras puras (status elegível, responsável por vínculo,
 * assinatura HMAC) e contrato do handler (escopo do vendedor, limite, trilha, fila ausente).
 */
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  CRM_SYNC_ELIGIBLE_STATUSES,
  CRM_SYNC_RATE_LIMIT,
  isQuoteEligibleForCrmSync,
  normalizeSellerEmail,
  resolveSellerColor,
  resolveSellerId,
  signWebhookBody,
} from '../../supabase/functions/sync-quote-bitrix/sync-rules';
import { isQuoteEligibleForCrmSync as frontEligible } from '@/services/quoteCrmSync';

const handler = readFileSync('supabase/functions/sync-quote-bitrix/index.ts', 'utf8');

describe('status elegível', () => {
  it.each(['sent', 'viewed', 'approved', 'approved_singular'])('%s sincroniza', (status) => {
    expect(isQuoteEligibleForCrmSync(status)).toBe(true);
  });

  it.each(['draft', 'pending', 'pending_approval', 'rejected', 'expired', 'converted', '', null, undefined])(
    '%s não sincroniza',
    (status) => {
      expect(isQuoteEligibleForCrmSync(status as string | null | undefined)).toBe(false);
    },
  );

  it('o front espelha exatamente a lista do servidor', () => {
    for (const status of [...CRM_SYNC_ELIGIBLE_STATUSES, 'draft', 'pending_approval', 'converted']) {
      expect(frontEligible(status)).toBe(isQuoteEligibleForCrmSync(status));
    }
  });
});

describe('responsável no Bitrix por vínculo', () => {
  const rows = [
    { email: 'comercial01@promobrindes.com.br', bitrix_seller_id: 8, ativo: true },
    { email: 'novo@promobrindes.com.br', bitrix_seller_id: 20001, ativo: true },
    { email: 'inativo@promobrindes.com.br', bitrix_seller_id: 7, ativo: false },
    { email: 'quebrado@promobrindes.com.br', bitrix_seller_id: 0, ativo: true },
  ];

  it('vendedor novo cadastrado na tabela recebe o seller_id (era o bug do mapa fixo)', () => {
    expect(resolveSellerId(rows, 'novo@promobrindes.com.br')).toBe(20001);
  });

  it('ignora caixa e espaços do e-mail', () => {
    expect(resolveSellerId(rows, '  Comercial01@PromoBrindes.com.br ')).toBe(8);
    expect(normalizeSellerEmail('  A@B.com ')).toBe('a@b.com');
  });

  it('sem linha, inativo, ID inválido ou sem e-mail: sem seller_id', () => {
    expect(resolveSellerId(rows, 'outro@promobrindes.com.br')).toBeUndefined();
    expect(resolveSellerId(rows, 'inativo@promobrindes.com.br')).toBeUndefined();
    expect(resolveSellerId(rows, 'quebrado@promobrindes.com.br')).toBeUndefined();
    expect(resolveSellerId(rows, undefined)).toBeUndefined();
    expect(resolveSellerId([], 'novo@promobrindes.com.br')).toBeUndefined();
  });
});

describe('EDG-12 — cor por vendedor', () => {
  const rows = [
    { email: 'comercial01@promobrindes.com.br', bitrix_seller_id: 8, ativo: true, color_hex: '#1E90FF' },
    { email: 'sem-cor@promobrindes.com.br', bitrix_seller_id: 9, ativo: true, color_hex: null },
    { email: 'cor-invalida@promobrindes.com.br', bitrix_seller_id: 10, ativo: true, color_hex: 'azul' },
    { email: 'inativo@promobrindes.com.br', bitrix_seller_id: 11, ativo: false, color_hex: '#FF0000' },
  ];

  it('devolve a cor hex do vendedor ativo', () => {
    expect(resolveSellerColor(rows, 'comercial01@promobrindes.com.br')).toBe('#1E90FF');
  });

  it('sem cor, cor inválida, inativo ou sem e-mail: null', () => {
    expect(resolveSellerColor(rows, 'sem-cor@promobrindes.com.br')).toBeNull();
    expect(resolveSellerColor(rows, 'cor-invalida@promobrindes.com.br')).toBeNull();
    expect(resolveSellerColor(rows, 'inativo@promobrindes.com.br')).toBeNull();
    expect(resolveSellerColor(rows, undefined)).toBeNull();
    expect(resolveSellerColor([], 'comercial01@promobrindes.com.br')).toBeNull();
  });
});

describe('assinatura HMAC do POST ao n8n', () => {
  it('bate com HMAC-SHA256 de "timestamp.corpo" no formato sha256=<hex>', async () => {
    const body = JSON.stringify({ title: 'Orçamento', products: [{ offer_id: 1 }] });
    const esperado = createHmac('sha256', 'segredo-de-teste').update(`1765281600.${body}`).digest('hex');
    expect(await signWebhookBody('segredo-de-teste', '1765281600', body)).toBe(`sha256=${esperado}`);
  });

  it('muda com o corpo, com o timestamp e com o segredo', async () => {
    const base = await signWebhookBody('s', '1', 'a');
    expect(await signWebhookBody('s', '1', 'b')).not.toBe(base);
    expect(await signWebhookBody('s', '2', 'a')).not.toBe(base);
    expect(await signWebhookBody('t', '1', 'a')).not.toBe(base);
  });
});

describe('contrato do handler', () => {
  it('assina o POST só quando há segredo e avisa quando não há', () => {
    expect(handler).toContain('resolveCredential("N8N_QUOTE_WEBHOOK_SECRET")');
    expect(handler).toContain('requestHeaders["X-Signature"] = await signWebhookBody(');
    expect(handler).toContain('requestHeaders["X-Timestamp"]');
    expect(handler).toContain('webhook_unsigned_secret_missing');
  });

  it('a URL do n8n vem do resolvedor de credenciais e a falta dela vira 503 antes de tocar no CRM', () => {
    expect(handler).toContain('resolveCredential("N8N_QUOTE_WEBHOOK_URL")');
    expect(handler).not.toContain('Deno.env.get("N8N_QUOTE_WEBHOOK_URL")');
    const semUrl = handler.indexOf('"integration_not_configured");\n    }\n\n    const { data: limit');
    expect(semUrl).toBeGreaterThan(-1);
    expect(semUrl).toBeLessThan(handler.indexOf('await resolveBitrixTargets(quote, items)'));
  });

  it('agente só sincroniza o próprio orçamento (403) e o status é validado no servidor', () => {
    expect(handler).toContain('auth.role === "agente" && quote.seller_id !== auth.user.id');
    expect(handler).toContain('status: 403');
    expect(handler).toContain('isQuoteEligibleForCrmSync(quote.status)');
    expect(handler).toContain('"quote_status_not_eligible"');
  });

  it('limita tentativas por orçamento e responde 429', () => {
    expect(CRM_SYNC_RATE_LIMIT).toEqual({ maxRequests: 5, windowSeconds: 60 });
    expect(handler).toContain('"check_rate_limit"');
    expect(handler).toContain('`quote:${quote.id}`');
    expect(handler).toContain('"rate_limited"');
  });

  it('grava a trilha do orçamento com service_role: sucesso e falha, sem poluir com recusa por regra', () => {
    expect(handler).toContain('.from("quote_history").insert(');
    expect(handler).toContain('action: "crm_sync_success"');
    expect(handler).toContain('action: "crm_sync_error"');
    // 'sync_success' é do "Enviar ao cliente": o evento do CRM tem ação própria para o painel distinguir.
    expect(handler).not.toMatch(/action: "sync_(success|error)"/);
    expect(handler).toContain('"crm_rejected", "client_without_bitrix_id", "items_without_bitrix_id", "items_invalid"');
  });

  it('o painel de histórico mapeia ícone e cor das ações próprias do CRM', () => {
    const panel = readFileSync('src/components/quotes/QuoteHistoryPanel.tsx', 'utf8');
    for (const action of ['crm_sync_success', 'crm_sync_error']) {
      expect(panel.match(new RegExp(`^\\s+${action}:`, 'gm'))).toHaveLength(2); // ícone + cor
    }
  });

  it('o responsável vem do e-mail do DONO do orçamento, não de quem clicou (supervisor/dev)', () => {
    expect(handler).toContain('auth.admin.getUserById(quote.seller_id)');
    expect(handler).toContain('ownerData?.user?.email');
    expect(handler).not.toContain('auth.user.email');
  });

  it('mapa de vendedores ausente ou ilegível não aborta: sincroniza sem responsável com aviso', () => {
    expect(handler).toContain('log.warn("seller_map_read_failed"');
    expect(handler).not.toContain('throw sellerError');
    expect(handler).toContain('let sellerId: number | undefined;');
    expect(handler).toContain('if (sellerId) payload.seller_id = sellerId;');
  });

  it('devolve ao usuário só mensagem curada em PT-BR e nunca o texto do n8n', () => {
    expect(handler).toContain('O CRM recusou a sincronização. Tente novamente em instantes.');
    expect(handler).not.toMatch(/throw new Error\(errMsg\)/);
  });

  it('expõe a consulta de status sem tocar no CRM e sem fila nem cron', () => {
    expect(handler).toContain('z.literal("status")');
    expect(handler).toContain('enabled: !!url.value');
    expect(handler).not.toMatch(/pgmq|net\.http_post|cron\.schedule/);
  });
});
