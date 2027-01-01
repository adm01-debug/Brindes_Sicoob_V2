/**
 * Playwright - campanha E434: menu por papel contra backend REAL local.
 * O webServer sobe o Vite apontando para o Supabase descartavel (GoTrue +
 * PostgREST + Postgres) em http://127.0.0.1:10000. Nenhum mock, nenhum
 * interceptacao de rede.
 */
import { defineConfig } from '@playwright/test';

const PORT = Number(process.env.E434_PORT ?? '8089');

export default defineConfig({
  testDir: './e2e/e434',
  timeout: 900_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  outputDir: './e434-artifacts/output',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    headless: true,
    launchOptions: { args: ['--disable-dev-shm-usage', '--no-sandbox'] },
    trace: 'off',
    screenshot: 'off',
    video: 'off',
  },
  webServer: {
    command: `node e2e/e434/servidor-vite.mjs`,
    url: `http://127.0.0.1:${PORT}/login`,
    reuseExistingServer: true,
    timeout: 120_000,
    env: {
      E434_PORT: String(PORT),
      VITE_SUPABASE_URL: process.env.E434_SUPABASE_URL || 'http://127.0.0.1:10000',
      VITE_SUPABASE_PUBLISHABLE_KEY: process.env.E434_ANON_KEY || 'e434-local-anon-key',
      VITE_SUPABASE_PROJECT_ID: '127',
    },
  },
});