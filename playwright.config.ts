/**
 * E2E Test Configuration — Playwright
 *
 * Estrutura:
 *  - project "setup": roda e2e/fixtures/auth.setup.ts UMA VEZ e gera storageState.json
 *  - project "chromium-public": specs sem auth (login, públicos)
 *  - project "chromium-authed": specs autenticados (depende de setup)
 *
 * Hardening anti-flake:
 *  - headless POR PADRÃO (sobrescrevível por --headed ou E2E_HEADLESS=false)
 *  - retries controlados: CI=2, local=1 (override por E2E_RETRIES=N)
 *  - expect.timeout elevado (15s) para reduzir polls inflados nos specs
 *  - reducedMotion: "reduce" para neutralizar animações (Radix/framer-motion)
 *  - testIdAttribute padronizado em "data-testid"
 *
 * Comandos:
 *   npm run test:e2e          # headless (default)
 *   npm run test:e2e:ui       # modo visual
 *   npm run test:e2e:headed   # browser visível
 *   npm run test:e2e:debug    # com inspector
 *   npm run test:e2e:report   # abre o relatório HTML
 *
 * Envs:
 *   E2E_BASE_URL    URL do servidor já rodando (pula webServer)
 *   E2E_PORT        porta do servidor local gerenciado (default 8080)
 *   E2E_HEADLESS    "false" para forçar headed; default true
 *   E2E_RETRIES     número absoluto de retries (sobrescreve CI/local)
 */
import { defineConfig, devices } from "@playwright/test";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const STORAGE_STATE = path.resolve(__dirname, "e2e/.auth/storageState.json");
const ADMIN_STORAGE_STATE = path.resolve(__dirname, "e2e/.auth/adminStorageState.json");
const DEV_STORAGE_STATE = path.resolve(__dirname, "e2e/.auth/devStorageState.json");
const MANAGER_STORAGE_STATE = path.resolve(__dirname, "e2e/.auth/managerStorageState.json");
const ARTIFACTS_DIR = path.resolve(__dirname, "e2e-artifacts");
const LOCAL_PORT = Math.max(1, Number.parseInt(process.env.E2E_PORT ?? "8080", 10) || 8080);
const LOCAL_URL = `http://127.0.0.1:${LOCAL_PORT}`;

const HEADLESS = process.env.E2E_HEADLESS
  ? process.env.E2E_HEADLESS.toLowerCase() !== "false"
  : true;

const RETRIES = process.env.E2E_RETRIES
  ? Math.max(0, Number.parseInt(process.env.E2E_RETRIES, 10) || 0)
  : process.env.CI
    ? 2
    : 1;

const HAS_E2E_USER = Boolean(process.env.E2E_USER_EMAIL && process.env.E2E_USER_PASSWORD);
const HAS_E2E_DEV = Boolean(
  process.env.E2E_DEV_EMAIL &&
    process.env.E2E_DEV_PASSWORD &&
    process.env.E2E_DEV_TOTP_SECRET,
);
const HAS_E2E_MANAGER = Boolean(
  process.env.E2E_MANAGER_EMAIL && process.env.E2E_MANAGER_PASSWORD,
);
const HAS_E2E_ADMIN = Boolean(
  process.env.E2E_ADMIN_EMAIL &&
    process.env.E2E_ADMIN_PASSWORD &&
    process.env.E2E_ADMIN_TOTP_SECRET,
);
const AUTHENTICATED_FLOW_IGNORE = HAS_E2E_USER
  ? [/flows\/20-all-features-smoke\.spec\.ts/]
  : [/flows\//];
const AUTHENTICATED_ROUTE_IGNORE = HAS_E2E_USER ? [] : [/./];
const DEV_INTEGRATION_IGNORE = HAS_E2E_DEV ? [] : [/./];
const MANAGER_INTEGRATION_IGNORE = HAS_E2E_MANAGER ? [] : [/./];
const ADMIN_INTEGRATION_IGNORE = HAS_E2E_ADMIN ? [] : [/./];
const DEV_INTEGRATION_SPECS = [
  /admin-conexoes-credentials-active-products\.spec\.ts/,
  /admin-conexoes-zone-collapse\.spec\.ts/,
  // PWA exige build/preview (service worker nao existe no dev server): roda em
  // `playwright.pwa.config.ts`. No dev server o spec falhava por desenho.
  /pwa-resilience\.spec\.ts/,
];
const MANAGER_INTEGRATION_SPECS = [/editor-permissions\.spec\.ts/];
const ADMIN_INTEGRATION_SPECS = [/admin-verbas-audit\.spec\.ts/];
const INTEGRATION_SPECS = [
  /audit-validation\.spec\.ts/,
  /critical-flows\/.*\.spec\.ts/,
  /discount-approval\.spec\.ts/,
  /matrix-automated\.spec\.ts/,
  /mockup-generate\.spec\.ts/,
  /onboarding-tour\.spec\.ts/,
  /order-status-rbac\.spec\.ts/,
  /rbac-navigation\.spec\.ts/,
  /search-stability\.spec\.ts/,
];

// O argumento abaixo pertence ao Chromium. Mantê-lo no `use` global fazia o
// projeto mobile (WebKit/iPhone) abortar antes de abrir qualquer rota.
const CHROMIUM_DESKTOP = {
  ...devices["Desktop Chrome"],
  // O Chromium headless anuncia `HeadlessChrome`, bloqueado corretamente pela
  // proteção anti-bot das Edge Functions. A suíte representa um comprador
  // humano e precisa usar o mesmo User-Agent do Chrome desktop real.
  userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  launchOptions: {
    args: ["--disable-blink-features=AutomationControlled"],
  },
};

export default defineConfig({
  testDir: "./e2e",
  globalSetup: path.resolve(__dirname, "e2e/global-setup.ts"),
  globalTeardown: path.resolve(__dirname, "e2e/global-teardown.ts"),
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: RETRIES,
  workers: process.env.CI ? 1 : undefined,
  timeout: 45_000,
  expect: { timeout: 15_000 },
  outputDir: ARTIFACTS_DIR,
  // JSON reporter sempre emitido para alimentar `scripts/e2e-feature-summary.mjs`
  // (overhead desprezível). HTML aberto on-demand via `npm run test:e2e:report`.
  reporter: process.env.CI
    ? [
        ["list"],
        ["html", { outputFolder: "playwright-report", open: "never" }],
        ["json", { outputFile: "playwright-report/results.json" }],
        ["junit", { outputFile: "playwright-report/results.xml" }],
      ]
    : [
        ["list"],
        ["html", { outputFolder: "playwright-report", open: "never" }],
        ["json", { outputFile: "playwright-report/results.json" }],
      ],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? LOCAL_URL,
    headless: HEADLESS,
    testIdAttribute: "data-testid",
    // Evita gravar centenas de MB nos casos aprovados. Em caso de falha, a
    // primeira repetição ainda registra vídeo e trace, enquanto a captura de
    // tela é produzida imediatamente pela tentativa que falhou.
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "on-first-retry",
    actionTimeout: 10_000,
    navigationTimeout: 20_000,
    reducedMotion: "reduce",
  },
  // ───────────────────────────────────────────────────────────
  // ISOLAMENTO @smoke (defesa em profundidade)
  //
  // Apenas o project `chromium-smoke` executa testes marcados `@smoke`.
  // Demais projects aplicam `grepInvert: /@smoke/` para ignorar qualquer
  // `@smoke` que vaze para outro arquivo (ex.: alguém adicionar
  // `test.describe("@smoke ...")` num spec de regression por engano).
  //
  // Combinado com `testMatch`/`testIgnore` por path, isso garante 3 camadas:
  //   1. Path-based: smoke spec só casa em `chromium-smoke`.
  //   2. Tag-based:  qualquer `@smoke` em outro spec é silenciosamente
  //                  pulado em todos os outros projects.
  //   3. Comando:    `npm run test:e2e` (geral) NÃO inclui chromium-smoke
  //                  por padrão — vide `npm run test:e2e:all` para encadear.
  // ───────────────────────────────────────────────────────────
  projects: [
    {
      name: "setup",
      testMatch: /fixtures\/auth\.setup\.ts/,
      fullyParallel: false,
      workers: 1,
      use: {
        // O setup faz login técnico (senha + TOTP). Trace e vídeo ficam
        // desligados aqui para que uma repetição não grave credencial em
        // artefato baixável (retention de 7-30 dias no e2e.yml).
        trace: "off",
        video: "off",
      },
    },
    {
      name: "chromium-public",
      // E434 navega 8 papeis x ~25 destinos no Vite dev (o 1o boot de cada spec custa ~1 min
      // em runner de 2 nucleos; os goto seguintes reaproveitam o cache de modulos).
      timeout: 300_000,
      use: { ...CHROMIUM_DESKTOP },
      // A resiliência PWA exige build/preview de produção e possui config
      // dedicada (`playwright.pwa.config.ts`). O servidor deste projeto é o
      // Vite dev, que intencionalmente não registra Service Worker.
      testIgnore: [
        /fixtures\/auth\.setup\.ts/,
        /flows\//,
        /routes\//,
        ...DEV_INTEGRATION_SPECS,
        ...MANAGER_INTEGRATION_SPECS,
        ...ADMIN_INTEGRATION_SPECS,
        ...INTEGRATION_SPECS,
      ],
      grepInvert: /@smoke/,
    },
    {
      name: "chromium-manager-integration",
      use: { ...CHROMIUM_DESKTOP, storageState: MANAGER_STORAGE_STATE },
      dependencies: ["setup"],
      testMatch: MANAGER_INTEGRATION_SPECS,
      testIgnore: MANAGER_INTEGRATION_IGNORE,
      grepInvert: /@smoke/,
      fullyParallel: false,
      workers: 1,
    },
    {
      name: "chromium-dev-integration",
      use: { ...CHROMIUM_DESKTOP, storageState: DEV_STORAGE_STATE },
      dependencies: ["setup"],
      testMatch: DEV_INTEGRATION_SPECS,
      testIgnore: DEV_INTEGRATION_IGNORE,
      grepInvert: /@smoke/,
      fullyParallel: false,
      workers: 1,
    },
    {
      name: "chromium-admin-integration",
      use: { ...CHROMIUM_DESKTOP, storageState: ADMIN_STORAGE_STATE },
      dependencies: ["setup"],
      testMatch: ADMIN_INTEGRATION_SPECS,
      testIgnore: ADMIN_INTEGRATION_IGNORE,
      grepInvert: /@smoke/,
      fullyParallel: false,
      workers: 1,
    },
    {
      // Integrações e papéis só são válidos quando a CI possui uma conta E2E.
      name: "chromium-integration",
      use: { ...CHROMIUM_DESKTOP, storageState: STORAGE_STATE },
      dependencies: ["setup"],
      testMatch: INTEGRATION_SPECS,
      testIgnore: AUTHENTICATED_ROUTE_IGNORE,
      grepInvert: /@smoke/,
    },
    {
      name: "chromium-authed",
      use: { ...CHROMIUM_DESKTOP, storageState: STORAGE_STATE },
      dependencies: ["setup"],
      testMatch: /flows\/.*\.spec\.ts/,
      // As jornadas compartilham uma única conta canônica e algumas delas
      // exercitam favoritos, carrinhos e limpeza remota. A execução serial
      // evita disputa entre specs e rajadas contra o rate limit do cleanup.
      fullyParallel: false,
      workers: 1,
      // Smoke roda no project dedicado abaixo (chromium-smoke) para evitar
      // execução duplicada e garantir ordem sequencial determinística.
      // Parte das specs de integração vive sob `flows/`; sem esta exclusão,
      // elas rodavam também aqui com outro contrato de autenticação.
      testIgnore: [
        ...AUTHENTICATED_FLOW_IGNORE,
        ...DEV_INTEGRATION_SPECS,
        ...MANAGER_INTEGRATION_SPECS,
        ...INTEGRATION_SPECS,
      ],
      grepInvert: /@smoke/,
    },
    {
      // Smoke gate — 1 teste por funcionalidade, ordem fixa, workers=1.
      // SEM retries: gate determinístico — flakiness deve falhar visível.
      // Executar isoladamente: `npm run test:e2e:smoke` ou
      // `npx playwright test --project=chromium-smoke --max-failures=3`.
      name: "chromium-smoke",
      use: {
        ...CHROMIUM_DESKTOP,
        storageState: STORAGE_STATE,
        // Captura forçada por teste em falhas — independente do default global.
        // Garante diagnóstico visual completo no CI sem depender de retries.
        screenshot: { mode: "only-on-failure", fullPage: true },
        video: { mode: "retain-on-failure", size: { width: 1280, height: 720 } },
        trace: "retain-on-failure",
      },
      dependencies: ["setup"],
      testMatch: /flows\/20-all-features-smoke\.spec\.ts/,
      // Exige tag @smoke explícita — qualquer test() sem a tag no
      // describe é ignorado, mesmo no spec do smoke. Garante que apenas
      // testes intencionalmente marcados @smoke rodem aqui.
      grep: /@smoke/,
      fullyParallel: false,
      workers: 1,
      retries: 0,
    },
    {
      // Resiliência P0 (QA-13) — roda no gate de PR, sem backend remoto.
      // Cada spec intercepta as edges com `page.route` e verifica o
      // comportamento degradado da interface. Ficam fora de `chromium-public`
      // (que ignora `flows/`) e de `chromium-authed` (que exige sessão), para
      // não pular silenciosamente por falta de credenciais.
      name: "chromium-p0",
      use: { ...CHROMIUM_DESKTOP },
      testMatch: /flows\/p0\/.*\.spec\.ts/,
      testIgnore: /flows\/p0\/(06-auth-lifecycle|07-rls-enforcement)\.spec\.ts/,
      grepInvert: /@smoke/,
    },
    {
      // Specs por rota — área pública (sem auth). Ex.: routes/public/*.spec.ts
      name: "routes-public",
      use: { ...CHROMIUM_DESKTOP },
      testMatch: /routes\/public\/.*\.spec\.ts/,
      grepInvert: /@smoke/,
    },
    {
      // Specs por rota — áreas autenticadas (app, quotes, admin).
      name: "routes-authed",
      use: { ...CHROMIUM_DESKTOP, storageState: STORAGE_STATE },
      dependencies: ["setup"],
      // Portal Sicoob incluído em 04/12/2026 (QA-12): com `sicoob` fora daqui,
      // as specs do portal eram órfãs e não rodavam em nenhum project.
      testMatch: /routes\/(app|quotes|admin|sicoob)\/.*\.spec\.ts/,
      testIgnore: AUTHENTICATED_ROUTE_IGNORE,
      grepInvert: /@smoke/,
    },
    {
      // Sem credenciais, as rotas protegidas ainda precisam bloquear a sessão ausente.
      name: "routes-guards",
      use: { ...CHROMIUM_DESKTOP },
      // `sicoob/` entrou aqui em 04/12/2026: as quatro specs do portal Sicoob
      // não casavam com nenhum project e nunca rodavam. `papeis.spec.ts` é a
      // camada sem sessão (as demais exigem credenciais por persona).
      testMatch: /routes\/(app|quotes|admin|sicoob)\/.*\.spec\.ts/,
      testIgnore: /routes\/sicoob\/(?!papeis\.spec\.ts|fluxos-por-papel\.spec\.ts)/,
      grep: /auth guard:/,
      grepInvert: /@smoke/,
    },
    {
      // Versão mobile dos mesmos specs (apenas testes marcados @mobile rodam aqui).
      name: "routes-mobile",
      use: { ...devices["iPhone 13"], storageState: STORAGE_STATE },
      dependencies: ["setup"],
      testMatch: /routes\/(app|quotes|admin)\/.*\.spec\.ts/,
      testIgnore: AUTHENTICATED_ROUTE_IGNORE,
      grep: /@mobile/,
      grepInvert: /@smoke/,
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        // Exporta a configuração pública versionada antes do Vite dev. Usar
        // `--mode production` ativaria Service Worker durante os testes.
        command: `bash -c 'if [[ -f .env.production ]]; then set -a; source .env.production; set +a; fi; exec npm run dev -- --host 127.0.0.1 --port ${LOCAL_PORT}'`,
        url: LOCAL_URL,
        // Reusar uma porta sem checar sua origem permitia executar a regressão
        // contra outro projeto local. Use E2E_BASE_URL para um servidor já validado.
        reuseExistingServer: false,
        timeout: 120_000,
        stdout: "pipe",
        stderr: "pipe",
      },
});
