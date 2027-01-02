// Navegação por papel contra o backend local de verdade (ver README.md). Fora do testDir da CI de propósito.
import { defineConfig, devices } from '@playwright/test';

const PORTA = 8098;
const GATEWAY = `http://127.0.0.1:${process.env.E434_GATEWAY_PORT}`;

export default defineConfig({
  testDir: '.',
  testMatch: 'navegacao.pw.ts',
  timeout: 1_500_000,
  expect: { timeout: 30_000 },
  fullyParallel: true,
  workers: 3,
  reporter: [['list']],
  outputDir: `${process.env.E434_SAIDA}/artefatos`,
  use: { ...devices['Desktop Chrome'], baseURL: `http://127.0.0.1:${PORTA}`, viewport: { width: 1440, height: 900 }, actionTimeout: 15_000, navigationTimeout: 30_000, screenshot: 'only-on-failure' },
  webServer: [
    { command: 'node gateway.mjs', port: Number(process.env.E434_GATEWAY_PORT) },
    {
      command: `VITE_SUPABASE_URL=${GATEWAY} VITE_SUPABASE_PUBLISHABLE_KEY=${process.env.E434_ANON} npx vite build --outDir ${process.env.E434_SAIDA}/dist --emptyOutDir && VITE_SUPABASE_URL=${GATEWAY} npx vite preview --outDir ${process.env.E434_SAIDA}/dist --host 127.0.0.1 --port ${PORTA} --strictPort`,
      cwd: '../../..',
      port: PORTA,
      timeout: 600_000,
    },
  ],
});
