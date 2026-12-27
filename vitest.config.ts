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
      // As edge functions importam `zod` pelo specifier do Deno
      // (`npm:zod@3.23.8`), que o Vite não resolve. Sem o alias, qualquer teste
      // que carregue `_shared/zod-validate.ts` quebra no import.
      'npm:zod@3.23.8': path.resolve(__dirname, './node_modules/zod'),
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
        // QA-01: piso por módulo crítico. O gate de 80% acima (orçamento) cobre
        // só a aprovação de orçamento; verba, pedidos e RBAC ficavam de fora do
        // `include` e, por isso, fora do próprio ratchet global (que mede
        // `total` deste mesmo conjunto) — uma regressão ali nunca derrubava o
        // CI. Entram aqui para serem instrumentados e vigiados por módulo.
        'src/services/sicoob/budgetService.ts',
        'src/services/sicoob/cooperativaBudgetService.ts',
        'src/hooks/sicoob/useSicoobBudget.ts',
        'src/hooks/usePaBudget.ts',
        'src/lib/sicoob/paBudgetState.ts',
        'src/lib/sicoob/orderBudgetProjection.ts',
        'src/services/sicoob/orderService.ts',
        'src/hooks/sicoob/useSicoobOrder.ts',
        'src/lib/access/role-policy.ts',
        'src/lib/rbac/route-matrix.ts',
        'src/routes/config/sicoob-rbac.ts',
        'src/hooks/useRBAC.tsx',
      ],
      thresholds: {
          // Sem piso agregado no topo: um número "global" aqui mediria a
          // média combinada de todos os arquivos abaixo (orçamento + verba +
          // pedidos + RBAC), escondendo a queda de um módulo fraco atrás da
          // nota alta de outro. O glob com chaves abaixo reproduz EXATAMENTE
          // o gate original (os 9 arquivos de orçamento avaliados juntos, em
          // 80% combinado) — trocar por 9 entradas individuais de 80% seria
          // mais rígido que o gate anterior e reprovaria QuoteApprovalPage.tsx
          // hoje (77,77% de branches isolado), uma regressão que não existia.
          '{src/pages/QuoteApprovalPage.tsx,src/components/quotes/QuoteApprovalCard.tsx,src/hooks/useQuoteApprovalToken.ts,src/services/sicoob/fulfillmentService.ts,src/services/sicoob/documentIngestService.ts,src/types/sicoob/orders.ts,src/utils/sicoob/orderFinancials.ts,supabase/functions/sicoob-document-ingest/inspection.ts,supabase/functions/sicoob-document-ingest/scanner.ts}':
            { statements: 80, branches: 80, functions: 80, lines: 80 },
          // Piso por módulo crítico (QA-01). Os valores abaixo do 80% global
          // travam o patamar hoje medido (ver docs/execucao/lacunas-funcionalidades-2026-10-11)
          // em vez de impor de uma vez um alvo que a suíte atual não atinge —
          // o piso só sobe quando alguém reforçar os testes do módulo.
          'src/services/sicoob/budgetService.ts': { statements: 45, branches: 45, functions: 50, lines: 55 },
          'src/services/sicoob/cooperativaBudgetService.ts': { statements: 70, branches: 60, functions: 75, lines: 75 },
          'src/hooks/sicoob/useSicoobBudget.ts': { statements: 60, branches: 50, functions: 60, lines: 60 },
          'src/hooks/usePaBudget.ts': { statements: 70, branches: 55, functions: 70, lines: 75 },
          'src/lib/sicoob/paBudgetState.ts': { statements: 85, branches: 85, functions: 95, lines: 95 },
          'src/lib/sicoob/orderBudgetProjection.ts': { statements: 95, branches: 95, functions: 95, lines: 95 },
          'src/services/sicoob/orderService.ts': { statements: 50, branches: 40, functions: 60, lines: 55 },
          'src/hooks/sicoob/useSicoobOrder.ts': { statements: 60, branches: 50, functions: 60, lines: 60 },
          'src/lib/access/role-policy.ts': { statements: 95, branches: 80, functions: 95, lines: 95 },
          'src/lib/rbac/route-matrix.ts': { statements: 60, branches: 50, functions: 60, lines: 60 },
          // O v8 não credita a execução de cada entrada do array de rotas
          // (cada `defineRoute({...})` é parte de um único statement de
          // atribuição do módulo) mesmo com o arquivo totalmente importado e
          // testado — piso travado no que é realmente mensurável hoje, não
          // num alvo que a métrica não consegue refletir.
          'src/routes/config/sicoob-rbac.ts': { statements: 5, branches: 90, functions: 0, lines: 5 },
          'src/hooks/useRBAC.tsx': { statements: 85, branches: 80, functions: 95, lines: 95 },
      }

    }

  }
});
