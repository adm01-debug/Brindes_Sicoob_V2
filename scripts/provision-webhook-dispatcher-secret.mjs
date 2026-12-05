#!/usr/bin/env node
/**
 * EDG-15 — põe o mesmo segredo do Vault (`webhook_dispatcher_secret`) no secret
 * de Edge `WEBHOOK_DISPATCHER_SECRET`.
 *
 * O gatilho `dispatch_quote_webhook_event` envia o segredo do Vault no cabeçalho
 * `x-sicoob-internal-secret`; o `webhook-dispatcher` compara esse cabeçalho com
 * o secret de Edge (`_shared/internal-service-auth.ts:34`). Se os dois valores
 * divergirem, todo disparo recebe 401 e nada chega em n8n/ERP/Slack.
 *
 * Pré-requisito: a migration `20261205100000_provision_webhook_dispatcher_secret.sql`
 * aplicada (cria o item no Vault).
 *
 * Uso:
 *   node scripts/provision-webhook-dispatcher-secret.mjs --ler
 *   node scripts/provision-webhook-dispatcher-secret.mjs --definir-secret-edge
 *
 * Requer SUPABASE_ACCESS_TOKEN (management) e SUPABASE_PROJECT_REF.
 * Nunca imprime o valor do segredo.
 */
import { execFileSync } from "node:child_process";

const PROJECT_REF = process.env.SUPABASE_PROJECT_REF;
const TOKEN = process.env.SUPABASE_ACCESS_TOKEN;

function falhar(msg) {
  console.error(`[edg15] ${msg}`);
  process.exit(1);
}

if (!PROJECT_REF) falhar("defina SUPABASE_PROJECT_REF");
if (!TOKEN) falhar("defina SUPABASE_ACCESS_TOKEN");

function consultarSql(query) {
  const corpo = JSON.stringify({ query });
  const resposta = execFileSync(
    "curl",
    [
      "-sS",
      "-X", "POST",
      `https://api.supabase.com/v1/projects/${PROJECT_REF}/database/query`,
      "-H", `Authorization: Bearer ${TOKEN}`,
      "-H", "Content-Type: application/json",
      "--data-binary", "@-",
    ],
    { input: corpo, encoding: "utf8" },
  );
  let dados;
  try {
    dados = JSON.parse(resposta);
  } catch {
    falhar(`resposta inesperada da API: ${resposta.slice(0, 200)}`);
  }
  if (dados && !Array.isArray(dados) && dados.message) falhar(dados.message);
  return dados;
}

function lerDoVault() {
  const linhas = consultarSql(
    "select decrypted_secret as valor from vault.decrypted_secrets " +
      "where name = 'webhook_dispatcher_secret' order by updated_at desc limit 1;",
  );
  const valor = Array.isArray(linhas) && linhas[0] ? linhas[0].valor : null;
  if (!valor) {
    falhar(
      "webhook_dispatcher_secret ausente no Vault. Aplique a migration " +
        "20261205100000_provision_webhook_dispatcher_secret.sql primeiro.",
    );
  }
  if (valor.length < 32 || valor.length > 512) {
    falhar(`segredo com ${valor.length} caracteres; o esperado é 32-512.`);
  }
  return valor;
}

function definirSecretEdge(valor) {
  const corpo = JSON.stringify([{ name: "WEBHOOK_DISPATCHER_SECRET", value: valor }]);
  const resposta = execFileSync(
    "curl",
    [
      "-sS",
      "-X", "POST",
      `https://api.supabase.com/v1/projects/${PROJECT_REF}/secrets`,
      "-H", `Authorization: Bearer ${TOKEN}`,
      "-H", "Content-Type: application/json",
      "--data-binary", "@-",
    ],
    { input: corpo, encoding: "utf8" },
  );
  const dados = JSON.parse(resposta || "[]");
  if (dados && !Array.isArray(dados) && dados.message) falhar(dados.message);
  console.log("[edg15] WEBHOOK_DISPATCHER_SECRET gravado na Edge.");
}

const valor = lerDoVault();
console.log(`[edg15] segredo no Vault: ${valor.length} caracteres`);

if (process.argv.includes("--definir-secret-edge")) {
  definirSecretEdge(valor);
} else {
  console.log("[edg15] nada alterado. Use --definir-secret-edge para copiar para a Edge.");
}
