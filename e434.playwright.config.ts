/**
 * E434 - configuracao propria do teste de navegacao por papel.
 *
 * Sobe o app real (Vite) com um Supabase ficticio (`https://e434.invalid`) e
 * responde TODAS as chamadas de rede em memoria. Nao fala com producao, nao
 * usa credenciais reais e nao depende do projeto E2E da CI.
 *
 *   npx playwright test --config=e434.playwright.config.ts
 */
import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.E434_PORT ?? '8099');
const BASE = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: './e2e/e434',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  outputDir: 'e434-artifacts',
  reporter: [['list']],
  use: {
    baseURL: BASE,
    trace: 'off',
    viewport: { width: 1440, height: 900 },
    launchOptions: { args: ['--disable-blink-features=AutomationControlled'] },
  },
  projects: [{ name: 'e434', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `VITE_SUPABASE_URL=https://e434.invalid VITE_SUPABASE_PUBLISHABLE_KEY=e434-key VITE_SUPABASE_PROJECT_ID=e434 npx vite --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: BASE,
    reuseExistingServer: false,
    timeout: 180_000,
    stdout: 'ignore',
    stderr: 'pipe',
  },
});
