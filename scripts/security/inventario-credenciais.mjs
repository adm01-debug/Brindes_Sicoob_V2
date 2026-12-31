#!/usr/bin/env node
// PLA-T007 — inventario de credenciais e configuracao publica por ambiente e consumidor.
//
// Le apenas fonte versionada (workflows, edges, src, .env.*.example). Nunca abre
// .env.local nem qualquer arquivo de valor: o que este inventario garante e "quem
// consome o que", nao "quanto vale". Sem esse corte, rodar o script em uma maquina
// de desenvolvedor despejaria segredo real dentro de um arquivo versionado.
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const RAIZ = process.cwd();
const SAIDA = "docs/execucao/inventario-credenciais.json";
const CONFERIR = process.argv.includes("--conferir");

// Chave publica por desenho: vai no bundle e nao precisa de rotacao.
// O sufixo _KEY/_SECRET/_TOKEN/_PASSWORD nao decide sozinho — `sb_publishable_*`
// e `VITE_*` sao publicas mesmo com "KEY" no nome.
const PUBLICO_POR_PREFIXO = /^(VITE_|PUBLIC_APP_URL$)/;
const PUBLICO_POR_NOME = new Set([
  "APP_ORIGIN",
  "SUPABASE_URL",
  "CRM_SUPABASE_URL",
  "ZAPP_MENSAGENS_URL",
  "NOTIFICATION_FROM_EMAIL",
  "RP_ID",
  "RP_ORIGINS",
  "CRM_SUPABASE_ANON_KEY",
  "SUPABASE_ANON_KEY",
  "ALLOW_HTTP_FETCH",
  "LOG_CREDENTIAL_RESOLUTION",
  "LOG_CRM_BRIDGE_VERBOSE",
  "E2E_CLEANUP_ALLOWED_EMAILS",
  "E2E_CLEANUP_RATE_LIMIT_MAX",
  "E2E_CLEANUP_RATE_LIMIT_WINDOW_SECONDS",
]);
// Endereco, flag e identificador publico do projeto nunca sao segredo, mesmo com
// "KEY" no nome: E2E_SUPABASE_PUBLISHABLE_KEY e a sb_publishable_* que vai no bundle.
const CONFIGURACAO_POR_NOME = new Set([
  "DEV",
  "PROD",
  "MODE",
  "GITHUB_FIX_REPO",
  "SICOOB_MALWARE_SCANNER_URL",
  "VAPID_SUBJECT",
]);
const CONFIGURACAO_POR_PADRAO = /(_EMAIL[A-Z0-9_]*|_RECIPIENTS|_PROJECT_ID|_PUBLISHABLE_KEY|_URL)$/;

// VAPID_PUBLIC_KEY e a chave publica do Web Push: o navegador precisa dela e ela
// e publica por desenho. So a privada e segredo.
const PUBLICO_POR_NOME_EXTRA = new Set(["VAPID_PUBLIC_KEY"]);
const SEGREDO_POR_NOME = new Set(["VAPID_PRIVATE_KEY", "GITHUB_PAT"]);

// Calendario de rotacao. A periodicidade e decisao de risco, documentada aqui e
// provada pelo teste tests/scripts/inventario-credenciais.test.ts: nenhuma chave
// que sai do repositorio pode ficar sem prazo.
const ROTACAO_DIAS = [
  [/(SERVICE_ROLE|SERVICE_KEY|INTERNAL_FUNCTION_SECRET|WORKER_SECRET|MIGRATE|DB_URL|ACCESS_TOKEN)/, 90],
  [/(API_KEY|ACCESS_TOKEN)$/, 180],
  [/SECRET$/, 180],
  [/_JWT$/, 30],
  [/PASSWORD$/, 30],
  [/_TOKEN$/, 90],
  [/PRIVATE_KEY$/, 180],
  [/_PAT$/, 90],
  // Segredos resgatados das funcoes mcp-server e dispatch-notification-queue.
  // GITHUB_REPO guarda token de escrita no repositorio; os dois da Twilio dão
  // acesso a envio de SMS e cobranca na conta.
  [/^GITHUB_REPO$/, 90],
  [/^TWILIO_ACCOUNT_SID$/, 180],
  [/^TWILIO_SMS_FROM$/, 180],
];

function diasDeRotacao(nome) {
  for (const [padrao, dias] of ROTACAO_DIAS) if (padrao.test(nome)) return dias;
  return null;
}

function classificar(nome) {
  if (SEGREDO_POR_NOME.has(nome)) return "segredo";
  if (CONFIGURACAO_POR_NOME.has(nome) || CONFIGURACAO_POR_PADRAO.test(nome)) return "configuracao";
  if (PUBLICO_POR_PREFIXO.test(nome) || PUBLICO_POR_NOME.has(nome) || PUBLICO_POR_NOME_EXTRA.has(nome)) return "publico";
  return "segredo";
}

function listarArquivos(dir, filtro, acc = []) {
  let entradas;
  try {
    entradas = readdirSync(dir);
  } catch {
    return acc;
  }
  for (const nome of entradas) {
    if (nome === "node_modules" || nome === "_shared") continue;
    const caminho = join(dir, nome);
    const st = statSync(caminho);
    if (st.isDirectory()) listarArquivos(caminho, filtro, acc);
    else if (filtro(caminho)) acc.push(caminho);
  }
  return acc;
}

const rel = (p) => relative(RAIZ, p).split(sep).join("/");
const ler = (p) => readFileSync(p, "utf8");

function dasEdges() {
  const mapa = new Map();
  const arquivos = listarArquivos(join(RAIZ, "supabase/functions"), (p) => p.endsWith(".ts") || p.endsWith(".tsx"));
  const padrao = /Deno\.env\.get\(\s*["']([A-Z0-9_]+)["']\s*\)/g;
  for (const arquivo of arquivos) {
    const texto = ler(arquivo);
    for (const achado of texto.matchAll(padrao)) {
      const nome = achado[1];
      const edge = rel(arquivo).split("/")[2];
      if (!mapa.has(nome)) mapa.set(nome, { consumidores: new Set(), ambiente: "supabase_edge" });
      mapa.get(nome).consumidores.add(`supabase/functions/${edge}`);
    }
  }
  return mapa;
}

function dosWorkflows() {
  const mapa = new Map();
  const dir = join(RAIZ, ".github/workflows");
  for (const arquivo of listarArquivos(dir, (p) => p.endsWith(".yml") || p.endsWith(".yaml"))) {
    const texto = ler(arquivo);
    for (const achado of texto.matchAll(/secrets\.([A-Z0-9_]+)/g)) {
      const nome = achado[1];
      if (!mapa.has(nome)) mapa.set(nome, { consumidores: new Set(), ambiente: "github_actions" });
      mapa.get(nome).consumidores.add(rel(arquivo));
    }
  }
  return mapa;
}

function doCliente() {
  const mapa = new Map();
  const arquivos = listarArquivos(join(RAIZ, "src"), (p) => p.endsWith(".ts") || p.endsWith(".tsx"));
  const padrao = /import\.meta\.env\.([A-Z0-9_]+)/g;
  for (const arquivo of arquivos) {
    for (const achado of ler(arquivo).matchAll(padrao)) {
      const nome = achado[1];
      if (!mapa.has(nome)) mapa.set(nome, { consumidores: new Set(), ambiente: "bundle_cliente" });
      mapa.get(nome).consumidores.add(rel(arquivo));
    }
  }
  return mapa;
}

/** Variaveis declaradas em `.env*.example` — a lista que alguem precisa preencher. */
function declaradasNosExemplos() {
  const nomes = new Set();
  let entradas = [];
  try {
    entradas = readdirSync(RAIZ).filter((n) => /^\.env.*\.example$/.test(n));
  } catch {
    return nomes;
  }
  for (const nome of entradas) {
    for (const linha of ler(join(RAIZ, nome)).split("\n")) {
      const m = /^\s*([A-Z0-9_]+)\s*=/.exec(linha);
      if (m) nomes.add(m[1]);
    }
  }
  return nomes;
}

function montar() {
  const fontes = [dosWorkflows(), dasEdges(), doCliente()];
  const nomes = new Set(fontes.flatMap((m) => [...m.keys()]));
  const exemplos = declaradasNosExemplos();

  const variaveis = [...nomes].sort().map((nome) => {
    const consumidores = new Set();
    const ambientes = new Set();
    for (const mapa of fontes) {
      const dado = mapa.get(nome);
      if (!dado) continue;
      ambientes.add(dado.ambiente);
      for (const c of dado.consumidores) consumidores.add(c);
    }
    const classe = classificar(nome);
    return {
      nome,
      classe,
      ambientes: [...ambientes].sort(),
      consumidores: [...consumidores].sort(),
      declarada_em_exemplo: exemplos.has(nome),
      rotacao_dias: classe === "segredo" ? diasDeRotacao(nome) : null,
    };
  });

  const semRotacao = variaveis.filter((v) => v.classe === "segredo" && v.rotacao_dias === null).map((v) => v.nome);
  const semExemplo = variaveis
    .filter((v) => v.classe === "publico" && !v.declarada_em_exemplo && v.ambientes.includes("bundle_cliente"))
    .map((v) => v.nome);

  return {
    versao_do_inventario: 1,
    aviso: "GERADO AUTOMATICAMENTE por scripts/security/inventario-credenciais.mjs — nao editar a mao.",
    fonte: "Apenas fonte versionada (workflows, supabase/functions, src, .env*.example). Nenhum valor lido.",
    resumo: {
      total: variaveis.length,
      segredos: variaveis.filter((v) => v.classe === "segredo").length,
      publicas: variaveis.filter((v) => v.classe === "publico").length,
      configuracoes: variaveis.filter((v) => v.classe === "configuracao").length,
    },
    pendencias: {
      segredo_sem_prazo_de_rotacao: semRotacao,
      publica_do_bundle_sem_exemplo: semExemplo,
    },
    variaveis,
    regra: [
      "`classe: segredo` exige prazo de rotacao; `npm run security:credenciais:conferir` sai com 1 se faltar.",
      "`classe: publico` vai para o bundle (VITE_*, URL, anon key publica). Nao e segredo e nao precisa de rotacao.",
      "`classe: configuracao` e endereco, e-mail ou flag — sem valor sensivel.",
    ],
  };
}

const inventario = montar();
const conteudo = JSON.stringify(inventario, null, 2) + "\n";

if (CONFERIR) {
  let atual;
  try {
    atual = ler(join(RAIZ, SAIDA));
  } catch {
    console.error(`ERRO: ${SAIDA} nao existe. Rode: npm run security:credenciais`);
    process.exit(1);
  }
  const pendencias = inventario.pendencias.segredo_sem_prazo_de_rotacao;
  if (pendencias.length > 0) {
    console.error("ERRO: segredo sem prazo de rotacao: " + pendencias.join(", "));
    process.exit(1);
  }
  if (atual !== conteudo) {
    console.error(`ERRO: ${SAIDA} esta desatualizado. Rode: npm run security:credenciais`);
    process.exit(1);
  }
  console.log(`Inventario conferido: ${inventario.resumo.total} variaveis, ${inventario.resumo.segredos} segredos, todos com prazo.`);
  process.exit(0);
}

writeFileSync(join(RAIZ, SAIDA), conteudo);
const p = inventario.pendencias;
console.log(`Inventario gravado em ${SAIDA}`);
console.log(`  ${inventario.resumo.total} variaveis: ${inventario.resumo.segredos} segredos, ${inventario.resumo.publicas} publicas, ${inventario.resumo.configuracoes} configuracoes`);
if (p.segredo_sem_prazo_de_rotacao.length) console.log(`  ATENCAO sem prazo de rotacao: ${p.segredo_sem_prazo_de_rotacao.join(", ")}`);
if (p.publica_do_bundle_sem_exemplo.length) console.log(`  ATENCAO publica sem exemplo: ${p.publica_do_bundle_sem_exemplo.join(", ")}`);
