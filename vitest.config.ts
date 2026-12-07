import { configDefaults, defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  // `__ENABLE_DEMO_PAGES__` é constante de build definida em `vite.config.ts`.
  // Sem o mesmo define aqui, qualquer teste que importe `src/routes/config/public`
  // quebra com ReferenceError antes de rodar. Falso no teste: a suíte confere o
  // portal publicado, não as páginas de demonstração.
  define: {
    __ENABLE_DEMO_PAGES__: JSON.stringify(false),
  },

  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      react: path.resolve(__dirname, './node_modules/react'),
      'react-dom': path.resolve(__dirname, './node_modules/react-dom'),
    },
    dedupe: ['react', 'react-dom'],
    preserveSymlinks: true,
  },
  test: {
    globals: true,
    environment: 'jsdom',
    // O capturador global roda em toda a suite: coleta os console.error/warn e
    // exporta coverage/console-snapshot.json. Só falha o processo quando
    // STRICT_REF_WARNINGS=1 (npm run test:strict-ref) e há o aviso canônico de
    // ref do React. Antes ficava fora do setupFiles e o gate documentado em
    // docs/testing/STRICT_REF_WARNING_GATE.md nunca rodava.
    setupFiles: ['./src/test/setup.ts', './tests/setup-ref-warning-capture.ts'],
    // O runner da CI roda em UTC; o produto roda no fuso de Brasília. A
    // diferença não é cosmética: `new Date('2026-11-19')` resolve para o dia 19
    // em UTC e para o dia 18 às 21h aqui, então um filtro de período lido assim
    // esconde o pedido do próprio dia — e, em UTC, o teste que vigia isso passa
    // verde com a implementação errada (ver
    // `tests/pages/orders-filtros-na-url.test.ts`). Fixar o fuso faz a suíte
    // medir o mesmo que o vendedor vê.
    env: {
      TZ: 'America/Sao_Paulo',
    },
    // Alguns ambientes locais mantêm dependências em um armazenamento virtual.
    // Transformar o React Query pelo Vite garante que ele reutilize a mesma
    // instância de React dos componentes e evita falhas espúrias de hooks.
    server: {
      deps: {
        inline: [/@tanstack(?:\+|\/)react-query/],
      },
    },
    // Playwright e Deno têm executores próprios. Coletá-los pelo Vitest gerava
    // centenas de falsos negativos antes de qualquer asserção ser executada.
    exclude: [
      ...configDefaults.exclude,
      'e2e/**',
      'supabase/functions/**/*.test.ts',
      // Contratos Deno (importam std de https:) rodam em `deno test`; o loader do
      // Vitest so aceita file:/data: e quebra a suite inteira sem rodar nada.
      'tests/**/*.deno.test.ts',
      'tests/edge-functions/mcp-ping-real.test.ts',
      'tests/scenarios/**',
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html', 'json-summary'],
      reportsDirectory: './coverage',
      include: [
        'src/pages/QuoteApprovalPage.tsx',
        'src/components/quotes/QuoteApprovalCard.tsx',
        'src/hooks/useQuoteApprovalToken.ts',
        'src/services/sicoob/fulfillmentService.ts',
        'src/services/sicoob/documentIngestService.ts',
        'src/types/sicoob/orders.ts',
        'src/utils/sicoob/orderFinancials.ts',
        'supabase/functions/sicoob-document-ingest/inspection.ts',
        'supabase/functions/sicoob-document-ingest/scanner.ts',
      ],
      thresholds: {
          statements: 80,
          branches: 80,
          functions: 80,
          lines: 80,
      }

    }

  }
});
