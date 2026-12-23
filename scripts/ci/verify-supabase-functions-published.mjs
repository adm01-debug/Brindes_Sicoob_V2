import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export const requiredFunctions = [
  'expert-chat',
  'send-transactional-email',
  'external-db-bridge',
  'sicoob-approval-reconciliation',
  'sicoob-document-ingest',
  'sicoob-kit-quote',
  'sicoob-reorder',
  'bi-copilot',
  'comparison-ai-advisor',
  'get-app-logs',
  'get-visitor-info',
  'secure-upload',
  'auth-integrity-check',
  'crm-db-bridge',
  // Trabalhadores chamados por pg_cron (migrations 20260429163414,
  // 20260922225500, 20260923111000, 20260923140000, 20261122180000): estão no
  // ar, mas fora da allowlist não seriam remedidos nem republicados.
  'webhook-dispatcher',
  'connections-auto-test',
  'sicoob-approval-notifications',
  'process-batch-export',
  'send-scheduled-reports',
  'connections-health-check',
  // Recebe webhook externo: fora da allowlist nunca seria republicado nem
  // remedido, e a URL anunciada em `WebhooksTab` ficaria sem verificacao.
  'webhook-inbound',
  // EDG-17: cron `inbound-webhook-processor` (2 em 2 min) consome
  // `inbound_webhook_events` e entrega ao `webhook-dispatcher`.
  'inbound-webhook-processor',
  // EDG-26: a migration 20261218240000_var102 agendou `process-queue` (*/5 min)
  // e `cleanup-notifications` (dom 03:23) via `dispatch_internal_edge`, mas
  // `cleanup-notifications` ficou fora da allowlist e marcada "source-only" no
  // manifesto: o cron batia em 404 toda semana. As duas agora tem cron real.
  'process-queue',
  'cleanup-notifications',
  // Emissores de notificacao: `send-notification` respeita
  // `notification_preferences` (DND/digest) e entrega Web Push; `trends-insights`
  // alimenta o card de tendencias. Sem allowlist, um redeploy nao os cobriria.
  'send-notification',
  'trends-insights',
  // ADM-03: o painel `/admin/newsletter` dispara a campanha por esta função.
  // Fora da allowlist, uma correção de envio nunca chegaria ao ar.
  'send-newsletter',
  // Publicadas com verify_jwt=false e sem autenticação no handler até 28/11/2026
  // (auditoria, dimensão 3): sem caminho oficial, a correção não chegava ao ar.
  'detect-new-device',
  'kit-ai-builder',
  'kit-identity-suggest',
  'webauthn',
  // As 10 edges de IA que a PR #580 endureceu contra injecao de prompt e que NAO
  // tinham caminho de publicacao: o fix chegou a 6 de 16. Sem entrar aqui,
  // correcao nelas fica no repositorio para sempre.
  // NAO afirmo que servem codigo vulneravel hoje, e a versao anterior deste
  // comentario afirmava: nao tenho como medir. O endpoint de versao da
  // Management API responde `does not have the necessary privileges` para o
  // token desta sessao, e a `verify-email` provou que funcao FORA da allowlist
  // pode perfeitamente estar atualizada (invocada em 02/12 responde o 410 novo).
  // O que esta allowlist corrige e a INCERTEZA: estar fora dela nao significa
  // "servindo versao velha", significa "sem garantia de qual versao serve".
  // Todas JA estao publicadas, logo o deploy as ATUALIZA em vez de criar e nao
  // bate no teto do plano (402 entitlement_required, que derrubou o deploy de
  // 01/12).
  'ai-recommendations',
  'analyze-logo-colors',
  'generate-ad-image',
  'generate-ad-prompt',
  'generate-mockup',
  'generate-product-seo',
  'magic-up-score',
  'magic-up-public-share',
  'market-intelligence-insights',
  'semantic-search',
  'voice-agent',
  // Trabalhador de pg_cron criado pela migration 20261130210000: despacha o que
  // o Não Perturbe e o resumo diário deixavam parado. Fora da allowlist, o job
  // chamaria uma função nunca publicada.
  'dispatch-notification-queue',
  // EDG-41: os tres watchers de queda de preco. Estavam publicados e parados
  // (nenhum job de pg_cron os chamava) e o codigo que le o catalogo externo so
  // chega ao ar por aqui; sem allowlist o cron novo bateria na versao antiga,
  // que consulta uma tabela `products` local inexistente.
  'comparison-price-watcher',
  'favorites-watcher',
  'collections-watcher',
  // EDG-41: as duas rotinas diarias que persistem resultado e passaram a ter
  // job de pg_cron (migration 20261201230000). Fora da allowlist, correcao
  // nelas nunca chegaria ao ar e o cron seguiria chamando a versao publicada.
  'quote-followup-reminders',
  'seasonal-peak-reminders',
  'ownership-audit',
  // Correcoes ja mescladas na `main` que nao chegavam ao ar por falta de
  // allowlist: CORS por requisicao (PR #596, 9 destas 10) e rate limit antes da
  // escrita de auditoria (PR #595, `secrets-manager` e as 3 `mcp-keys-*`). Todas
  // respondem 200 ao ping em producao hoje, logo entrar aqui e atualizacao de
  // versao, nao slot novo.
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
  'admin-audit-hook',
  // QA-62: monitor de erros agendado por cron; sem allowlist o deploy
  // automatizado nunca o publica e o job falhava em silencio.
  'error-monitor',
  // EDG-55: invocada por `useQaBlockMonitor.ts` na telemetria admin e sem
  // caminho de publicacao nenhum ate 09/12/2026 (medido por
  // check:edge-allowlist:listar) — nunca chegava a producao.
  'qa-block-monitor',
  'bi-share-dossier',
  'categories-api',
  'cnpj-lookup',
  'collections-public-react',
  'commemorative-dates',
  'comparisons-public-react',
  'connection-tester',
  'connections-hub-audit',
  'dropbox-list',
  'elevenlabs-scribe-token',
  'elevenlabs-tts',
  'external-connections-sync',
  'external-db-inspect',
  'favorites-public-react',
  'full-op-diagnostics',
  'github-credentials-test',
  'github-fix-config',
  'image-proxy',
  'kit-public-view',
  'log-login-attempt',
  'manage-users',
  'materials-api',
  'mcp-server',
  'migration-health-check',
  'monthly-health-report',
  'pre-login-ip-check',
  'process-queue',
  'process-scheduled-reports',
  'quote-approval',
  'rate-limit-check',
  'rls-audit',
  'rls-integration-tests',
  'send-digest',
  'sicoob-seed',
  'sicoob-seed-qa',
  'system-healthcheck',
  'validate-access',
  'visual-search',
  // ADM-31: o canvas "Workflows IA" executa cada etapa pela edge
  // `ai-workflow-step` (src/services/AiWorkflowRunner.ts:67). Era a única
  // função invocada pelo produto e fora da allowlist — correção nela ficava no
  // repositório para sempre e o botão "Ativar" rodava a versão antiga.
  'ai-workflow-step',
  // PLC-06: o drift de 03/12/2026 mediu `health-check` publicado ATRÁS do repo
  // (sem `createLivenessResponse`/`guardPublicEndpoint`). Sem allowlist a
  // sonda de liveness nunca seria republicada.
  'health-check',
];

function getFunctions(payload, label) {
  const functions = Array.isArray(payload) ? payload : payload?.functions;
  if (!Array.isArray(functions)) {
    throw new Error(`Resposta ${label} não contém uma lista de funções.`);
  }
  return functions;
}

function getFunction(functions, slug, label, { optional = false } = {}) {
  const matches = functions.filter((fn) => fn?.slug === slug);
  if (matches.length === 0 && optional) return null;
  if (matches.length !== 1) {
    throw new Error(
      `Resposta ${label} deve conter exatamente uma entrada para ${slug}; encontradas: ${matches.length}.`,
    );
  }
  return matches[0];
}

function getVersion(fn) {
  const rawVersion = fn?.version;
  if (
    typeof rawVersion !== 'number' &&
    !(typeof rawVersion === 'string' && /^[1-9]\d*$/.test(rawVersion))
  ) {
    return null;
  }
  const version = Number(rawVersion);
  return Number.isSafeInteger(version) && version > 0 ? version : null;
}

export function verifyPublishedFunctions(beforePayload, afterPayload) {
  const before = getFunctions(beforePayload, 'anterior');
  const after = getFunctions(afterPayload, 'atual');

  for (const slug of requiredFunctions) {
    const previous = getFunction(before, slug, 'anterior', { optional: true });
    const previousVersion = previous ? getVersion(previous) : 0;
    if (previous && previousVersion === null) {
      throw new Error(`Versão anterior inválida para ${slug}; não é seguro comparar a publicação.`);
    }

    const current = getFunction(after, slug, 'atual');
    const currentVersion = getVersion(current);
    if (current.status !== 'ACTIVE') {
      throw new Error(
        `Publicação não confirmada para ${slug}: status atual ${current.status ?? 'ausente'}, esperado ACTIVE.`,
      );
    }
    if (currentVersion === null || currentVersion < previousVersion) {
      throw new Error(
        `Publicação não confirmada para ${slug}: versão atual ${currentVersion ?? 'ausente/inválida'} (anterior: ${previousVersion}).`,
      );
    }
  }
}

async function main() {
  const [beforePath, afterPath] = process.argv.slice(2);
  if (!beforePath || !afterPath) {
    throw new Error('Uso: node verify-supabase-functions-published.mjs <antes.json> <depois.json>');
  }
  const beforePayload = JSON.parse(await readFile(beforePath, 'utf8'));
  const afterPayload = JSON.parse(await readFile(afterPath, 'utf8'));
  verifyPublishedFunctions(beforePayload, afterPayload);
  console.log(
    `✅ ${requiredFunctions.length} funções listadas como ACTIVE, com versões válidas e sem regressão. ` +
      'A listagem confirma metadados, não o hash do bundle servido.',
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(`::error title=Publicação não confirmada::${error.message}`);
    const isUsageError = error.message.startsWith('Uso:');
    process.exitCode = isUsageError ? 2 : 1;
  });
}
