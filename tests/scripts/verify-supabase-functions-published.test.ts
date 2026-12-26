import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  requiredFunctions,
  verifyPublishedFunctions,
} from '../../scripts/ci/verify-supabase-functions-published.mjs';

function listedAtVersion(version: number) {
  return requiredFunctions.map((slug) => ({ slug, version, status: 'ACTIVE' }));
}

describe('verifyPublishedFunctions', () => {
  it('aceita função inalterada quando o deploy informa que não havia mudanças', () => {
    expect(() => verifyPublishedFunctions(listedAtVersion(5), listedAtVersion(5))).not.toThrow();
  });

  it('aceita função recém-publicada com versão maior', () => {
    expect(() => verifyPublishedFunctions(listedAtVersion(5), listedAtVersion(6))).not.toThrow();
  });

  it('rejeita função ausente na lista atual', () => {
    const current = listedAtVersion(5).filter(
      ({ slug }) => slug !== 'sicoob-approval-reconciliation',
    );
    expect(() => verifyPublishedFunctions(listedAtVersion(5), current)).toThrow(
      /atual deve conter exatamente uma entrada para sicoob-approval-reconciliation/,
    );
  });

  it('rejeita versão atual inválida ou regressiva', () => {
    const invalidVersion = listedAtVersion(5);
    invalidVersion[0] = { ...invalidVersion[0], version: 'indisponível' as unknown as number };
    expect(() => verifyPublishedFunctions(listedAtVersion(5), invalidVersion)).toThrow(
      /expert-chat.*ausente\/inválida/,
    );

    expect(() => verifyPublishedFunctions(listedAtVersion(5), listedAtVersion(4))).toThrow(
      /expert-chat.*anterior: 5/,
    );
  });

  it('rejeita função inativa, status ausente ou duplicidade de slug', () => {
    const inactive = listedAtVersion(5);
    inactive[0] = { ...inactive[0], status: 'INACTIVE' };
    expect(() => verifyPublishedFunctions(listedAtVersion(5), inactive)).toThrow(
      /expert-chat.*INACTIVE/,
    );

    const missingStatus = listedAtVersion(5);
    delete (missingStatus[0] as { status?: string }).status;
    expect(() => verifyPublishedFunctions(listedAtVersion(5), missingStatus)).toThrow(
      /status atual ausente/,
    );

    const duplicated = [...listedAtVersion(5), listedAtVersion(5)[0]];
    expect(() => verifyPublishedFunctions(listedAtVersion(5), duplicated)).toThrow(
      /exatamente uma entrada.*expert-chat/,
    );
  });

  it('aceita somente números ou strings inteiras positivas sem coerção permissiva', () => {
    const invalid = listedAtVersion(5);
    invalid[0] = { ...invalid[0], version: true as unknown as number };
    expect(() => verifyPublishedFunctions(listedAtVersion(5), invalid)).toThrow(
      /versão atual ausente\/inválida/,
    );

    const textual = listedAtVersion(5);
    textual[0] = { ...textual[0], version: '5' as unknown as number };
    expect(() => verifyPublishedFunctions(listedAtVersion(5), textual)).not.toThrow();

    for (const version of ['05', '5.0', ' 5', '5 ', '1e1', '0', '-1']) {
      const malformed = listedAtVersion(5);
      malformed[0] = { ...malformed[0], version: version as unknown as number };
      expect(() => verifyPublishedFunctions(listedAtVersion(5), malformed)).toThrow(
        /versão atual ausente\/inválida/,
      );
    }
  });

  it('não lista função que o teto do plano impede de criar', () => {
    // `quote-price-attestation` saiu da allowlist em 19/11/2026: o projeto está
    // no teto de edge functions e `supabase functions deploy` responde
    // 402 entitlement_required / function.max_count ao tentar CRIÁ-la. Como ela
    // era o último item e o passo roda com `set -euo pipefail`, toda publicação
    // morria ali e o passo "Confirmar funções publicadas" nunca executava.
    // O atesto de preço é servido por `sicoob-kit-quote` desde a #364.
    expect(requiredFunctions).not.toContain('quote-price-attestation');
  });

  it('cobre as canônicas, as endurecidas, crm-db-bridge, os 6 workers de cron e o webhook', () => {
    // Eram 8 endurecidas; `quote-price-attestation` saiu (teto do plano, caso
    // acima), `crm-db-bridge` entrou e `send-transactional-email` foi incluída
    // em seguida — 16 - 1 = 15. Os 6 workers de pg_cron entraram depois: já
    // rodavam em produção sem passar pela verificação de publicação.
    // `webhook-inbound` fechou a lista: é o recebedor do webhook anunciado em
    // `WebhooksTab` e também rodava sem republicação verificada.
    // `send-notification` (DND/digest + Web Push) e `trends-insights` entraram
    // depois: rodavam em producao por deploy manual, fora da verificacao.
    // As 4 que aceitavam chamada anônima (auditoria de 28/11/2026) entraram
    // para que a autenticação no handler chegue ao ar.
    // `dispatch-notification-queue` é o 7º worker de pg_cron, agendado pela
    // migration 20261130210000 (ADM-27): sem allowlist, o job chamaria uma
    // função nunca publicada.
    // EDG-41 encadeada: +3 watchers de preço (20261201220000) e +2 rotinas
    // diárias que persistem resultado (20261201230000).
    // +10 edges de IA (PR #580): sem elas na allowlist, o endurecimento
    // contra injecao de prompt nao chega a producao.
    // +10 edges cuja correcao ja estava na `main` sem caminho de deploy:
    // CORS por requisicao (#596) e rate limit antes da auditoria (#595).
    // +2 que fecharam o furo medido em 07/12/2026: `ai-workflow-step` era a
    // unica invocada pelo produto e fora da allowlist (ADM-31) e `health-check`
    // estava publicada atras do repo (PLC-06).
    // +1 em 09/12/2026: `qa-block-monitor` (telemetria admin) tambem era
    // invocada pelo produto sem nenhum caminho de publicacao (EDG-55).
    // +1 em 13/12/2026: `inbound-webhook-processor` (EDG-17) e acionada a cada
    // 2 min pelo cron `inbound-webhook-processor`; fora da allowlist a funcao
    // nunca chegaria a producao e o job chamaria um endpoint inexistente.
    // +1 em 12/12/2026: `pre-login-ip-check` (DOC-05) coleta o IP real do
    // navegador antes do signInWithPassword para alimentar o
    // password_verification_hook — sem publicacao o login nunca chamaria a
    // função e o bloqueio por IP continuaria so pos-login.
    // -3 em 14/12/2026 (EDG-55): auditoria das 100 ACTIVE provou 3 fontes sem
    // chamador — `cleanup-notifications` (redundante com o job
    // cleanup-old-notifications), `quote-sync` (desativada no manifesto) e
    // `sicoob-artwork-register` (substituida por SIC-072/quarentena). As tres
    // viraram runtime "source-only": fonte preservada, fora da publicacao.
    // +1 em 15/12/2026 (ADM-03): `send-newsletter` e disparada pelo painel
    // `/admin/newsletter`; fora da allowlist uma correcao de envio nunca chegaria
    // ao ar. Entra com a publicacao aberta na fila de capacidade (EDG-55).
    // -3 em 21/12/2026 (PLC-42): o Bitrix24 saiu do runtime — `bitrix-sync`,
    // `sync-quote-bitrix` e `retry-quote-bitrix-sync` foram apagadas junto com o
    // espelho; o CRM nativo (`crm_deals` + RPC `sync_quote_to_crm`) faz o papel.
    // +2 em 24/12/2026 (EDG-26/EDG-34): `cleanup-notifications` despublicada mas
    // agendada no cron `23 3 * * 0` — o http_post recebia 404 toda semana em
    // silencio (o gate de cron 4c passou a acusar); `recheck-file-scans` roda a
    // cada 15 min pelo cron e sem allowlist nunca seria remedida nem republicada.
    expect(requiredFunctions).toHaveLength(102);
    for (const slug of [
      'bi-copilot',
      'comparison-ai-advisor',
      'get-app-logs',
      'get-visitor-info',
      'secure-upload',
      'auth-integrity-check',
      'crm-db-bridge',
      'send-transactional-email',
      'send-newsletter',
      'webhook-dispatcher',
      'connections-auto-test',
      'sicoob-approval-notifications',
      'process-batch-export',
      'send-scheduled-reports',
      'connections-health-check',
      'webhook-inbound',
      // `quote-sync` saiu da publicacao em 14/12/2026 (EDG-55): esta desativada
      // (QUOTE_SYNC_DISABLED) e virou runtime "source-only" no manifesto.
      'detect-new-device',
      'kit-ai-builder',
      'kit-identity-suggest',
      'comparison-price-watcher',
      'favorites-watcher',
      'collections-watcher',
      'quote-followup-reminders',
      'ownership-audit',
      'ai-recommendations',
      'analyze-logo-colors',
      'generate-ad-image',
      'generate-ad-prompt',
      'generate-mockup',
      'generate-product-seo',
      'magic-up-score',
      'market-intelligence-insights',
      'semantic-search',
      'voice-agent',
      'block-ip-temporarily',
      'force-global-logout',
      'mcp-keys-issue',
      'mcp-keys-revoke',
      'mcp-keys-rotate',
      'mcp-keys-update',
      'ownership-repair',
      'rls-matrix-export',
      'secrets-manager',
      'step-up-verify',
      'ai-workflow-step',
      'health-check',
    ]) {
      expect(requiredFunctions).toContain(slug);
    }
  });

  it('mantém a lista publicada no workflow em paridade com o verificador', () => {
    const workflow = readFileSync('.github/workflows/deploy-sicoob-functions.yml', 'utf8');
    const command = workflow.match(/for function_name in \\\n([\s\S]*?)\n\s*do/);
    expect(command, 'loop de funções do workflow').not.toBeNull();
    const workflowFunctions = command?.[1]
      .split('\n')
      .map((line) => line.replace(/\\\s*$/, '').trim())
      .filter(Boolean);
    expect(workflowFunctions).toEqual(requiredFunctions);
  });
});
