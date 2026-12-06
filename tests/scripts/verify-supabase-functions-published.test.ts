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

  it('lista quote-price-attestation sem arriscar o teto do plano', () => {
    // A função ficou fora da allowlist em 19/11/2026 porque o projeto estava no
    // teto de edge functions e `supabase functions deploy` respondia
    // 402 function.max_count ao tentar CRIÁ-la — sendo o último item, toda
    // publicação morria ali. QA-40 mediu a Management API em 05/12/2026: são 98
    // publicadas (teto 100), então publicá-la é atualização, não criação. O
    // atesto de preço segue servido por `sicoob-kit-quote` (ROTA_ATESTADO ...);
    // a entrada aqui garante que a fonte não fica em versão desconhecida.
    expect(requiredFunctions).toContain('quote-price-attestation');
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
    // QA-40: +5 rotinas sem chamador que o repo mantém como 410 (o manifesto
    // as declarava `source-only` sem efeito nenhum) e +health-check (sonda de
    // liveness externa), todas sem caminho de publicação até aqui.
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
      'webhook-dispatcher',
      'connections-auto-test',
      'sicoob-approval-notifications',
      'process-batch-export',
      'send-scheduled-reports',
      'connections-health-check',
      'webhook-inbound',
      'quote-sync',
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
      'e2e-auth-test',
      'error-monitor',
      'qa-block-monitor',
      'sicoob-seed-debug',
      'quote-price-attestation',
      'health-check',
    ]) {
      expect(requiredFunctions).toContain(slug);
    }
  });

  it('o publicador do deploy usa a mesma lista do verificador', async () => {
    // QA-40: a lista fixa saiu do YAML. Era cópia manual — divergia em silêncio
    // e, com `set -euo pipefail`, um nome inexistente derrubava a publicação
    // inteira. O publicador importa `requiredFunctions` e o workflow só o chama.
    const workflow = readFileSync('.github/workflows/deploy-sicoob-functions.yml', 'utf8');
    expect(workflow).not.toMatch(/for function_name in/);
    expect(workflow).toContain('node scripts/deploy/publicar-funcoes.mjs');
    expect(workflow).toContain('node scripts/deploy/preflight-publicacao.mjs');
    const publicador = readFileSync('scripts/deploy/publicar-funcoes.mjs', 'utf8');
    expect(publicador).toContain(
      'import { requiredFunctions, verifyPublishedFunctions } from "../ci/verify-supabase-functions-published.mjs";',
    );
    expect(publicador).not.toMatch(/const requiredFunctions/);
  });
});
